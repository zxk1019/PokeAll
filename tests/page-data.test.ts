import { expect, test } from 'vitest';
import { readData } from './db';
import { pageData } from '../src/lib/page-data';

const names = ['pokemon', 'species', 'items', 'moves', 'abilities', 'evolutions', 'meta', 'tones'];
const raw = Object.fromEntries(names.map(name => [name, readData(name)])) as Parameters<typeof pageData>[0];

test('el html de cada ficha lleva todo lo que se ve en ella', () => {
  const missing: string[] = [];
  for (const p of raw.pokemon) {
    const d = pageData(raw, p.id), sp = d.species.find(s => s.id === p.sp)!;
    const ids = (list: { id: number }[]) => new Set<number | undefined>(list.map(x => x.id));
    const pokemon = ids(d.pokemon), species = ids(d.species), items = ids(d.items), moves = ids(d.moves), abilities = ids(d.abilities);
    const need = (where: Set<number | undefined>, what: string, list: (number | undefined)[]) => list.forEach(id => { if (id && !where.has(id)) missing.push(`${p.id}: ${what} ${id}`); });
    const edges = d.evolutions[sp.chain] ?? [], conds = edges.flatMap(e => e.c);
    if (edges.length !== (raw.evolutions[sp.chain] ?? []).length || !sp.d.es) missing.push(`${p.id}: evoluciones o descripcion`);
    need(pokemon, 'forma', [...sp.forms, ...conds.flatMap(c => [c.toForm, c.fromForm]), ...edges.flatMap(e => [e.from, e.to]).map(id => raw.species[id - 1].forms[0])]);
    need(species, 'especie', [p.sp > 1 ? p.sp - 1 : 0, p.sp < raw.species.length ? p.sp + 1 : 0, ...edges.flatMap(e => [e.from, e.to]), ...conds.flatMap(c => [c.tradeWith, c.party])]);
    need(items, 'objeto', [...(p.held ?? []), ...conds.flatMap(c => [c.item, c.held])]);
    need(moves, 'movimiento', conds.flatMap(c => [c.move, c.usedMove]));
    need(abilities, 'habilidad', [...p.ab.map(a => a[0]), ...raw.abilities.filter(a => a.tera?.includes(p.id)).map(a => a.id)]);
  }
  expect(missing).toEqual([]);
});
