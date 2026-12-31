// Baja las fotos reales de figuras para entrenar el escaner y recorta la figura. Ver README.md de esta carpeta.
//   node scripts/scan/real.mjs     lee real.json y guarda los recortes en data-raw/scan/real
// Cada foto de real.json: especie, archivo en Flickr, titulo, y el recorte (izquierda, arriba y lado, de 0 a 1, en la foto puesta en un cuadrado blanco)
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

const OUT = join(import.meta.dirname, '..', '..', 'data-raw', 'scan', 'real'), SIDE = 768;
const { photos } = JSON.parse(readFileSync(join(import.meta.dirname, 'real.json'), 'utf8'));
mkdirSync(OUT, { recursive: true });
let next = 0, missing = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  while (next < photos.length) {
    const [species, path, , ...box] = photos[next++];
    const file = join(OUT, `${species}_${path.split('/')[1]}.jpg`);
    if (existsSync(file)) continue;
    const res = await fetch(`https://live.staticflickr.com/${path}.jpg`);
    if (!res.ok) { missing++; continue; }
    const whole = await sharp(Buffer.from(await res.arrayBuffer())).resize(SIDE, SIDE, { fit: 'contain', background: '#fff' }).toBuffer();
    const [left, top, size] = box.map(v => Math.round(v * SIDE));
    await sharp(whole).extract({ left, top, width: Math.min(size, SIDE - left), height: Math.min(size, SIDE - top) }).resize(288, 288, { fit: 'fill' }).jpeg({ quality: 92 }).toFile(file);
  }
}));
console.log(`${photos.length - missing} fotos, ${missing} ya no estan`);
