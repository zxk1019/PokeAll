// Titulo de cada seccion: para la pestaña del navegador y para los archivos que ven Google y WhatsApp (scripts/pages.mjs).
import type { Key } from './i18n';

export const SECTIONS: Record<string, Key> = {
  pokedex: 'nav.pokedex', data: 'nav.data', items: 'nav.items', abilities: 'nav.abilities', moves: 'nav.moves', types: 'nav.types', natures: 'nav.natures', translator: 'tr.title',
  team: 'team.title', favorites: 'nav.favorites', account: 'account.title', privacy: 'privacy.title', support: 'support.title', backup: 'backup.title',
  tools: 'nav.tools', scan: 'scan.title', calc: 'calc.title', speed: 'speed.title', compare: 'cmp.title', size: 'size.title', catch: 'catch.title',
  games: 'nav.games', pack: 'pack.title', album: 'album.title', daily: 'daily.title', grid: 'grid.title',
  quiz: 'quiz.title', cry: 'cry.title', 'higher-lower': 'hl.title', 'type-quiz': 'tq.title', top10: 'top.title',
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
