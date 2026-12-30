// Lo que podria romperse al regenerar los datos (npm run data).
import { existsSync } from 'node:fs';
import { expect, test } from 'vitest';
import { db, readData } from './db';

test('todos los Pokemon tienen nombre en los tres idiomas', () => {
  expect(db.speciesList.length).toBeGreaterThanOrEqual(1025);
  expect([...db.speciesList, ...db.pokemonList].filter(x => !x.n.zh || !x.n.en || !x.n.es).map(x => x.slug)).toEqual([]);
});

test('cada Pokemon apunta a una especie, tipos y habilidades que existen', () => {
  const types = new Set(db.meta.types.map(t => t.id));
  const bad = db.pokemonList.filter(p => !db.species.has(p.sp) || !p.t.length || p.t.some(t => !types.has(t)) || p.ab.some(([id]) => !db.abilities.has(id)) || p.s.length !== 6);
  expect(bad.map(p => p.slug)).toEqual([]);
});

test('las evoluciones van entre especies que existen', () => {
  const edges = Object.values(db.evolutions).flat();
  expect(edges.length).toBeGreaterThan(400);
  expect(edges.filter(e => !db.species.has(e.from) || !db.species.has(e.to))).toEqual([]);
});

test('los movimientos que se aprenden existen', () => {
  const learnsets = readData('learnsets') as Record<string, { m: number[][] }>;
  const bad = Object.entries(learnsets).filter(([id, l]) => !db.pokemon.has(+id) || l.m.some(([move]) => !db.moves.has(move)));
  expect(bad.map(([id]) => id)).toEqual([]);
});

test('todos los Pokemon tienen miniatura y color', () => {
  const tones = readData('tones');
  // Una forma sin ilustracion propia usa la de su especie
  const has = (id: number) => existsSync(`public/thumbs/${id}.webp`) && !!tones[id];
  expect(db.pokemonList.filter(p => !has(p.id) && !has(db.species.get(p.sp)!.forms[0])).map(p => p.slug)).toEqual([]);
});

test('ningun nombre se repite en dos fichas del mismo tipo', () => {
  const repeated = [db.pokemonList, db.itemList, db.moveList, db.abilityList].flatMap(list => (['zh', 'en', 'es'] as const).flatMap(lang => {
    const names = list.map(x => x.n[lang]);
    return names.filter((name, i) => names.indexOf(name) !== i);
  }));
  expect(repeated).toEqual([]);
});
