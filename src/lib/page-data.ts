import type { Raw } from './data';

/** Lo justo para dibujar la ficha de un Pokemon. scripts/pages.mjs lo mete en el html de esa ficha */
export function pageData(raw: Raw, id: number): Raw {
  const p = raw.pokemon.find(x => x.id === id)!;
  const chain = raw.species[p.sp - 1].chain;
  const edges = raw.evolutions[chain] ?? [];
  const conds = edges.flatMap(e => e.c);
  const family = new Set([p.sp, ...edges.flatMap(e => [e.from, e.to])]);
  const others = new Set([p.sp - 1, p.sp + 1, ...conds.flatMap(c => [c.tradeWith, c.party])]);
  const abilities = new Set(p.ab.map(a => a[0]));
  const items = new Set([...(p.held ?? []), ...conds.flatMap(c => [c.item, c.held])]);
  const moves = new Set(conds.flatMap(c => [c.move, c.usedMove]));
  const pokemon = raw.pokemon.filter(x => family.has(x.sp) || (x.def && others.has(x.sp)));
  const { types, eff, generations, eggGroups, regions, locs } = raw.meta;
  return {
    meta: { generated: '', types, eff, generations, eggGroups, regions, locs, natures: [], itemCats: {}, pockets: {}, vgNames: {} },
    species: raw.species.filter(s => family.has(s.id) || others.has(s.id)).map(s => (s.id === p.sp ? s : { ...s, d: {}, src: undefined })),
    pokemon,
    abilities: raw.abilities.filter(a => abilities.has(a.id) || a.tera?.includes(id)),
    moves: raw.moves.filter(m => moves.has(m.id)).map(m => ({ ...m, d: {}, src: undefined })),
    items: raw.items.filter(i => items.has(i.id)).map(i => ({ ...i, d: {}, src: undefined })),
    evolutions: edges.length ? { [chain]: edges } : {},
    search: [],
    tones: Object.fromEntries(pokemon.filter(x => raw.tones[x.id]).map(x => [x.id, raw.tones[x.id]])),
  };
}
