// El escaner de verdad (src/lib/scan.ts, con su modelo) mirando fotos: avisa si un cambio hace que deje de acertar.
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { beforeAll, expect, test, vi } from 'vitest';
import { loadScanner } from '../src/lib/scan';

interface Photo { data: Buffer; width: number; height: number }

/** El lienzo del navegador no existe en Node: esto encoge el trozo haciendo la media de los pixeles */
const canvas = () => {
  const px: number[] = [];
  return {
    getContext: () => ({
      fillRect() {},
      drawImage({ data, width }: Photo, sx: number, sy: number, sw: number, sh: number, _x: number, _y: number, w: number, h: number) {
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const x0 = Math.floor(sx + (x * sw) / w), x1 = Math.max(x0 + 1, Math.floor(sx + ((x + 1) * sw) / w));
          const y0 = Math.floor(sy + (y * sh) / h), y1 = Math.max(y0 + 1, Math.floor(sy + ((y + 1) * sh) / h));
          for (let k = 0; k < 3; k++) {
            let sum = 0;
            for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) sum += data[(j * width + i) * 4 + k];
            px[(y * w + x) * 4 + k] = sum / ((x1 - x0) * (y1 - y0));
          }
        }
      },
      getImageData: () => ({ data: px }),
    }),
  };
};

let scan: Awaited<ReturnType<typeof loadScanner>>;
const look = async (file: string) => {
  const { data, info: { width, height } } = await sharp(file).flatten({ background: '#fff' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return scan({ data, width, height } as unknown as CanvasImageSource, 0, 0, width);
};

beforeAll(async () => {
  vi.stubGlobal('document', { createElement: canvas });
  vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync(url.startsWith('/scan/') ? `public${url}` : url.replace(/^\//, ''))));
  scan = await loadScanner(() => {});
}, 60000);

test.each([['bulbasaur', 1], ['venusaur', 3], ['charmeleon', 5], ['charizard-1', 6], ['charizard-2', 6], ['mimikyu', 778]])('foto real: %s', async (name, sp) => {
  const [best] = await look(`tests/scan/${name}.jpg`);
  expect(best.sp).toBe(sp);
  expect(best.p).toBeGreaterThan(0.3);
}, 30000);

// Mega-Charizard X, Vulpix de Alola, Zoroark de Hisui y Pokemon de generaciones altas
test.each([[6, 10034], [37, 10103], [571, 10239], [448, 448], [778, 778], [1000, 1000]])('dibujo oficial: especie %i, forma %i', async (sp, id) => {
  expect((await look(`public/thumbs/${id}.webp`))[0]).toMatchObject({ sp, id });
}, 30000);

test.each(['nada-1', 'nada-2'])('foto sin ningun Pokemon: %s', async name => {
  expect((await look(`tests/scan/${name}.jpg`))[0].p).toBeLessThan(0.3); // la web dice "¡Es este!" desde 0,6
}, 30000);
