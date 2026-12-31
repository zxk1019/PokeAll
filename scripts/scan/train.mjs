// Primer paso para entrenar el escaner: baja las imagenes y calcula el clasificador del que parte tune.py. Ver README.md de esta carpeta.
//   node scripts/scan/train.mjs          crea data-raw/scan/start.bin
//   node scripts/scan/train.mjs --test   mide el acierto y no guarda nada
// Las imagenes y los calculos se guardan en data-raw/scan (no se sube a git), asi se puede cortar y seguir.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { constants, setPriority } from 'node:os';
import { dirname, join } from 'node:path';

const ROOT = join(import.meta.dirname, '..', '..');
const DIR = join(ROOT, 'data-raw', 'scan');
const EMB = join(DIR, 'emb');
const SPECIES = 1025, DIM = 768, SIZE = 256, PROCS = 6;
const MODEL = 'onnx-community/siglip2-base-patch32-256-ONNX';
const SPRITES = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other';
const TREE = 'https://api.github.com/repos/PokeAPI/sprites/git/trees/';
const CARDS = 'PokemonTCG/pokemon-tcg-data';
// Fotos corrientes (COCO), para que sepa como es una foto donde no hay ningun Pokemon
const PHOTO_IDS = 'https://raw.githubusercontent.com/tensorflow/models/master/research/object_detection/data/mscoco_minival_ids.txt';
const PHOTOS = 1200, BACKGROUNDS = 15; // cuantas fotos y en cuantos tipos de fondo se agrupan

/** Azar que siempre sale igual, para poder repetir el resultado */
const random = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const list = dir => readdirSync(join(DIR, dir)).sort();
const json = async url => (await fetch(url)).json();

const POKEMON = JSON.parse(readFileSync(join(ROOT, 'public', 'data', 'pokemon.json'), 'utf8'));
/** Formas que se ven igual que otra: no se pueden distinguir, asi que no se entrenan */
const SAME = /totem|starter|battle-bond|power-construct|own-tempo|-meteor$|(pumpkaboo|gourgeist)-|low-key-gmax/;
/** De que Pokemon es cada imagen ("666-ocean.png" es una variante de 666) */
const known = new Map(POKEMON.filter(p => p.id <= SPECIES || !SAME.test(p.slug)).map(p => [p.id, p]));

// ---------- 1. Imagenes ----------
async function download() {
  const jobs = [];
  // Todas las versiones: normal y variocolor, formas, y machos y hembras. Los modelos animados de Showdown son solo para medir.
  let { tree: at } = await json(TREE + 'master');
  for (const dir of ['sprites', 'pokemon', 'other']) at = (await json(at.find(x => x.path === dir).url)).tree;
  for (const [from, to] of [['official-artwork', 'art'], ['home', 'home'], ['showdown', 'showdown']]) {
    const { tree } = await json(at.find(x => x.path === from).url + '?recursive=1');
    for (const { path } of tree) {
      const file = path.split('/').pop(), id = parseInt(file);
      if (!/^((shiny|female|shiny\/female)\/)?\d+(-[a-z0-9-]+)?\.(png|gif)$/.test(path) || !known.has(id)) continue;
      if (to === 'showdown' && (path.includes('female') || file.includes('-'))) continue;
      jobs.push([`${SPRITES}/${from}/${path}`, `${to}${path.includes('shiny') ? '-shiny' : ''}/${id}${path.includes('female') ? '-female' : ''}${file.slice(String(id).length)}`]);
    }
  }
  // Hasta 4 cartas por especie, de artistas distintos para que no se repita el dibujo. La primera es la de prueba.
  const { tree } = await (await fetch(`https://api.github.com/repos/${CARDS}/git/trees/master?recursive=1`)).json();
  const cards = new Map();
  await Promise.all(tree.filter(f => /^cards\/en\/.*\.json$/.test(f.path)).map(async f => {
    for (const c of await (await fetch(`https://raw.githubusercontent.com/${CARDS}/master/${f.path}`)).json()) {
      const id = c.nationalPokedexNumbers?.length === 1 ? c.nationalPokedexNumbers[0] : 0;
      if (id >= 1 && id <= SPECIES && c.images?.small) cards.set(id, [...(cards.get(id) ?? []), c]);
    }
  }));
  const rnd = random(11);
  for (const [id, all] of [...cards].sort((a, b) => a[0] - b[0])) {
    const artists = new Set();
    const pick = all.map(c => [rnd(), c]).sort((a, b) => a[0] - b[0]).map(x => x[1])
      .filter(c => !artists.has(c.artist) && artists.add(c.artist)).slice(0, 4);
    pick.forEach((c, k) => jobs.push([c.images.small, `tcg/${id}_${pick.length >= 2 && k === 0 ? 'test' : k}.png`]));
  }
  const ids = (await (await fetch(PHOTO_IDS)).text()).split('\n').slice(0, PHOTOS);
  for (const id of ids) jobs.push([`http://images.cocodataset.org/val2014/COCO_val2014_${id.padStart(12, '0')}.jpg`, `photo/${id}.jpg`]);
  let next = 0;
  await Promise.all(Array.from({ length: 20 }, async () => {
    while (next < jobs.length) {
      const [url, file] = jobs[next++];
      const path = join(DIR, file);
      if (existsSync(path)) continue;
      mkdirSync(dirname(path), { recursive: true });
      const res = await fetch(url).catch(() => null);
      if (res?.ok) writeFileSync(path, Buffer.from(await res.arrayBuffer()));
    }
  }));
}

