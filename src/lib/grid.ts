// Cuadricula diaria: 3 condiciones en filas y 3 en columnas; en cada casilla va un Pokemon que cumple las dos.
import type { Db, L, Pokemon } from './data';
import type { Key } from './i18n';
import { total } from './pokemon';
import { hash, seeded } from './daily';

export interface Cat { id: string; type?: number; name?: L; key?: Key; test: (p: Pokemon) => boolean }
/** Soluciones que tiene que tener cada casilla como minimo, para que siempre sea posible */
const MIN_SOLUTIONS = 6;

/** Los que valen como respuesta: ni megas, ni Gigamax, ni formas que solo salen en combate */
export const gridPool = (db: Db) => db.pokemonList.filter(p => !p.mega && !p.gmax && !p.battle && !/totem|starter/.test(p.slug));

function categories(db: Db) {
  const sp = (p: Pokemon) => db.species.get(p.sp)!;
  const evolves = new Set(db.speciesList.map(s => s.from));
  return {
    types: db.meta.types.map((ty): Cat => ({ id: 't' + ty.id, type: ty.id, test: p => p.t.includes(ty.id) })),
    gens: db.meta.generations.map((g): Cat => ({ id: 'g' + g.id, name: g.n, test: p => p.gen === g.id })),
    others: ([
      ['grid.mono', p => p.t.length === 1],
      ['grid.dual', p => p.t.length === 2],
      ['grid.legendary', p => !!(sp(p).leg || sp(p).myth)],
      ['grid.noEvo', p => !sp(p).from && !evolves.has(p.sp)],
      ['grid.fast', p => p.s[5] >= 100],
      ['grid.strong', p => p.s[1] >= 120 || p.s[3] >= 120],
      ['grid.bulky', p => p.s[0] >= 100],
      ['grid.heavy', p => p.w >= 1000],
      ['grid.small', p => p.h > 0 && p.h <= 5],
      ['grid.total', p => total(p) >= 580],
    ] as [Key, Cat['test']][]).map(([key, test]): Cat => ({ id: key, key, test })),
  };
}

/** La cuadricula de un dia: 3 tipos, 1 o 2 generaciones y el resto de otras cosas, mezclados */
export function makeGrid(db: Db, date: string): { rows: Cat[]; cols: Cat[] } {
  const rnd = seeded(hash('grid:' + date));
  const shuffle = <T,>(list: T[]) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const pool = gridPool(db);
  const c = categories(db);
  for (;;) {
    const gens = 1 + Math.floor(rnd() * 2);
    const six = shuffle([...shuffle(c.types).slice(0, 3), ...shuffle(c.gens).slice(0, gens), ...shuffle(c.others).slice(0, 3 - gens)]);
    const rows = six.slice(0, 3), cols = six.slice(3);
    const ok = rows.every(r => cols.every(k => new Set(pool.filter(p => r.test(p) && k.test(p)).map(p => p.sp)).size >= MIN_SOLUTIONS));
    if (ok) return { rows, cols };
  }
}
