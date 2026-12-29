import { beforeEach, expect, test, vi } from 'vitest';
import { db } from './db';
import { isRare, packOf } from '../src/lib/pack';
import { makeBackup, readBackup, restoreBackup, store } from '../src/lib/storage';
import { DESCRIPTIONS } from '../src/lib/descriptions';
import { SECTIONS } from '../src/lib/routes';
import { DICTS, LANGS } from '../src/lib/i18n';

// localStorage de mentira: guarda cada clave como propiedad, como el de verdad
beforeEach(() => {
  const box: Record<string, unknown> = {};
  const fn = (name: string, value: unknown) => Object.defineProperty(box, name, { value });
  fn('getItem', (k: string) => box[k] ?? null);
  fn('setItem', (k: string, v: string) => { box[k] = v; });
  fn('removeItem', (k: string) => { delete box[k]; });
  vi.stubGlobal('localStorage', box);
});

test('una copia recupera lo guardado y quita lo que habia despues', () => {
  store('favorites', [6, 25]);
  store('teams', [{ name: 'Liga', ids: [6], sets: [{ level: 50 }] }]);
  store('lang', 'es');
  const text = JSON.stringify(makeBackup());
  store('favorites', [1]);
  store('album', [150]);
  store('lang', 'zh');
  restoreBackup(readBackup(text)!);
  expect(makeBackup().data).toEqual({ favorites: [6, 25], teams: [{ name: 'Liga', ids: [6], sets: [{ level: 50 }] }] });
  expect(localStorage.getItem('tridex:lang')).toBe('"zh"');
});

test('un archivo que no es una copia no se acepta', () => {
  for (const bad of ['', 'hola', '{}', 'null', '{"app":"PokeAll"}', '{"app":"PokeAll","data":{"favorites":5}}']) expect(readBackup(bad), bad).toBeNull();
});

test('el sobre de un dia siempre tiene las mismas 5 cartas distintas, y una con brillo', () => {
  const list = db.pokemonList.filter(p => p.def), pack = packOf('2026-12-25', list);
  expect(new Set(pack.map(p => p.id)).size).toBe(5);
  expect(packOf('2026-12-25', list)).toEqual(pack);
  expect(pack.some(isRare)).toBe(true);
});

test('Ogerpon tiene Evocarrecuerdos solo al teracristalizar', () => {
  expect(db.abilityHolders.get(303)!.map(h => [h.p.sp, h.tera])).toEqual(Array(4).fill([1017, true]));
  expect(db.pokemon.get(1017)!.ab.map(a => a[0])).not.toContain(303);
  expect(db.abilityList.filter(a => !db.abilityHolders.get(a.id)?.length)).toEqual([]);
});

test('cada seccion tiene titulo y su propia descripcion', () => {
  expect(Object.keys(DESCRIPTIONS)).toEqual(Object.keys(SECTIONS));
  for (const lang of LANGS) {
    for (const k of Object.values(SECTIONS)) expect(DICTS[lang][k], `${lang} ${k}`).toBeTruthy();
    expect(new Set(Object.values(DESCRIPTIONS).map(d => d[lang])).size).toBe(Object.keys(SECTIONS).length);
  }
});
