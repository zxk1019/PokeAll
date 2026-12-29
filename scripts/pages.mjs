// npm run pages, despues de npm run build (al publicar lo hace GitHub; en local no hace falta): crea un archivo para cada pagina y cada idioma (dist/es/pokemon/6.html...).
// Todos cargan la misma web, pero cada uno lleva ya su titulo, su descripcion, su imagen y sus enlaces: es lo que leen Google, WhatsApp o Discord.
// Tambien hace las imagenes para compartir (dist/og), el mapa para los buscadores (sitemap.xml) y 404.html.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { createServer } from 'vite';

const ROOT = join(import.meta.dirname, '..'), DIST = join(ROOT, 'dist');
const SITE = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8')).homepage;
const data = async name => JSON.parse(await readFile(join(ROOT, 'public', 'data', name + '.json'), 'utf8'));
const names = ['pokemon', 'species', 'items', 'moves', 'abilities', 'evolutions', 'meta', 'tones', 'learnsets', 'ability-effects'];
const [pokemon, species, items, moves, abilities, evolutions, meta, tones, learnsets, effects] = await Promise.all(names.map(data));
const raw = { pokemon, species, items, moves, abilities, evolutions, meta, tones, learnsets, effects };

// Los textos de la web estan en TypeScript: los lee Vite. Con su propia cache, para no romper la de npm run dev si esta abierto
const vite = await createServer({ root: ROOT, cacheDir: join(ROOT, 'node_modules', '.vite-pages'), server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
globalThis.matchMedia = () => ({ matches: false }); // la usa src/lib/pokemon.ts y aqui no hay navegador
const { DICTS, LANGS } = await vite.ssrLoadModule('/src/lib/i18n.tsx');
const { SECTIONS, earlyFiles } = await vite.ssrLoadModule('/src/lib/routes.ts');
const { pageData } = await vite.ssrLoadModule('/src/lib/page-data.ts');
const { DESCRIPTIONS } = await vite.ssrLoadModule('/src/lib/descriptions.ts');
await vite.close();

const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const short = s => (s.length > 200 ? s.slice(0, 199).trimEnd() + '…' : s);
// Cada seccion pide la letra y sus datos a la vez que el codigo de la web, sin esperar a que arranque (si la letra llega tarde, los textos se mueven)
const font = (await readdir(join(DIST, 'assets'))).find(f => f.endsWith('.woff2'));
const link = (as, file) => `<link rel="preload" as="${as}" href="${new URL(SITE).pathname}${file}" crossorigin />`;
const preload = section => link('font', `assets/${font}`) + (earlyFiles(section) ?? []).map(f => link('fetch', `data/${f}.json`)).join('');
const template = (await readFile(join(DIST, 'index.html'), 'utf8')).replace(preload(''), '');
const TAG = { zh: 'zh-Hans', en: 'en', es: 'es' };
const urls = [];

const sections = Object.entries(SECTIONS).map(([path, title]) => [path, l => DICTS[l][title]]);
const main = ['', 'pokedex', 'data', 'tools', 'games'].map(path => [path, l => (path ? DICTS[l][SECTIONS[path]] : 'PokeAll')]);
/** Titulo, texto y enlaces de la pagina, debajo del circulo de carga (fuera de la pantalla): Google los ve sin esperar a la web, que los cambia por los suyos al arrancar.
    groups: [titulo, [[direccion, idioma -> nombre]]] */
function body(lang, title, text, groups) {
  const list = links => links.map(([path, name]) => `<a href="${new URL(SITE).pathname}${lang}/${path}">${esc(name(lang))}</a>`).join(' ');
  return `<div class="page"><h1>${esc(title)}</h1><p>${esc(text)}</p>`
    + groups.filter(([, links]) => links.length).map(([key, links]) => `<h2>${esc(DICTS[lang][key])}</h2><p>${list(links)}</p>`).join('')
    + `<nav>${list(main)}</nav></div>`;
}

/** path: 'pokemon/6' ('' = portada). info: idioma -> { title, text, image }. groups: sus enlaces. head: lo que haga falta de mas en el <head> */
async function page(path, info, groups, head = '') {
  const url = lang => `${SITE}${lang}/${path}`;
  const others = LANGS.map(l => `<link rel="alternate" hreflang="${TAG[l]}" href="${url(l)}" />`).join('');
  await Promise.all(LANGS.map(async lang => {
    const { title, text, image } = info(lang);
    const set = (html, key, value) => html.replace(new RegExp(`((?:name|property)="${key}" content=")[^"]*`), (_, start) => start + esc(value));
    let html = template.replace(/<html lang="[^"]*"/, `<html lang="${TAG[lang]}"`)
      .replace(/<title>[^<]*/, () => '<title>' + esc(title))
      .replace('</head>', () => `<link rel="canonical" href="${url(lang)}" />${others}${head}</head>`)
      .replace('</main></div>', () => `${body(lang, title.replace(/ · PokeAll$/, ''), text, groups)}</main></div><noscript><style>main > .status { display: none !important; }</style></noscript>`);
    for (const [key, value] of Object.entries({ description: text, 'og:title': title, 'og:description': text, 'og:url': url(lang) })) html = set(html, key, value);
    if (image) for (const [key, value] of Object.entries({ 'og:image': SITE + image, 'og:image:width': '600', 'og:image:height': '315', 'og:image:alt': title })) html = set(html, key, value);
    const file = join(DIST, lang, (path || 'index') + '.html');
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, html);
    urls.push(url(lang));
  }));
}

/** Con los datos dentro, la pagina se dibuja sin esperar a los de toda la web */
const withData = (section, id) => '<link rel="preconnect" href="https://raw.githubusercontent.com" crossorigin /><script type="application/json" id="page-data">'
  + JSON.stringify(pageData(raw, section, id)).replaceAll('<', '\\u003c') + '</script>';
const t = (lang, key) => DICTS[lang][key];
await page('', l => ({ title: `PokeAll · ${t(l, 'tagline')}`, text: t(l, 'share') }), [['nav.data', sections]], preload(''));
// Los enlaces de cada cosa a las que tienen que ver con ella
const to = (path, list) => list.filter(Boolean).map(x => [`${path}/${x.id}`, l => x.n[l]]);
const byId = list => { const map = new Map(list.map(x => [x.id, x])); return ids => [...new Set(ids)].map(id => map.get(id)); };
const pokemonOf = byId(pokemon), itemsOf = byId(items), movesOf = byId(moves), abilitiesOf = byId(abilities);
const normal = ids => pokemonOf(ids.map(id => species[id - 1]?.forms[0])); // la forma normal de cada especie
const all = { pokedex: to('pokemon', normal(species.map(s => s.id))), items: to('item', items), moves: to('move', moves), abilities: to('ability', abilities) };
for (const [path, title] of Object.entries(SECTIONS)) await page(path, l => ({ title: `${t(l, title)} · PokeAll`, text: DESCRIPTIONS[path][l] }), all[path] ? [[title, all[path]]] : [['nav.data', sections]], preload(path));
const type = (id, l) => meta.types[id - 1].n[l];
for (const p of pokemon) {
  const sp = species[p.sp - 1];
  const family = (evolutions[sp.chain] ?? []).flatMap(e => [e.from, e.to]).filter(id => id !== p.sp);
  const groups = [
    ['pk.evolution', to('pokemon', normal(family))], ['pk.forms', to('pokemon', pokemonOf(sp.forms.filter(id => id !== p.id)))],
    ['nav.types', [['types', l => p.t.map(id => type(id, l)).join(' / ')]]], ['pk.abilities', to('ability', abilitiesOf(p.ab.map(a => a[0])))],
    ['pk.moves', to('move', movesOf((learnsets[p.id] ?? learnsets[sp.forms[0]])?.m.filter(m => m[1] === 1).map(m => m[0]) ?? []))],
    ['pk.heldItems', to('item', itemsOf(p.held ?? []))], ['nav.pokedex', to('pokemon', normal([p.sp - 1, p.sp + 1]))],
  ];
  const thumb = tones[p.id] ? `<link rel="preload" as="image" href="${new URL(SITE).pathname}thumbs/${p.id}.webp" />` : '';
  await page(`pokemon/${p.id}`, l => ({
    title: `${p.n[l]} · PokeAll`, image: tones[p.id] && `og/${p.id}.jpg`,
    text: short(`#${String(p.sp).padStart(4, '0')} · ${p.t.map(id => type(id, l)).join(' / ')} · ${sp.g[l]}${l === 'zh' ? '。' : '. '}${sp.d[l]}`),
  }), groups, thumb + withData('pokemon', p.id));
}
const moveText = new Map(moves.map(m => [m.id, m.d])); // las MT enseñan el texto de su movimiento
const learners = new Map(moves.map(m => [m.id, []]));
for (const p of pokemon) for (const id of new Set(learnsets[p.id]?.m.map(m => m[0]))) learners.get(id)?.push(p);
const related = {
  item: x => [['item.teaches', to('move', movesOf([x.tm]))], ['item.evolves', to('pokemon', normal(x.evo ?? []))], ['item.heldBy', to('pokemon', pokemonOf(x.held ?? []))], ['nav.items', [['items', l => t(l, 'nav.items')]]]],
  // Hay movimientos que aprenden mil Pokemon: con cien basta, los demas ya salen en la Pokedex
  move: x => [['col.type', [['types', l => type(x.t, l)]]], ['method.4', to('item', itemsOf([x.tm]))], ['mv.learners', to('pokemon', learners.get(x.id).slice(0, 100))], ['nav.moves', [['moves', l => t(l, 'nav.moves')]]]],
  ability: x => [['ab.holders', to('pokemon', pokemon.filter(p => p.ab.some(a => a[0] === x.id) || x.tera?.includes(p.id)))], ['nav.abilities', [['abilities', l => t(l, 'nav.abilities')]]]],
};
for (const [path, list] of [['item', items], ['move', moves], ['ability', abilities]])
  for (const x of list) await page(`${path}/${x.id}`, l => ({ title: `${x.n[l]} · PokeAll`, text: short(x.d[l] ?? moveText.get(x.tm)?.[l] ?? t(l, 'share')) }), related[path](x), withData(path, x.id));

// Direcciones que no existen: se abre la web y ella decide. La raiz (sin idioma) abre la portada
await writeFile(join(DIST, '404.html'), template);
await writeFile(join(DIST, 'index.html'), template.replace('</head>', preload('') + '</head>'));
await writeFile(join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.sort().map(u => `<url><loc>${u}</loc></url>`).join('\n')}</urlset>`);

// ---------- imagen de cada Pokemon: su miniatura sobre su color, como en su ficha ----------
/** El color de la cabecera (oklch, como en styles.css) pasado a RGB */
function rgb(L, C, h) {
  const a = C * Math.cos((h * Math.PI) / 180), b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963 * a + 0.2158 * b) ** 3, m = (L - 0.1056 * a - 0.0639 * b) ** 3, s = (L - 0.0895 * a - 1.2915 * b) ** 3;
  return [4.0767 * l - 3.3077 * m + 0.231 * s, -1.2685 * l + 2.6098 * m - 0.3413 * s, -0.0042 * l - 0.7034 * m + 1.7076 * s]
    .map(v => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055))));
}
await mkdir(join(DIST, 'og'), { recursive: true });
await Promise.all(Object.entries(tones).map(async ([id, [hue, chroma]]) => {
  const [r, g, b] = rgb(0.83, chroma * 1.08, hue);
  const art = await sharp(join(ROOT, 'public', 'thumbs', id + '.webp')).resize(290, 290).toBuffer();
  await sharp({ create: { width: 600, height: 315, channels: 3, background: { r, g, b } } }).composite([{ input: art }]).jpeg({ quality: 80, mozjpeg: true }).toFile(join(DIST, 'og', id + '.jpg'));
}));
console.log(`${urls.length} páginas y ${Object.keys(tones).length} imágenes para compartir`);
