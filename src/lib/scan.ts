// Escaner: reconoce el Pokemon de una foto dentro del navegador, la foto no sale del dispositivo.
// 1. SigLIP 2 (Google, Apache 2.0), afinado con figuras de Pokemon, resume la foto en 768 numeros.
// 2. versions.bin tiene otros 768 por version (formas y variocolores) y por tipo de fondo sin Pokemon: gana la especie que mas se parece. Como se hizo: scripts/scan/README.md
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url';

const DIR = `${import.meta.env.BASE_URL}scan/`;
const DIM = 768;
const SIZE = 256;
const PIXELS = 3 * SIZE * SIZE;
/** Trozo cuadrado de la foto: cuanto se acerca y donde (0 = arriba o izquierda, 1 = abajo o derecha) */
type Zone = [zoom: number, x: number, y: number];
const WHOLE: Zone = [1, 0, 0];
const CLOSER = [1.6, 2.4];
/** Con tarjeta grafica se busca por toda la foto: entera y 9 trozos de cada acercamiento */
const ALL: Zone[] = [WHOLE, ...CLOSER.flatMap(zoom => [0, 0.5, 1].flatMap(y => [0, 0.5, 1].map((x): Zone => [zoom, x, y])))];
/** Sin ella cada trozo tarda 1 segundo o mas: solo se miran los del centro, y solo si la foto entera no llega a esta probabilidad */
const CENTER = CLOSER.map((zoom): Zone => [zoom, 0.5, 0.5]);
const DOUBT = 0.6;
/** Lo que ocupa la primera descarga: el modelo y el motor */
export const DOWNLOAD_MB = 95;
/** id: la forma que mas se parece dentro de esa especie */
export interface Match { sp: number; id: number; p: number }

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
      import('onnxruntime-web/webgpu'), download(wasmUrl, add), download(DIR + 'siglip2-b32-q4-3.onnx', add), download(DIR + 'versions-3.bin', add),
    ]);
    ort.env.wasm.wasmBinary = wasm.buffer as ArrayBuffer;
    ort.env.wasm.numThreads = 1; // con mas hilos hacen falta cabeceras que GitHub Pages no deja poner
    // La escala (float32) y, por version, un ajuste (float32), su Pokemon y su especie (uint16; 0 si es un fondo) y los pesos (int8)
    const scale = new DataView(heads.buffer).getFloat32(0, true);
    const count = (heads.length - 4) / (8 + DIM);
    const bias = new Float32Array(heads.buffer, 4, count);
    const ids = new Uint16Array(heads.buffer, 4 + 4 * count, count);
    const species = new Uint16Array(heads.buffer, 4 + 6 * count, count);
    const w = new Int8Array(heads.buffer, 4 + 8 * count);

    /** Prepara el modelo en la tarjeta grafica o en el procesador; devuelve los 768 numeros de cada imagen */
    const start = async (gpu: boolean) => {
      const session = await ort.InferenceSession.create(model, { executionProviders: [gpu ? 'webgpu' : 'wasm'], logSeverityLevel: 3 });
      return async (x: Float32Array) => {
        const out = await session.run({ pixel_values: new ort.Tensor('float32', x, [x.length / PIXELS, 3, SIZE, SIZE]) });
        const v = out.pooler_output.data as Float32Array;
        if (!v.every(Number.isFinite)) throw new Error('resultado no valido');
        return v;
      };
    };
    let gpu = true;
    let embed: Awaited<ReturnType<typeof start>>;
    try {
      embed = await start(true);
      await embed(new Float32Array(ALL.length * PIXELS)); // la primera vez prepara la grafica; si no hay o no puede, falla aqui
    } catch {
      gpu = false;
      embed = await start(false);
    }

    /** Probabilidad de cada version en cada trozo del cuadrado de la foto */
    const look = async (img: CanvasImageSource, sx: number, sy: number, side: number, zones: Zone[]) => {
      const c = document.createElement('canvas');
      c.width = c.height = SIZE;
      const g = c.getContext('2d', { willReadFrequently: true })!;
      g.imageSmoothingQuality = 'high';
      const x = new Float32Array(zones.length * PIXELS);
      zones.forEach(([zoom, zx, zy], z) => {
        const s = side / zoom;
        g.fillStyle = '#fff'; // por si la imagen tiene el fondo transparente
        g.fillRect(0, 0, SIZE, SIZE);
        g.drawImage(img, sx + (side - s) * zx, sy + (side - s) * zy, s, s, 0, 0, SIZE, SIZE);
        const px = g.getImageData(0, 0, SIZE, SIZE).data;
        for (let i = 0; i < SIZE * SIZE; i++) for (let k = 0; k < 3; k++) x[z * PIXELS + k * SIZE * SIZE + i] = px[i * 4 + k] / 127.5 - 1;
      });
      const all = await embed(x);
      return zones.map((_, z) => {
        const v = all.subarray(z * DIM, (z + 1) * DIM);
        const len = Math.hypot(...v);
        const scores = Array.from(bias, (b, s) => {
          let dot = 0;
          for (let i = 0; i < DIM; i++) dot += w[s * DIM + i] * v[i];
          return b + (dot * scale) / len;
        });
        const max = Math.max(...scores);
        const exp = scores.map(s => Math.exp(s - max));
        const sum = exp.reduce((a, b) => a + b, 0);
        return exp.map(e => e / sum);
      });
    };
    /** Probabilidad de cada especie: la suma de todas sus versiones (los fondos no cuentan) */
    const bySpecies = (versions: number[]) => {
      const total = new Map<number, number>();
      versions.forEach((p, i) => { if (species[i]) total.set(species[i], (total.get(species[i]) ?? 0) + p); });
      return total;
    };
    /** Junta los trozos sumando las probabilidades elevadas a power: con 2 mandan los trozos donde se ve claro, con 1 cuentan todos igual.
     *  Devuelve las especies en orden. Su probabilidad se multiplica por la del trozo donde mejor se ve: si en todos parece un fondo, sale baja */
    const join = (zones: number[][], power: number) => {
      const total = new Map<number, number>(), peak = new Map<number, number>();
      let sum = 0;
      for (const z of zones) for (const [sp, p] of bySpecies(z)) {
        total.set(sp, (total.get(sp) ?? 0) + p ** power);
        peak.set(sp, Math.max(peak.get(sp) ?? 0, p));
        sum += p ** power;
      }
      return [...total].sort((a, b) => b[1] - a[1]).map(([sp, p]) => ({ sp, p: (p / sum) * peak.get(sp)! }));
    };
    /** La forma se mira en la foto entera (en un trozo no se ve bien). Una especial solo se dice si gana por el doble a la normal (la de id = especie) */
    const formOf = (sp: number, whole: number[]) => {
      const forms = new Map<number, number>();
      whole.forEach((p, i) => { if (species[i] === sp) forms.set(ids[i], (forms.get(ids[i]) ?? 0) + p); });
      const [id, p] = [...forms].reduce((a, b) => (b[1] > a[1] ? b : a));
      return p >= 2 * forms.get(sp)! ? id : sp;
    };
    return async (img, sx, sy, side) => {
      const zones = await look(img, sx, sy, side, gpu ? ALL : [WHOLE]);
      const [whole] = zones;
      if (!gpu && Math.max(...bySpecies(whole).values()) < DOUBT) for (const z of CENTER) zones.push(...await look(img, sx, sy, side, [z]));
      return join(zones, gpu ? 2 : 1).slice(0, 5).map(({ sp, p }) => ({ sp, id: formOf(sp, whole), p }));
    };
  })();
  scanner.catch(() => { scanner = null; });
  return scanner;
}
