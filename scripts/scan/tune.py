# Afina SigLIP 2 y el clasificador a la vez, con montajes que imitan fotos. Hace falta una tarjeta grafica NVIDIA de 8 GB. Ver README.md de esta carpeta.
#   python scripts/scan/tune.py     crea public/scan/siglip2-b32-q4-3.onnx y public/scan/versions-3.bin (tarda una media hora)
# Antes hay que lanzar train.mjs, to32.mjs, figures.mjs y real.mjs, que dejan en data-raw/scan las imagenes, el punto de partida, las figuras y las fotos reales.
import json
import math
import re
import struct
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from zipfile import ZipFile

import numpy as np
import onnx
import torch
import torch.nn.functional as F
from huggingface_hub import hf_hub_download
from PIL import Image, ImageOps
from transformers import SiglipVisionModel

DIR = Path(__file__).parents[2] / 'data-raw' / 'scan'
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else DIR.parents[1] / 'public' / 'scan'
DIM, N, SPECIES = 768, 256, 1025
STEPS = 2000
BLOCK = 16  # cada 16 pesos comparten escala: con 32 pesaba 5 MB menos, pero acertaba algo peor
# Cuantas imagenes de cada tipo ve en cada paso
FIGURES, ART, CARDS, KANTO, REAL, EMPTY = 42, 24, 12, 6, 32, 12
KEEP = 0.7  # se queda mas cerca del afinado que del original, pero no del todo: falla menos con fotos distintas a las de entrenar
GPU = 'cuda'
torch.manual_seed(1)


