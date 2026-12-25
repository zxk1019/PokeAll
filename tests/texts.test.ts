import { expect, test } from 'vitest';
import './db';
import { DICTS, LANGS, type Key } from '../src/lib/i18n';

const keys = Object.keys(DICTS.es) as Key[];
const vars = (s: string) => [...new Set(s.match(/\{\w+\}/g))].sort();

test('cada texto existe en los tres idiomas y con las mismas {variables}', () => {
  for (const lang of LANGS) for (const k of keys) {
    expect(DICTS[lang][k], `${lang} ${k}`).toBeTruthy();
    expect(vars(DICTS[lang][k]), `${lang} ${k}`).toEqual(vars(DICTS.es[k]));
  }
});

test('los textos en espanol llevan sus tildes', () => {
  const missing = /(?<!\p{L})(Pokemon|Pokedex|dia|dias|mas|rapido|numero|numeros|camara|escaner|busqueda|cuadricula|estadistica|estadisticas|linea|formula|tambien|ademas|despues|ningun|aqui|asi)(?!\p{L})/iu;
  expect(keys.filter(k => missing.test(DICTS.es[k].replace(/\{\w+\}/g, '')))).toEqual([]);
});