// ---------- 2. Resumen de cada imagen y de cada nombre con SigLIP 2 (en varios procesos: tarda una media hora) ----------
const unit = v => { const len = Math.hypot(...v); return Array.from(v, x => +(x / len).toFixed(5)); };

/** El modelo tambien entiende texto: ya conoce a muchos Pokemon por su nombre en ingles */
async function embedNames() {
  const { SiglipTextModel, SiglipVisionModel, AutoTokenizer, env } = await import('@huggingface/transformers');
  env.cacheDir = join(DIR, 'model');
  await SiglipVisionModel.from_pretrained(MODEL, { dtype: 'q4f16' }); // se baja aqui una vez: si no, los procesos chocan
  const model = await SiglipTextModel.from_pretrained(MODEL, { dtype: 'q8' });
  const tokenizer = await AutoTokenizer.from_pretrained(MODEL);
  const names = [];
  for (const line of readFileSync(join(ROOT, 'data-raw', 'pokemon_species_names.csv'), 'utf8').split('\n')) {
    const [id, lang, name] = line.split(',');
    if (lang === '9' && +id <= SPECIES) names[id - 1] = name.toLowerCase();
  }
  const sum = names.map(() => new Array(DIM).fill(0));
  for (const phrase of ['a photo of a {} plush toy', '{} pokemon']) for (let i = 0; i < SPECIES; i += 64) {
    const texts = names.slice(i, i + 64).map(n => phrase.replace('{}', n));
    const { pooler_output: out } = await model(tokenizer(texts, { padding: 'max_length', max_length: 64, truncation: true }));
    texts.forEach((_, j) => unit(out.data.slice(j * DIM, (j + 1) * DIM)).forEach((x, k) => { sum[i + j][k] += x; }));
  }
  writeFileSync(join(DIR, 'names.json'), JSON.stringify(sum.map(unit)));
}

