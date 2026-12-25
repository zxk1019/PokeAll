// Entrena el escaner: crea public/scan/heads.bin. Ver README.md de esta carpeta.
//   node scripts/scan/train.mjs          pesos finales, con todas las imagenes
//   node scripts/scan/train.mjs --test   aparta imagenes, mide el acierto y no guarda nada
// Las imagenes y los calculos se guardan en data-raw/scan (no se sube a git), asi se puede cortar y seguir.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const ROOT = join(import.meta.dirname, '..', '..');
const DIR = join(ROOT, 'data-raw', 'scan');
const EMB = join(DIR, 'emb');
const SPECIES = 1025, DIM = 768, SIZE = 256, PROCS = 6;
const MODEL = 'onnx-community/siglip2-base-patch32-256-ONNX';
const SPRITES = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other';
const CARDS = 'PokemonTCG/pokemon-tcg-data';

/** Azar que siempre sale igual, para poder repetir el resultado */
const random = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const list = dir => readdirSync(join(DIR, dir)).sort();

// ---------- 1. Imagenes ----------
async function download() {
  const jobs = [];
  for (let id = 1; id <= SPECIES; id++) {
    jobs.push([`${SPRITES}/official-artwork/${id}.png`, `art/${id}.png`], [`${SPRITES}/home/${id}.png`, `home/${id}.png`]);
    if (id % 6 === 2 && id <= 905) jobs.push([`${SPRITES}/showdown/${id}.gif`, `showdown/${id}.gif`]);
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

// ---------- 2. Resumen de cada imagen y de cada nombre con SigLIP 2 (en varios procesos: tarda unos 10 minutos) ----------
const unit = v => { const len = Math.hypot(...v); return Array.from(v, x => +(x / len).toFixed(5)); };

/** El modelo tambien entiende texto: ya conoce a muchos Pokemon por su nombre en ingles */
async function embedNames() {
  const { SiglipTextModel, AutoTokenizer, env } = await import('@huggingface/transformers');
  env.cacheDir = join(DIR, 'model');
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

  const work = [];
  for (const dir of ['art', 'home', 'showdown']) for (const f of list(dir)) {
    const id = parseInt(f), path = join(DIR, dir, f), test = dir === 'showdown' ? ' test' : '';
    work.push([`${dir} limpio${test}`, id, () => flat(path)], [`${dir} foto${test}`, id, () => photo(path, id * 31 + 3)]);
  }
  for (const f of list('tcg')) {
    const id = parseInt(f), path = join(DIR, 'tcg', f), test = f.includes('test') ? ' test' : '';
    if (test && id % 3) continue; // con un tercio de las especies basta para medir
    work.push([`carta dibujo${test}`, id, () => drawing(path)], [`carta entera${test}`, id, () => flat(path)]);
  }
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

// ---------- 3. Clasificador: 768 pesos por especie (analisis discriminante lineal, LDA) ----------
// Mide cuanto cambian las imagenes de un mismo Pokemon entre si (dibujo, 3D, carta, foto) y da menos peso a eso.
const RIDGE = 1, NAMES = 33, SHARP = 0.2; // cuanto se suaviza, cuanto cuentan los nombres y lo tajante que es la probabilidad
const dot = (a, b) => { let s = 0; for (let k = 0; k < DIM; k++) s += a[k] * b[k]; return s; };

function train(testing) {
  const all = readdirSync(EMB).flatMap(f => JSON.parse(readFileSync(join(EMB, f), 'utf8')));
  const names = JSON.parse(readFileSync(join(DIR, 'names.json'), 'utf8'));
  const data = all.filter(x => !testing || !x[0].endsWith(' test'));

  // Media de cada especie y media de todas
  const means = names.map(() => new Float64Array(DIM)), count = names.map(() => 0), center = new Float64Array(DIM);
  for (const [, id, v] of data) { count[id - 1]++; for (let k = 0; k < DIM; k++) means[id - 1][k] += v[k]; }
  means.forEach((m, c) => { for (let k = 0; k < DIM; k++) { m[k] /= count[c]; center[k] += m[k] / SPECIES; } });
  // Covarianza dentro de cada especie (solo la mitad de abajo: es simetrica)
  const cov = Array.from({ length: DIM }, () => new Float64Array(DIM));
  for (const [, id, v] of data) {
    const d = v.map((x, k) => x - means[id - 1][k]);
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
  const weights = [], bias = new Float32Array(SPECIES);
  for (let c = 0; c < SPECIES; c++) {
    const w = solve(means[c].map((x, k) => x - center[k]));
    bias[c] = -SHARP * (dot(w, means[c]) + dot(w, center)) / 2;
    weights.push(...w.map((x, k) => SHARP * x + NAMES * names[c][k]));
  }
  // Un byte por peso: ocupa 4 veces menos y acierta lo mismo
  const scale = weights.reduce((m, x) => Math.max(m, Math.abs(x)), 0) / 127;
  const bytes = Int8Array.from(weights, x => Math.round(x / scale));

  if (!testing) {
    writeFileSync(join(ROOT, 'public', 'scan', 'heads.bin'), Buffer.concat([Buffer.from(new Float32Array([scale]).buffer), Buffer.from(bias.buffer), Buffer.from(bytes.buffer)]));
    console.log('heads.bin guardado');
    return;
  }
  const results = [];
  for (const kind of new Set(all.map(x => x[0]).filter(k => k.endsWith(' test')))) {
    const set = all.filter(x => x[0] === kind);
    let first = 0, five = 0;
    for (const [, id, v] of set) {
      const o = Array.from(bias, (b, c) => b + scale * dot(bytes.subarray(c * DIM, (c + 1) * DIM), v));
      const better = o.filter(x => x > o[id - 1]).length, max = Math.max(...o);
      first += better === 0;
      five += better < 5;
      results.push([1 / o.reduce((t, x) => t + Math.exp(x - max), 0), better === 0]);
    }
    console.log(kind.padEnd(22), set.length, `a la primera ${(100 * first / set.length).toFixed(0)}%, entre los 5 primeros ${(100 * five / set.length).toFixed(0)}%`);
  }
  // Para elegir a partir de que probabilidad decir que esta seguro (SURE en src/pages/Scan.tsx)
  for (const min of [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]) {
    const sure = results.filter(r => r[0] >= min);
    console.log(`probabilidad >= ${min}: ${(100 * sure.length / results.length).toFixed(0)}% de las fotos, acierta ${(100 * sure.filter(r => r[1]).length / sure.length).toFixed(0)}%`);
  }
}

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
