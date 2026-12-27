import { expect, test } from 'vitest';
import { db, readData } from './db';
import { pageData, type AllData, type Section } from '../src/lib/page-data';
import { moveStar } from '../src/lib/pokemon';

const names = ['pokemon', 'species', 'items', 'moves', 'abilities', 'evolutions', 'meta', 'tones', 'learnsets'];
const raw = { ...Object.fromEntries(names.map(name => [name, readData(name)])), effects: readData('ability-effects') } as AllData;

const missing: string[] = [];
/** Los datos de una pagina y una funcion que apunta lo que le falte */
function open(section: Section, id: number) {
  const d = pageData(raw, section, id);
  const need = (what: 'pokemon' | 'species' | 'items' | 'moves' | 'abilities', list: (number | undefined)[]) => {
    const have = new Set(d[what].map(x => x.id));
    for (const x of list) if (x && !have.has(x)) missing.push(`${section} ${id}: ${what} ${x}`);
  };
  // De cada Pokemon hacen falta su especie y su forma normal, que es su imagen de reserva
  need('species', d.pokemon.map(p => p.sp));
  need('pokemon', d.pokemon.map(p => raw.species[p.sp - 1].forms[0]));
  return { d, need };
}
const firstForm = (sid: number) => raw.species[sid - 1].forms[0];

test('el html de cada Pokemon lleva todo lo que se ve en su ficha', () => {
  for (const p of raw.pokemon) {
    const { d, need } = open('pokemon', p.id), sp = d.species.find(s => s.id === p.sp)!;
    const edges = d.evolutions[sp.chain] ?? [], conds = edges.flatMap(e => e.c);
    if (edges.length !== (raw.evolutions[sp.chain] ?? []).length || !sp.d.es) missing.push(`${p.id}: evoluciones o descripcion`);
    need('pokemon', [...sp.forms, ...conds.flatMap(c => [c.toForm, c.fromForm]), ...edges.flatMap(e => [e.from, e.to]).map(firstForm)]);
    need('species', [p.sp > 1 ? p.sp - 1 : 0, p.sp < raw.species.length ? p.sp + 1 : 0, ...edges.flatMap(e => [e.from, e.to]), ...conds.flatMap(c => [c.tradeWith, c.party])]);
    need('items', [...(p.held ?? []), ...conds.flatMap(c => [c.item, c.held])]);
    need('moves', conds.flatMap(c => [c.move, c.usedMove]));
    need('abilities', [...p.ab.map(a => a[0]), ...raw.abilities.filter(a => a.tera?.includes(p.id)).map(a => a.id)]);
  }
  expect(missing).toEqual([]);
});

test('el html de cada objeto, movimiento y habilidad tambien', () => {
  for (const it of raw.items) {
    const { d, need } = open('item', it.id);
    need('items', [it.id]);
    need('moves', [it.tm]);
    need('pokemon', [...(it.held ?? []).filter(pid => db.pokemon.has(pid)), ...(it.evo ?? []).map(firstForm)]);
    if (!d.items[0].d.es && !d.moves[0]?.d.es) missing.push(`item ${it.id}: descripcion`);
    if (!d.meta.pockets[d.meta.itemCats[it.cat].pocket]) missing.push(`item ${it.id}: bolsillo`);
  }
  for (const m of raw.moves) {
    const { d, need } = open('move', m.id);
    need('moves', [m.id]);
    need('items', [m.tm]);
    need('pokemon', [d.star]);
    const star = moveStar(db, db.pokemonList.filter(p => raw.learnsets[p.id]?.m.some(e => e[0] === m.id)), m.t);
    if (star?.id !== d.star) missing.push(`move ${m.id}: lo ilustra otro`);
  }
  for (const a of raw.abilities) {
    const { d, need } = open('ability', a.id);
    need('abilities', [a.id]);
    need('pokemon', db.abilityHolders.get(a.id)!.map(h => h.p.id));
    if (d.effects?.[a.id] !== raw.effects[a.id]) missing.push(`ability ${a.id}: efecto`);
  }
  expect(missing).toEqual([]);
}, 30_000); // son miles de paginas: con el ordenador ocupado pasa de los 5 s de siempre