async function embed(part) {
  const { default: sharp } = await import('sharp');
  const { SiglipVisionModel, Tensor, env } = await import('@huggingface/transformers');
  env.cacheDir = join(DIR, 'model');
  const model = await SiglipVisionModel.from_pretrained(MODEL, { dtype: 'q4f16', session_options: { intraOpNumThreads: 2 } });
  const N = SIZE, CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };

  const flat = f => sharp(f).resize(N, N, { fit: 'contain', background: CLEAR }).flatten({ background: '#fff' }).png().toBuffer();
  // Solo el dibujo de la carta
  const drawing = async f => {
    const m = await sharp(f).metadata();
    const box = { left: Math.round(m.width * 0.08), top: Math.round(m.height * 0.11), width: Math.round(m.width * 0.84), height: Math.round(m.height * 0.38) };
    return sharp(f).extract(box).resize(N, N, { fit: 'cover' }).removeAlpha().png().toBuffer();
  };
  // Imita una foto: mas pequeño, girado, sobre un fondo de cuadros con ruido, desenfocado y con otra luz
  const photo = async (f, seed) => {
    const rnd = random(seed);
    const s = 150 + Math.floor(rnd() * 70);
    const turned = await sharp(f).resize(s, s, { fit: 'contain', background: CLEAR }).rotate((rnd() - 0.5) * 40, { background: CLEAR }).png().toBuffer();
    const m = await sharp(turned).metadata();
    const color = [rnd(), rnd(), rnd()].map(x => 50 + x * 160);
    const back = Buffer.alloc(N * N * 3);
    for (let i = 0; i < N * N; i++) for (let k = 0; k < 3; k++) {
      back[i * 3 + k] = Math.max(0, Math.min(255, color[k] + (((i % N) >> 5) + ((i / N | 0) >> 5)) % 2 * 30 + (rnd() - 0.5) * 40));
    }
    const input = await sharp(turned).resize(Math.min(m.width, N), Math.min(m.height, N), { fit: 'inside' }).toBuffer();
    const joined = await sharp(back, { raw: { width: N, height: N, channels: 3 } }).composite([{ input, gravity: 'centre' }]).png().toBuffer();
    return sharp(joined).blur(1).modulate({ brightness: 0.75 + rnd() * 0.5, saturation: 0.8 }).tint({ r: 255, g: 240, b: 220 }).jpeg({ quality: 60 }).toBuffer();
  };

  // Imita una captura o una foto hecha de lejos: el Pokemon pequeño y casi todo fondo. La mitad son verticales, como un movil.
  const far = async (f, seed) => {
    const rnd = random(seed);
    const tall = rnd() < 0.5, W = tall ? 118 : N;
    const s = Math.round(tall ? 60 + rnd() * 60 : 80 + rnd() * 70);
    const [top, bottom] = [0, 1].map(() => [rnd(), rnd(), rnd()].map(x => 60 + x * 195));
    const back = Buffer.alloc(N * N * 3, 255);
    for (let y = 0; y < N; y++) for (let x = (N - W) >> 1; x < (N + W) >> 1; x++) for (let k = 0; k < 3; k++) back[(y * N + x) * 3 + k] = top[k] + (bottom[k] - top[k]) * y / N;
    const w = Math.min(s, W);
    const input = await sharp(f).resize(w, s, { fit: 'contain', background: CLEAR }).png().toBuffer();
    return sharp(back, { raw: { width: N, height: N, channels: 3 } }).composite([{ input, left: Math.round((N - w) / 2 + (rnd() - 0.5) * (W - w)), top: Math.round((N - s) / 2 + (rnd() - 0.5) * 60) }]).jpeg({ quality: 80 }).toBuffer();
  };

  // Un trozo al azar de una foto, con los mismos acercamientos que mira la web
  const piece = async (f, seed, zoom) => {
    const rnd = random(seed);
    const m = await sharp(f).metadata();
    const side = Math.floor(Math.min(m.width, m.height) / zoom);
    return sharp(f).extract({ left: Math.floor(rnd() * (m.width - side)), top: Math.floor(rnd() * (m.height - side)), width: side, height: side }).toColourspace('srgb').toBuffer();
  };

  const work = [];
  for (const dir of ['art', 'art-shiny', 'home', 'home-shiny', 'showdown', 'showdown-shiny']) list(dir).forEach((f, i) => {
    const id = parseInt(f), path = join(DIR, dir, f), test = dir.startsWith('showdown') ? ' test' : '';
    work.push([`${dir} limpio${test}`, id, () => flat(path)], [`${dir} foto${test}`, id, () => photo(path, id * 31 + 3)], [`${dir} lejos${test}`, id, () => far(path, id * 17 + i + 5)]);
  });
  for (const f of list('tcg')) {
    const id = parseInt(f), path = join(DIR, 'tcg', f), test = f.includes('test') ? ' test' : '';
    if (test && id % 3) continue; // con un tercio de las especies basta para medir
    work.push([`carta dibujo${test}`, id, () => drawing(path)], [`carta entera${test}`, id, () => flat(path)]);
  }
  list('photo').forEach((f, i) => [1, 1.6, 2.4].forEach((zoom, k) => work.push(['fondo', 0, () => piece(join(DIR, 'photo', f), (i * 3 + k + 1) * 7919, zoom)])));
  const out = [];
  for (let i = part; i < work.length; i += PROCS) {
    const [kind, id, image] = work[i];
    const px = await sharp(await image()).resize(N, N, { fit: 'cover' }).removeAlpha().raw().toBuffer();
    const x = new Float32Array(3 * N * N);
    for (let p = 0; p < N * N; p++) for (let k = 0; k < 3; k++) x[k * N * N + p] = px[p * 3 + k] / 127.5 - 1;
    const { pooler_output: v } = await model({ pixel_values: new Tensor('float32', x, [1, 3, N, N]) });
    out.push([kind, id, unit(v.data)]);
  }
  mkdirSync(EMB, { recursive: true });
  writeFileSync(join(EMB, `${part}.json`), JSON.stringify(out));
}

