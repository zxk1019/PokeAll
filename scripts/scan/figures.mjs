// Fotografia modelos 3D de los Pokemon como si fueran figuras, para entrenar el escaner. Ver README.md de esta carpeta.
//   node scripts/scan/figures.mjs     baja los modelos y guarda 20 vistas de cada uno en data-raw/scan/figures
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..', '..');
const MODELS = join(ROOT, 'data-raw', 'scan', 'models'), OUT = join(ROOT, 'data-raw', 'scan', 'figures');
const REPO = 'Pokemon-3D-api/assets', VIEWS = 20, TABS = 3;
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

// ---------- De que Pokemon es cada modelo ----------
const POKEMON = JSON.parse(readFileSync(join(ROOT, 'public', 'data', 'pokemon.json'), 'utf8'));
const SUFFIX = { alolan: '-alola', galar: '-galar', hisuian: '-hisui', mega: '-mega', gmax: '-gmax', primal: '-primal', x: '-mega-x', y: '-mega-y' };
const SPECIAL = {
  fusion_Black_Kyurem: 10022, fusion_White_Kyurem: 10023, fusion_Dawn_Wings: 10156, fusion_Dusk_Mane: 10155, fusion_Ice_Rider: 10193, fusion_Shadow_Rider: 10194,
  galar_555: 10177, 'multiform_128-1': 10250, 'multiform_128-2': 10251, 'multiform_128-3': 10252, 'multiform_386-1': 10001, 'multiform_386-2': 10002, 'multiform_386-3': 10003,
  multiform_718_1: 10181, multiform_718_2: 718, multiform_718_3: 10120, multiform_875: 10185, multiform_999: 10263, multiform_ArchaludonCharging: 1018,
  multiform_BasculinBlueStripe: 10016, multiform_EnamorusTherian: 10249, multiform_Koraidon_Combat: 1007, multiform_Koraidon_Drive: 1007,
  multiform_LycanrocDuskForm: 10152, multiform_LycanrocMidnightForm: 10126, multiform_Miraidon_Aquatic: 1008, multiform_RotomFan: 10011, multiform_RotomFrost: 10010,
  multiform_RotomHeat: 10008, multiform_RotomMow: 10012, multiform_ShayminSky: 10006, multiform_WishiwashiSchool: 10127, origin_483: 10245, origin_484: 10246,
  origin_487: 10007, 'regular_916-F': 10254, unique_658: 10117, unique_800: 10157, unique_890: 10190, y_9: 10036,
};
/** Modelos rotos: con los colores mal, con piezas sueltas o estirados como un palo */
const BROKEN = new Set(`gmax_842 hisuian_571 mega_208 mega_384 mega_428 mega_604 mega_720 unique_150 ${[
  23, 78, 92, 147, 148, 152, 245, 336, 350, 384, 412, 495, 496, 497, '521-F', 563, 603, 642, 652, 664, 665, '668-F', 670, 687, 694, 717, 718, 719, 729, 730, 740, 758, 764,
  765, 771, 781, 793, 818, 819, 822, 843, 857, 867, 885, 891, 897, 902, 911, 914, 945, 974, 982, 1006, 1008].map(x => 'regular_' + x).join(' ')}`.split(' '));
const idOf = name => {
  if (BROKEN.has(name)) return 0;
  if (SPECIAL[name]) return SPECIAL[name];
  const [, group, n] = name.match(/^([a-z]+)_(\d+)/);
  if (group === 'regular') return +n;
  const slug = POKEMON.find(p => p.id === +n).slug + SUFFIX[group];
  return POKEMON.find(p => p.slug === slug)?.id ?? (group === 'hisuian' && +n > 898 ? +n : 0); // Sneasler y Overqwil solo existen asi
};

// ---------- Bajar los modelos (547 MB) ----------
mkdirSync(MODELS, { recursive: true });
mkdirSync(OUT, { recursive: true });
const { tree } = await (await fetch(`https://api.github.com/repos/${REPO}/git/trees/main?recursive=1`)).json();
const files = tree.filter(f => /^models\/opt\/(regular|alolan|galar|gmax|hisuian|mega|multiform|origin|primal|x|y|unique|fusion)\/.*\.glb$/.test(f.path));
let next = 0;
await Promise.all(Array.from({ length: 16 }, async () => {
  while (next < files.length) {
    const { path } = files[next++], file = join(MODELS, path.split('/').slice(2).join('_'));
    if (existsSync(file)) continue;
    const res = await fetch(`https://raw.githubusercontent.com/${REPO}/main/${path}`);
    if (res.ok) writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
}));

// ---------- Fotografiarlos en un Chrome que no se ve ----------
const TYPES = { html: 'text/html', js: 'text/javascript', wasm: 'application/wasm' };
const server = createServer((req, res) => {
  const [, dir, ...rest] = decodeURIComponent(req.url).split('/'), file = rest.join('/');
  if (dir === 'save') {
    const parts = [];
    req.on('data', d => parts.push(d)).on('end', () => { writeFileSync(join(OUT, file), Buffer.concat(parts)); res.end(); });
    return;
  }
  const path = dir === 'three' ? join(ROOT, 'node_modules', 'three', file) : dir === 'models' ? join(MODELS, file) : join(import.meta.dirname, 'figures.html');
  res.setHeader('content-type', TYPES[path.split('.').pop()] ?? 'application/octet-stream');
  createReadStream(path).on('error', () => { res.statusCode = 404; res.end(); }).pipe(res);
}).listen(0, '127.0.0.1');
await new Promise(ok => server.once('listening', ok));

const jobs = readdirSync(MODELS).sort().map((file, k) => [file, idOf(file.slice(0, -4)), k]).filter(([, id, k]) => id && !existsSync(join(OUT, `${id}_${k}_0.webp`)));
const wait = ms => new Promise(ok => setTimeout(ok, ms));

async function photographer() {
  const profile = mkdtempSync(join(tmpdir(), 'figures-'));
  const chrome = spawn(CHROME, ['--headless=new', '--force_high_performance_gpu', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `http://127.0.0.1:${server.address().port}/`], { stdio: 'ignore' });
  const portFile = join(profile, 'DevToolsActivePort');
  while (!existsSync(portFile)) await wait(200);
  const port = readFileSync(portFile, 'utf8').split('\n')[0];
  let page;
  while (!page) { await wait(200); page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.title === 'listo'); }
  const socket = new WebSocket(page.webSocketDebuggerUrl), waiting = new Map();
  await new Promise(ok => { socket.onopen = ok; });
  socket.onmessage = m => { const { id, result } = JSON.parse(m.data); waiting.get(id)?.(result); };
  let n = 0;
  const run = expression => new Promise(ok => { waiting.set(++n, ok); socket.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })); });
  while (jobs.length) {
    const [file, id, k] = jobs.shift();
    const { exceptionDetails } = await run(`shoot(${JSON.stringify(file)}, '${id}_${k}', ${VIEWS}, ${id * 7 + k + 4242})`);
    if (exceptionDetails) console.log('no se puede abrir', file);
    if (jobs.length % 100 === 0) console.log(`quedan ${jobs.length} modelos`);
  }
  chrome.kill();
  await wait(500);
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}
await Promise.all(Array.from({ length: TABS }, photographer));
server.close();
console.log(`${readdirSync(OUT).length} imagenes en data-raw/scan/figures`);
