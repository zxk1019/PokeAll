// Escaner: reconoce el Pokemon de una foto dentro del navegador, la foto no sale del dispositivo.
// 1. SigLIP 2 (Google, Apache 2.0) resume la foto en 768 numeros.
// 2. heads.bin tiene otros 768 por especie: gana la que mas se parece. Como se hizo: scripts/scan/README.md
import type { InferenceSession } from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';

const DIR = `${import.meta.env.BASE_URL}scan/`;
const DIM = 768;
const SIZE = 256;
/** Lo que ocupa la primera descarga: el modelo y el motor */
export const DOWNLOAD_MB = 74;
export interface Match { sp: number; p: number }

async function download(url: string, onProgress: (bytes: number) => void): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`${url} (${res.status})`);
  const parts: Uint8Array[] = [];
  const reader = res.body.getReader();
  for (let r = await reader.read(); !r.done; r = await reader.read()) { parts.push(r.value); onProgress(r.value.length); }
  const all = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return all;
}

type Scanner = (img: CanvasImageSource, sx: number, sy: number, side: number) => Promise<Match[]>;
let scanner: Promise<Scanner> | null = null;

/** Prepara el escaner (solo descarga la primera vez). onProgress recibe los MB descargados. */
export function loadScanner(onProgress: (mb: number) => void): Promise<Scanner> {
  scanner ??= (async (): Promise<Scanner> => {
    let bytes = 0;
    const add = (n: number) => { bytes += n; onProgress(bytes / 1e6); };
    const [ort, wasm, model, heads] = await Promise.all([
      import('onnxruntime-web/wasm'), download(wasmUrl, add), download(DIR + 'siglip2-b32-q4f16.onnx', add), download(DIR + 'heads.bin', add),
    ]);
    ort.env.wasm.wasmBinary = wasm.buffer as ArrayBuffer;
    ort.env.wasm.numThreads = 1; // con mas hilos hacen falta cabeceras que GitHub Pages no deja poner
    const session: InferenceSession = await ort.InferenceSession.create(model);
    // heads.bin: la escala (float32), un ajuste por especie (float32) y los pesos (int8)
    const scale = new DataView(heads.buffer).getFloat32(0, true);
    const species = (heads.length - 4) / (4 + DIM);
    const bias = new Float32Array(heads.buffer, 4, species);
    const w = new Int8Array(heads.buffer, 4 + 4 * species);

    return async (img, sx, sy, side) => {
      const c = document.createElement('canvas');
      c.width = c.height = SIZE;
      const g = c.getContext('2d', { willReadFrequently: true })!;
      g.fillStyle = '#fff'; // por si la imagen tiene el fondo transparente
      g.fillRect(0, 0, SIZE, SIZE);
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, sx, sy, side, side, 0, 0, SIZE, SIZE);
      const px = g.getImageData(0, 0, SIZE, SIZE).data;
      const x = new Float32Array(3 * SIZE * SIZE);
      for (let i = 0; i < SIZE * SIZE; i++) for (let k = 0; k < 3; k++) x[k * SIZE * SIZE + i] = px[i * 4 + k] / 127.5 - 1;

      const out = await session.run({ pixel_values: new ort.Tensor('float32', x, [1, 3, SIZE, SIZE]) });
      const v = out.pooler_output.data as Float32Array;
      const len = Math.hypot(...v);
      const scores = Array.from(bias, (b, s) => {
        let dot = 0;
        for (let i = 0; i < DIM; i++) dot += w[s * DIM + i] * v[i];
        return b + (dot * scale) / len;
      });
      const max = Math.max(...scores);
      const exp = scores.map(s => Math.exp(s - max));
      const sum = exp.reduce((a, b) => a + b, 0);
      return exp.map((e, s) => ({ sp: s + 1, p: e / sum })).sort((a, b) => b.p - a.p).slice(0, 5);
    };
  })();
  scanner.catch(() => { scanner = null; });
  return scanner;
}
