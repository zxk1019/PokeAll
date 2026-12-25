// Se ejecuta después de vite build (npm run build): pone en dist/sw.js un hash de todo lo demás
// (datos, JS, CSS, index.html). Así la caché del service worker cambia sola cuando cambia algo.
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

const DIST = join(import.meta.dirname, '..', 'dist');
const sw = join(DIST, 'sw.js');
const files = (await readdir(DIST, { recursive: true, withFileTypes: true }))
  .filter(f => f.isFile() && f.name !== 'sw.js')
  .map(f => join(f.parentPath, f.name))
  .sort();
const hash = createHash('sha256');
for (const file of files) hash.update(relative(DIST, file).replaceAll('\\', '/')).update(await readFile(file));
const version = hash.digest('hex').slice(0, 12);

// Los nombres de los JS y CSS cambian en cada build: el service worker necesita la lista para guardarlos
const assets = files.map(f => './' + relative(DIST, f).replaceAll('\\', '/')).filter(f => f.startsWith('./assets/') && !f.endsWith('.wasm')); // el motor del escaner (15 MB) solo se baja al usarlo

const code = await readFile(sw, 'utf8');
for (const mark of ['__BUILD_VERSION__', '/* __BUILD_ASSETS__ */']) if (!code.includes(mark)) throw new Error(`dist/sw.js no tiene ${mark}`);
await writeFile(sw, code.replace('__BUILD_VERSION__', version).replace('/* __BUILD_ASSETS__ */', assets.map(a => `'${a}'`).join(', ')));
console.log(`sw.js: versión ${version} (${files.length} archivos)`);