// ---------- 3. Clasificador: 768 pesos por version, o sea, por forma y color (analisis discriminante lineal, LDA) ----------
// Mide cuanto cambian las imagenes de una misma version entre si (dibujo, 3D, carta, foto) y da menos peso a eso.
const RIDGE = 1, NAMES = 33, SHARP = 0.2; // cuanto se suaviza, cuanto cuentan los nombres y lo tajante que es la probabilidad
const dot = (a, b) => { let s = 0; for (let k = 0; k < DIM; k++) s += a[k] * b[k]; return s; };

/** Agrupa los fondos que se parecen (k-medias): devuelve el grupo de cada uno */
function cluster(vectors) {
  let centers = Array.from({ length: BACKGROUNDS }, (_, k) => vectors[Math.floor((k * vectors.length) / BACKGROUNDS)]);
  let group = [];
  for (let round = 0; round < 15; round++) {
    group = vectors.map(v => {
      const near = centers.map(c => dot(c, v));
      return near.indexOf(Math.max(...near));
    });
    centers = centers.map((c, k) => {
      const mine = vectors.filter((_, i) => group[i] === k);
      return mine.length ? unit(c.map((_, i) => mine.reduce((t, v) => t + v[i], 0))) : c;
    });
  }
  return group;
}

function train(testing) {
  const all = readdirSync(EMB).flatMap(f => JSON.parse(readFileSync(join(EMB, f), 'utf8')));
  const names = JSON.parse(readFileSync(join(DIR, 'names.json'), 'utf8'));
  // Los modelos de Showdown y las cartas de prueba solo sirven para medir
  const data = all.filter(x => !x[0].endsWith(' test'));

  const backs = data.filter(x => x[0] === 'fondo');
  const groups = new Map(cluster(backs.map(x => x[2])).map((g, i) => [backs[i], g]));

  // Media de cada version (o tipo de fondo) y media de todos los Pokemon
  const versions = new Map(), center = new Float64Array(DIM);
  const keyOf = x => (groups.has(x) ? -1 - groups.get(x) : x[1] * 2 + x[0].includes('shiny'));
  for (const x of data) {
    if (!versions.has(keyOf(x))) versions.set(keyOf(x), { id: x[1], sp: known.get(x[1])?.sp ?? 0, n: 0, mean: new Float64Array(DIM) });
    const c = versions.get(keyOf(x));
    c.n++;
    for (let k = 0; k < DIM; k++) c.mean[k] += x[2][k];
  }
  // En orden: los fondos y, de cada Pokemon, la version normal antes que la variocolor (tune.py cuenta con ello)
  const classes = [...versions].sort((a, b) => a[0] - b[0]).map(x => x[1]), pokemon = classes.filter(c => c.sp);
  for (const c of classes) for (let k = 0; k < DIM; k++) c.mean[k] /= c.n;
  for (const c of pokemon) for (let k = 0; k < DIM; k++) center[k] += c.mean[k] / pokemon.length;
  // Covarianza dentro de cada version (solo la mitad de abajo: es simetrica)
  const cov = Array.from({ length: DIM }, () => new Float64Array(DIM));
  for (const x of data) {
    const { mean } = versions.get(keyOf(x)), d = x[2].map((v, k) => v - mean[k]);
    for (let i = 0; i < DIM; i++) for (let j = 0; j <= i; j++) cov[i][j] += (d[i] * d[j]) / data.length;
  }
  const extra = RIDGE * cov.reduce((t, row, i) => t + row[i] / DIM, 0);
  // Cholesky: cov = L * L', para resolver cov * peso = media
  const L = Array.from({ length: DIM }, () => new Float64Array(DIM));
  for (let i = 0; i < DIM; i++) for (let j = 0; j <= i; j++) {
    let x = cov[i][j] + (i === j ? extra : 0);
    for (let k = 0; k < j; k++) x -= L[i][k] * L[j][k];
    L[i][j] = i === j ? Math.sqrt(x) : x / L[j][j];
  }
  const solve = b => {
    const x = Float64Array.from(b);
    for (let i = 0; i < DIM; i++) { for (let k = 0; k < i; k++) x[i] -= L[i][k] * x[k]; x[i] /= L[i][i]; }
    for (let i = DIM - 1; i >= 0; i--) { for (let k = i + 1; k < DIM; k++) x[i] -= L[k][i] * x[k]; x[i] /= L[i][i]; }
    return x;
  };
  const anyName = names[0].map((_, k) => names.reduce((t, v) => t + v[k], 0) / names.length); // los fondos no tienen nombre: la media
  const weights = [], bias = new Float32Array(classes.length);
  classes.forEach(({ sp, mean }, c) => {
    const w = solve(mean.map((x, k) => x - center[k]));
    bias[c] = -SHARP * (dot(w, mean) + dot(w, center)) / 2;
    weights.push(...w.map((x, k) => SHARP * x + NAMES * (names[sp - 1] ?? anyName)[k]));
  });
  // Un byte por peso: ocupa 4 veces menos y acierta lo mismo
  const scale = weights.reduce((m, x) => Math.max(m, Math.abs(x)), 0) / 127;
  const bytes = Int8Array.from(weights, x => Math.round(x / scale));

  if (!testing) {
    const parts = [new Float32Array([scale]), bias, Uint16Array.from(classes, c => c.id), Uint16Array.from(classes, c => c.sp), bytes];
    writeFileSync(join(DIR, 'start.bin'), Buffer.concat(parts.map(x => Buffer.from(x.buffer))));
    console.log(`start.bin guardado: ${classes.length} versiones`);
    return;
  }
  const results = [];
  for (const kind of new Set(all.map(x => x[0]).filter(k => k.endsWith(' test')))) {
    const set = all.filter(x => x[0] === kind);
    let first = 0, five = 0, form = 0;
    for (const [, id, v] of set) {
      const o = Array.from(bias, (b, c) => b + scale * dot(bytes.subarray(c * DIM, (c + 1) * DIM), v));
      const max = Math.max(...o), sum = o.reduce((t, x) => t + Math.exp(x - max), 0);
      // Cada especie suma lo de sus versiones, como en src/lib/scan.ts
      const p = names.map(() => 0), sp = known.get(id).sp, forms = {};
      o.forEach((x, c) => {
        const q = Math.exp(x - max) / sum;
        if (classes[c].sp) p[classes[c].sp - 1] += q;
        if (classes[c].sp === sp) forms[classes[c].id] = (forms[classes[c].id] ?? 0) + q;
      });
      const mine = p[sp - 1], better = p.filter(x => x > mine).length;
      first += better === 0;
      five += better < 5;
      // Una forma especial solo si gana por el doble a la normal
      const [best, q] = Object.entries(forms).sort((a, b) => b[1] - a[1])[0];
      form += better === 0 && (q >= 2 * forms[sp] ? +best : sp) === id;
      results.push([Math.max(...p), better === 0]);
    }
    const pct = x => `${(100 * x / set.length).toFixed(0)}%`;
    console.log(kind.padEnd(28), set.length, `a la primera ${pct(first)}, entre los 5 primeros ${pct(five)}, especie y forma ${pct(form)}`);
  }
  // Para elegir a partir de que probabilidad decir que esta seguro (SURE en src/pages/Scan.tsx)
  for (const min of [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]) {
    const sure = results.filter(r => r[0] >= min);
    console.log(`probabilidad >= ${min}: ${(100 * sure.length / results.length).toFixed(0)}% de las fotos, acierta ${(100 * sure.filter(r => r[1]).length / sure.length).toFixed(0)}%`);
  }
}

setPriority(constants.priority.PRIORITY_LOW); // que se pueda usar el ordenador mientras tanto
if (process.argv[2] === '--part') await embed(Number(process.argv[3]));
else {
  if (!existsSync(EMB)) {
    await download();
    await embedNames();
    await Promise.all(Array.from({ length: PROCS }, (_, i) => new Promise((ok, no) => {
      spawn(process.execPath, [import.meta.filename, '--part', String(i)], { stdio: 'inherit' }).on('exit', code => (code ? no(new Error(`parte ${i}: ${code}`)) : ok()));
    })));
  }
  train(process.argv.includes('--test'));
}