# ---------- 1. Imagenes: todas en memoria ----------
def cutout(file):
    """Pokemon sin fondo, recortado y centrado"""
    im = Image.open(file).convert('RGBA')
    im = im.crop(im.getchannel('A').getbbox())
    im.thumbnail((144, 144), Image.LANCZOS)
    out = Image.new('RGBA', (144, 144))
    out.paste(im, ((144 - im.width) // 2, (144 - im.height) // 2))
    return np.asarray(out)


def card(file):
    return np.asarray(Image.open(file).convert('RGB').resize((184, 256), Image.LANCZOS))


def square(file):
    im = Image.open(file).convert('RGB')
    s = min(im.size)
    left, top = (im.width - s) // 2, (im.height - s) // 2
    return np.asarray(im.crop((left, top, left + s, top + s)).resize((N, N), Image.LANCZOS))


def toy(file):
    """Sin las bandas negras que traen algunas"""
    im = Image.open(file).convert('RGB')
    im = im.crop(im.convert('L').point(lambda v: 255 * (v > 12)).getbbox())
    return np.asarray(ImageOps.pad(im, (N, N), Image.LANCZOS, '#fff'))


def real(file):
    return np.asarray(Image.open(file).convert('RGB'))


def load(files, read, shape):
    out = np.empty((len(files), *shape), np.uint8)
    def one(i): out[i] = read(files[i])
    with ThreadPoolExecutor(8) as pool: list(pool.map(one, range(len(files))))
    return torch.from_numpy(out).permute(0, 3, 1, 2)


def files(*folders):
    return [f for d in folders for f in sorted((DIR / d).iterdir())]


# ---------- 2. Montajes ----------
def rand(n, a, b):
    """n numeros al azar, con la forma justa para multiplicar n imagenes"""
    return torch.empty(n, 1, 1, 1, device=GPU).uniform_(a, b)


def log_rand(n, a, b):
    return torch.exp(rand(n, math.log(a), math.log(b)))


def place(image, width, height, angle, x, y, **kw):
    """Dibuja la imagen en un cuadrado de N x N: tamaño, giro y posicion"""
    width, height, angle, x, y = (v.flatten() for v in (width, height, angle, x, y))
    c, s = torch.cos(angle), torch.sin(angle)
    rows = [torch.stack([c, s, -(c * x + s * y)], 1) / width[:, None], torch.stack([-s, c, s * x - c * y], 1) / height[:, None]]
    return F.grid_sample(image, F.affine_grid(torch.stack(rows, 1), (len(image), 1, N, N), align_corners=False), align_corners=False, **kw)


def blur(x, sigma):
    r = int(3 * sigma)
    w = torch.exp(-torch.arange(-r, r + 1, device=GPU) ** 2 / (2 * sigma * sigma))
    w = (w / w.sum()).expand(x.shape[1], 1, -1)
    x = F.pad(x, (r, r, r, r), 'replicate')
    return F.conv2d(F.conv2d(x, w[:, :, None], groups=len(w)), w[..., None], groups=len(w))


def light(x, f=1.0):
    """Otro brillo, contraste, saturacion y tono"""
    n = len(x)
    x = x * rand(n, 1 - 0.4 * f, 1 + 0.4 * f)
    mean = x.mean((1, 2, 3), keepdim=True)
    x = (x - mean) * rand(n, 1 - 0.3 * f, 1 + 0.3 * f) + mean
    gray = x.mean(1, keepdim=True)
    x = (x - gray) * rand(n, 1 - 0.4 * f, 1 + 0.4 * f) + gray
    return (x * (1 + (torch.rand(n, 3, 1, 1, device=GPU) - 0.5) * 0.25 * f)).clamp(0, 1)


def shrink(x, size):
    """Pierde detalle, como si la imagen fuera pequeña"""
    return F.interpolate(F.interpolate(x, size=int(size), mode='bilinear', antialias=True), size=x.shape[-1], mode='bilinear')


def camera(x):
    """Lo que le pasa a cualquier foto: otra luz, desenfoque, poco detalle y ruido"""
    n = len(x)
    x, kind = light(x, 0.6), rand(n, 0, 1)
    x = torch.where(kind < 0.25, blur(x, rand(1, 0.6, 2.2).item()), torch.where(kind > 0.7, shrink(x, rand(1, 60, 150).item()), x))
    return (x + torch.randn_like(x) * rand(n, 0, 0.04)).clamp(0, 1)


def background(n):
    """Un trozo de foto sin Pokemon (la mitad desenfocados), un degradado o blanco"""
    zoom, flip = 1 / rand(n, 0.35, 1), torch.where(rand(n, 0, 1) < 0.5, -1.0, 1.0)
    x = photos[torch.randint(len(photos), (n,), device=GPU)].float() / 255
    x = place(x, zoom * flip, zoom, rand(n, -0.05, 0.05), rand(n, -1, 1) * (zoom - 1), rand(n, -1, 1) * (zoom - 1), padding_mode='reflection')
    x = torch.where(rand(n, 0, 1) < 0.55, blur(x, rand(1, 2, 6).item()), x)
    top = 0.35 + 0.65 * torch.rand(n, 3, 1, 1, device=GPU)
    bottom = 0.7 * top + 0.3 * torch.rand(n, 3, 1, 1, device=GPU)
    y = torch.linspace(0, 1, N, device=GPU).view(-1, 1)
    kind = rand(n, 0, 1)
    return torch.where(kind < 0.18, top * (1 - y) + bottom * y, torch.where(kind > 0.92, 1.0, x))


def scene(cut):
    """Pone un Pokemon recortado en un fondo: de lejos o muy de cerca, en cualquier sitio, con sombra y a veces con algo que lo tapa"""
    n = len(cut)
    cut = cut.float() / 255
    color, alpha = light(cut[:, :3]), cut[:, 3:]
    size, stretch, flip = log_rand(n, 0.28, 2.2), torch.exp(rand(n, -0.12, 0.12)), torch.where(rand(n, 0, 1) < 0.5, -1.0, 1.0)
    angle = torch.where(rand(n, 0, 1) < 0.08, rand(n, -3.1, 3.1), rand(n, -0.35, 0.35))
    room = torch.where(size < 1, 1.1 - 0.75 * size, 0.6 * size - 0.25)
    x, y = rand(n, -1, 1) * room, rand(n, -1, 1) * room
    put = lambda image, dx=0.0, dy=0.0: place(image, size * stretch * flip, size / stretch, angle, x + dx, y + dy)
    out = background(n) * (1 - blur(put(alpha, 0.02, 0.05), 7) * rand(n, 0, 0.6))
    out = out * (1 - put(alpha)) + put(color * alpha)
    line, turn = torch.linspace(-1, 1, N, device=GPU), rand(n, 0, 2 * math.pi)
    side = line * torch.cos(turn) + line.view(-1, 1) * torch.sin(turn)
    hidden = (side > rand(n, 0.25, 0.7) * size.clamp(max=1)) & (rand(n, 0, 1) < 0.2)
    return camera(torch.where(hidden, background(n), out))


def card_photo(image):
    """La mitad, la carta entera sobre un fondo; la otra mitad, solo su dibujo"""
    n = len(image)
    image = image.float() / 255
    size, zoom = rand(n, 0.6, 1), rand(n, 1, 1.35)
    where = (size * 184 / 256, size, rand(n, -0.2, 0.2), rand(n, -0.15, 0.15), rand(n, -0.1, 0.1))
    mask = place(torch.ones_like(image[:, :1]), *where)
    whole = place(image, *where) + background(n) * (1 - mask)
    width, height = zoom / 0.84, zoom / 0.38  # el dibujo esta en la mitad de arriba
    drawing = place(image, width, height, 0 * zoom, rand(n, -0.1, 0.1) * width, (0.4 + rand(n, -0.06, 0.06)) * height)
    return camera(torch.where(rand(n, 0, 1) < 0.5, drawing, whole))


def whole_photo(image, far=0.8, near=1.4):
    """Una foto ya hecha, un poco girada y mas o menos de cerca"""
    n = len(image)
    zoom, flip = log_rand(n, far, near), torch.where(rand(n, 0, 1) < 0.5, -1.0, 1.0)
    room = (zoom - 1).clamp(min=0)
    return camera(place(image.float() / 255, zoom * flip, zoom, rand(n, -0.15, 0.15), rand(n, -1, 1) * room, rand(n, -1, 1) * room, padding_mode='reflection'))


# ---------- 3. Modelo ----------
class Classifier(torch.nn.Module):
    """El de train.mjs: 768 pesos por version y por tipo de fondo"""
    def __init__(self, file):
        super().__init__()
        data = file.read_bytes()
        n = (len(data) - 4) // (8 + DIM)
        scale = struct.unpack('f', data[:4])[0]
        self.bias = torch.nn.Parameter(torch.tensor(np.frombuffer(data, np.float32, n, 4)))
        self.ids, self.species = np.frombuffer(data, np.uint16, 2 * n, 4 + 4 * n).astype(np.int64).reshape(2, n)
        self.weight = torch.nn.Parameter(torch.tensor(np.frombuffer(data, np.int8, n * DIM, 4 + 8 * n).reshape(n, DIM) * np.float32(scale)))

    def forward(self, v):
        return F.normalize(v.float(), dim=-1) @ self.weight.T + self.bias


def quantize(w, seen):
    """Pesos en 4 bits con GPTQ (https://arxiv.org/abs/2210.17323): el error de cada columna se compensa en las siguientes, segun lo que entra en la capa (seen).
    Devuelve las escalas y los numeros de -8 a 7"""
    w, n = w.clone(), w.shape[1]
    seen = seen + torch.eye(n, device=GPU) * 0.01 * seen.diagonal().mean()
    inverse = torch.linalg.cholesky(torch.cholesky_inverse(torch.linalg.cholesky(seen)), upper=True).float()
    scales, codes = [], torch.empty_like(w)
    for start in range(0, n, BLOCK):
        block = w[:, start:start + BLOCK]
        options = block.gather(1, block.abs().argmax(1, keepdim=True)) / -8 * torch.linspace(0.7, 1, 7, device=GPU)
        options = options.half().float()
        options[options == 0] = 1
        q = (block[:, None] / options[..., None]).round().clamp(-8, 7) * options[..., None]
        scale = options.gather(1, ((q - block[:, None]) ** 2).sum(-1).argmin(1, keepdim=True))[:, 0]
        scales.append(scale)
        for i in range(start, start + BLOCK):
            codes[:, i] = (w[:, i] / scale).round().clamp(-8, 7)
            error = (w[:, i] - codes[:, i] * scale) / inverse[i, i]
            w[:, i:] -= error[:, None] * inverse[i, i:]
            w[:, i] = codes[:, i] * scale
    return torch.stack(scales, 1), codes


def save(weights, small, head):
    """Cambia los pesos del modelo de to32.mjs por los nuevos; los de small van en 4 bits"""
    model = onnx.load(DIR / 'start.onnx')
    tensors = {t.name: t for t in model.graph.initializer}
    def put(name, a):
        tensors[name].raw_data = a.tobytes()
        tensors[name].dims[:] = a.shape
    half = lambda a: a.astype(np.float16)
    pooling = 'vision_model.head.attention.in_proj_'
    query_bias, key_bias = np.split(weights[pooling + 'bias'], [DIM])
    for node in model.graph.node:
        if node.op_type != 'MatMulNBits': continue
        name = node.name.strip('/').replace('/', '.').removesuffix('.MatMul_Q4') + '.weight'
        if name in small: scale, q = small[name]
        else: scale, q = (np.split(a, [DIM])[0 if node.name.endswith('attention/MatMul_Q4') else 1] for a in small[pooling + 'weight'])
        q = (q.reshape(len(q), -1, BLOCK) + 8).astype(np.uint8)
        put(node.input[1], q[..., ::2] | q[..., 1::2] << 4)
        put(node.input[2] + '_f16', half(scale).flatten())
        next(a for a in node.attribute if a.name == 'block_size').i = BLOCK
    for name, w in weights.items():
        if name + '_f16' in tensors: put(name + '_f16', half(w))
    put('/vision_model/embeddings/position_embedding/Gather_output_0_f16', half(weights['vision_model.embeddings.position_embedding.weight'])[None])
    put('/vision_model/head/Expand_output_0_f16', half(weights['vision_model.head.probe']))
    put('/vision_model/head/attention/Slice_3_output_0_f16', half(query_bias))
    put('/vision_model/head/attention/Slice_4_output_0_f16', half(key_bias))
    onnx.save(model, OUT / 'siglip2-b32-q4-3.onnx')

    w, bias = head.weight.detach().cpu().numpy(), head.bias.detach().cpu().numpy()
    scale = np.abs(w).max() / 127
    parts = [np.float32(scale), bias, head.ids.astype(np.uint16), head.species.astype(np.uint16), np.round(w / scale).astype(np.int8)]
    (OUT / 'versions-3.bin').write_bytes(b''.join(p.tobytes() for p in parts))


# ---------- 4. Entrenar ----------
model = SiglipVisionModel.from_pretrained('google/siglip2-base-patch32-256', cache_dir=DIR / 'model').to(GPU)
head = Classifier(DIR / 'start.bin').to(GPU)
named = lambda: dict((*model.named_parameters(), *head.named_parameters()))
original = {name: p.detach().clone() for name, p in named().items()}

# train.mjs guarda antes la version normal de cada Pokemon que la variocolor
classes = {}
for i, id in enumerate(head.ids): classes.setdefault((id, (id, 0) in classes), i)
EMPTY_CLASS = classes[0, False]

# Dibujos, juguetes y peluches de Kanto, en una carpeta por especie: se les pone el numero delante, como a las demas
if not (DIR / 'kanto').exists():
    letters = lambda name: re.sub('[^a-z]', '', name.lower().replace('♀', 'f').replace('♂', 'm'))
    number = {letters(s['n']['en']): s['id'] for s in json.loads((DIR.parents[1] / 'public' / 'data' / 'dex.json').read_text('utf-8'))}
    (DIR / 'kanto').mkdir()
    for part in ('train', 'valid'):
        with ZipFile(hf_hub_download('keremberke/pokemon-classification', f'data/{part}.zip', repo_type='dataset', cache_dir=DIR / 'model')) as z:
            for i, name in enumerate(n for n in z.namelist() if n.endswith('.jpg')):
                id = number.get(letters(name.split('/')[-2]))
                if id: (DIR / 'kanto' / f'{id}_{part}{i}.jpg').write_bytes(z.read(name))

photos = load(files('photo'), square, (N, N, 3)).to(GPU)
groups = []
for count, build, read, shape, folders in [
    (FIGURES, scene, cutout, (144, 144, 4), ['figures']),
    (ART, scene, cutout, (144, 144, 4), ['art', 'art-shiny', 'home', 'home-shiny']),
    (CARDS, card_photo, card, (256, 184, 3), ['tcg']),
    (KANTO, whole_photo, toy, (N, N, 3), ['kanto']),
    (REAL, lambda image: whole_photo(image, 0.55, 1.7), real, (288, 288, 3), ['real']),
]:
    # Las cartas de prueba se apartan, para poder medir con ellas
    found = [(f, classes.get((int(re.match(r'\d+', f.name)[0]), 'shiny' in f.parent.name))) for f in files(*folders) if 'test' not in f.name]
    found = [x for x in found if x[1] is not None]
    y = torch.tensor([c for _, c in found])
    groups.append((count, build, load([f for f, _ in found], read, shape), y, 1 / torch.bincount(y)[y]))  # todas las versiones salen igual de a menudo
    print(folders[0], len(found), flush=True)

# Las primeras capas, que ven bordes y colores, cambian menos que las ultimas
params, layers = [], len(model.encoder.layers)
for name, p in model.named_parameters():
    depth = 0 if 'embeddings' in name else int(re.search(r'layers\.(\d+)', name)[1]) + 1 if 'layers.' in name else layers + 1
    params.append({'params': [p], 'lr': 3e-5 * 0.8 ** (layers + 1 - depth), 'weight_decay': 0.02 if p.ndim > 1 else 0})
params.append({'params': list(head.parameters()), 'lr': 2e-3, 'weight_decay': 0})
optimizer = torch.optim.AdamW(params, betas=(0.9, 0.98))
schedule = torch.optim.lr_scheduler.LambdaLR(optimizer, lambda s: min(1, (s + 1) / 200) * (0.02 + 0.49 * (1 + math.cos(math.pi * s / STEPS))))
species = torch.tensor(head.species, device=GPU)


@torch.no_grad()
def batch():
    # Fotos sin Pokemon, con los mismos acercamientos que mira la web
    images, y = [whole_photo(photos[torch.randint(len(photos), (EMPTY,), device=GPU)], 1, 3)], [torch.full((EMPTY,), EMPTY_CLASS)]
    for count, build, data, versions, weight in groups:
        pick = torch.multinomial(weight, count)
        images += [build(part) for part in data[pick].to(GPU).split(32)]
        y.append(versions[pick])
    return torch.cat(images) * 2 - 1, torch.cat(y).to(GPU)


right = 0
for step in range(1, STEPS + 1):
    x, y = batch()
    with torch.autocast(GPU, torch.bfloat16): v = model(pixel_values=x).pooler_output
    p = head(v).softmax(-1)
    # Lo que importa es la especie (la suma de sus versiones; todos los fondos cuentan como una). La forma y el color, menos:
    # en las fotos reales, que van al final, no se miran, porque el titulo solo dice la especie.
    by_species = torch.zeros(len(p), SPECIES + 1, device=GPU).index_add(1, species, p)
    good = by_species.gather(1, species[y][:, None])
    good_version = p.gather(1, y[:, None])[:-REAL][species[y[:-REAL]] > 0]
    loss = -(good + 1e-7).log().mean() - 0.3 * (good_version + 1e-7).log().mean()
    optimizer.zero_grad()
    loss.backward()
    torch.nn.utils.clip_grad_norm_(model.parameters(), 1)
    optimizer.step()
    schedule.step()
    right += (by_species.argmax(-1) == species[y]).float().mean().item()
    if step % 250 == 0:
        print(f'paso {step} de {STEPS}: acierta {right / 2.5:.0f}%', flush=True)
        right = 0

with torch.no_grad():
    for name, p in named().items(): p.copy_(original[name] + (p - original[name]) * KEEP)

# ---------- 5. Redondear a 4 bits ----------
# Primero, lo que entra en cada capa con imagenes de entrenar
seen = {}
def watch(name):
    def add(_, args):
        x = args[0].detach().flatten(0, -2).double()
        seen[name] = seen.get(name, 0) + x.T @ x / len(x)
    return add
hooks = [m.register_forward_pre_hook(watch(name + '.weight')) for name, m in model.named_modules() if type(m) is torch.nn.Linear]
hooks.append(model.head.attention.register_forward_pre_hook(watch('query')))
hooks.append(model.head.attention.register_forward_pre_hook(lambda m, args: watch('key')(m, args[1:])))
with torch.no_grad(), torch.autocast(GPU, torch.bfloat16):
    for _ in range(40): model(pixel_values=batch()[0])
for hook in hooks: hook.remove()

small = {}
for name, p in model.named_parameters():
    if name in seen: parts = [quantize(p.data, seen[name])]
    elif name == 'head.attention.in_proj_weight': parts = [quantize(p.data[:DIM], seen['query']), quantize(p.data[DIM:], seen['key'])]
    else: continue
    small['vision_model.' + name] = [torch.cat(x).cpu().numpy() for x in zip(*parts)]
save({'vision_model.' + name: p.detach().cpu().numpy() for name, p in named().items() if name not in ('bias', 'weight')}, small, head)
