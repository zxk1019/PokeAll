// Titulo y descripcion de cada seccion: para la pestaña del navegador y para los archivos que ven Google y WhatsApp (scripts/pages.mjs).
import type { Key } from './i18n';

export const SECTIONS: Record<string, [title: Key, description?: Key]> = {
  pokedex: ['nav.pokedex'], data: ['nav.data'], items: ['nav.items', 'home.items'], abilities: ['nav.abilities', 'home.abilities'], moves: ['nav.moves', 'home.moves'],
  types: ['nav.types', 'home.types'], natures: ['nav.natures', 'home.natures'], translator: ['tr.title', 'home.translator'],
  team: ['team.title', 'team.hint'], favorites: ['nav.favorites'], backup: ['backup.title', 'backup.desc'],
  tools: ['nav.tools'], scan: ['scan.title', 'tools.scan'], calc: ['calc.title', 'home.calc'], speed: ['speed.title', 'tools.speed'], compare: ['cmp.title', 'home.compare'],
  size: ['size.title', 'tools.size'], catch: ['catch.title', 'tools.catch'],
  games: ['nav.games'], pack: ['pack.title', 'games.pack'], album: ['album.title', 'album.desc'], daily: ['daily.title', 'games.daily'], grid: ['grid.title', 'games.grid'],
  quiz: ['quiz.title', 'home.quiz'], cry: ['cry.title', 'games.cry'], 'higher-lower': ['hl.title', 'games.hl'], 'type-quiz': ['tq.title', 'games.tq'], top10: ['top.title', 'games.top'],
};
