// Titulo y descripcion de cada seccion: para la pestaña del navegador y para los archivos que ven Google y WhatsApp (scripts/pages.mjs).
import type { Key } from './i18n';

export const SECTIONS: Record<string, [title: Key, description?: Key]> = {
  pokedex: ['nav.pokedex'], data: ['nav.data'], items: ['nav.items', 'home.items'], abilities: ['nav.abilities', 'home.abilities'], moves: ['nav.moves', 'home.moves'],
  types: ['nav.types', 'home.types'], natures: ['nav.natures', 'home.natures'], translator: ['tr.title', 'home.translator'],
  team: ['team.title', 'team.hint'], favorites: ['nav.favorites'], account: ['account.title', 'account.desc'], privacy: ['privacy.title', 'privacy.short'], support: ['support.title', 'support.hint'], backup: ['backup.title', 'backup.desc'],
  tools: ['nav.tools'], scan: ['scan.title', 'tools.scan'], calc: ['calc.title', 'home.calc'], speed: ['speed.title', 'tools.speed'], compare: ['cmp.title', 'home.compare'],
  size: ['size.title', 'tools.size'], catch: ['catch.title', 'tools.catch'],
  games: ['nav.games'], pack: ['pack.title', 'games.pack'], album: ['album.title', 'album.desc'], daily: ['daily.title', 'games.daily'], grid: ['grid.title', 'games.grid'],
  quiz: ['quiz.title', 'home.quiz'], cry: ['cry.title', 'games.cry'], 'higher-lower': ['hl.title', 'games.hl'], 'type-quiz': ['tq.title', 'games.tq'], top10: ['top.title', 'games.top'],
};

// Que datos hacen falta para dibujar cada seccion, ademas de los Pokemon. El resto llega despues.
// Las que no estan aqui (las fichas...) esperan a tenerlo todo.
const EXTRA: Record<string, string[]> = {
  '': [], pokedex: [], data: [], items: ['items'], abilities: ['abilities'], moves: ['moves'], types: [], natures: [], translator: ['search'], search: ['search'],
  team: [], favorites: [], account: [], privacy: [], support: [], tools: [], scan: [], calc: ['search'], speed: ['items'], compare: ['abilities'], size: [], catch: ['items'],
  games: [], pack: [], album: [], daily: ['search'], grid: [], quiz: ['search'], cry: ['search'], 'higher-lower': [], 'type-quiz': [], top10: [],
};
/** Los archivos de datos con los que ya se puede ver una seccion ('' = portada) */
export const earlyFiles = (section: string) => EXTRA[section] && ['meta', 'dex', 'pokemon', 'tones', ...EXTRA[section]];
/** Los que necesita despues para funcionar: se piden antes que el resto */
export const NEXT: Record<string, string[]> = { calc: ['abilities', 'moves', 'items'] };
