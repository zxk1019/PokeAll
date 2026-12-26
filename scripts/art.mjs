// Crea las miniaturas de la Pokedex (public/thumbs/*.webp) y el color de cada Pokemon (public/data/tones.json).
// Solo hace falta al añadir Pokemon nuevos:
//   node scripts/art.mjs
// Las ilustraciones se guardan en data-raw/art (no se sube a git), asi se puede cortar y seguir.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const ROOT = join(import.meta.dirname, '..');
const RAW = join(ROOT, 'data-raw', 'art'), THUMBS = join(ROOT, 'public', 'thumbs'), OWN = join(ROOT, 'public', 'art');
const ART = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork';
// Ilustraciones oficiales que PokeAPI no tiene. La web las lee de public/art (OWN_ART en src/lib/pokemon.ts)
const WIKIDEX = {
  10264: 'https://images.wikidexcdn.net/mwuploads/wikidex/e/e0/latest/20230305191915/Koraidon_montura_%28dream_world%29.png',
  10268: 'https://images.wikidexcdn.net/mwuploads/wikidex/b/ba/latest/20230305191918/Miraidon_montura_%28dream_world%29.png',
};
for (const dir of [RAW, THUMBS, OWN]) mkdirSync(dir, { recursive: true });

const linear = v => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** Color de sRGB a OKLab, solo a y b (el tono y la viveza) */
function ab(r, g, b) {
  r = linear(r); g = linear(g); b = linear(b);
  const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
  return [1.978 * l - 2.4286 * m + 0.4506 * s, 0.026 * l + 0.7828 * m - 0.8087 * s];
}

/** [tono en grados, viveza]: el tono que mas aparece en la ilustracion; casi sin viveza si el Pokemon es gris */
async function tone(file) {
  const px = await sharp(file).resize(48, 48).ensureAlpha().raw().toBuffer();
  const bins = Array.from({ length: 36 }, () => [0, 0, 0]);
  let n = 0;
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 200) continue;
    n++;
    const [a, b] = ab(px[i], px[i + 1], px[i + 2]), k = Math.hypot(a, b);
    if (k < 0.04) continue;
    const bin = bins[Math.floor(((Math.atan2(b, a) * 180 / Math.PI + 360) % 360) / 10)];
    bin[0] += k; bin[1] += a; bin[2] += b;
  }
  const top = bins.reduce((m, x) => (x[0] > m[0] ? x : m)), sum = bins.reduce((t, x) => t + x[0], 0);
  return [Math.round((Math.atan2(top[2], top[1]) * 180 / Math.PI + 360) % 360), sum / n < 0.012 ? 0.012 : 0.14];
}

const ids = JSON.parse(readFileSync(join(ROOT, 'public', 'data', 'pokemon.json'), 'utf8')).map(p => p.id);
const tones = {}, missing = [];
let next = 0;
await Promise.all(Array.from({ length: 12 }, async () => {
  while (next < ids.length) {
    const id = ids[next++], file = join(RAW, `${id}.png`);
    if (!existsSync(file)) {
      const res = await fetch(WIKIDEX[id] ?? `${ART}/${id}.png`).catch(() => null);
      if (!res?.ok) { missing.push(id); continue; }
      writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    }
    const own = join(OWN, `${id}.webp`);
    if (WIKIDEX[id] && !existsSync(own)) await sharp(file).webp({ quality: 85 }).toFile(own);
    tones[id] = await tone(file);
    const thumb = join(THUMBS, `${id}.webp`);
    if (!existsSync(thumb)) await sharp(file).resize(256, 256).webp({ quality: 72 }).toFile(thumb);
  }
}));
writeFileSync(join(ROOT, 'public', 'data', 'tones.json'), JSON.stringify(tones));
console.log(`${Object.keys(tones).length} Pokemon. Sin ilustracion: ${missing.join(', ') || 'ninguno'}`);
