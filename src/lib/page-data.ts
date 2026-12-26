// Lo justo para dibujar la primera pagina que se abre, sin esperar a los datos de toda la web.
// scripts/pages.mjs lo mete en el html de cada Pokemon, objeto, movimiento y habilidad.
import type { AbilityEffect, Db, L, Learnsets, Raw } from './data';
import { artworkUrl, itemSpriteUrl, moveStar, showcase } from './pokemon';

export type Section = 'pokemon' | 'item' | 'move' | 'ability';
export interface PageData extends Raw {
  /** Los dibujos de la cabecera: el resto de datos se pide cuando ya se ven */
  art: string[];
  /** En un movimiento, el Pokemon que lo ilustra (quien lo aprende llega despues) */
  star?: number;
  /** En una habilidad, su efecto detallado */
  effects?: Record<string, AbilityEffect>;
}
export type AllData = Raw & { learnsets: Learnsets; effects: Record<string, AbilityEffect> };

export function pageData(raw: AllData, section: Section, id: number): PageData {
  type Id = number | undefined;
  const species = new Set<Id>(), pokemon = new Set<Id>(), items = new Set<Id>(), moves = new Set<Id>(), abilities = new Set<Id>();
  // Una especie con su forma normal, o con todas
  const addSpecies = (sid: Id, all = false) => {
    const s = raw.species[(sid ?? 0) - 1];
    if (!s) return;
    species.add(s.id);
    for (const f of all ? s.forms : s.forms.slice(0, 1)) pokemon.add(f);
  };
  const byId = new Map(raw.pokemon.map(p => [p.id, p]));
  const addPokemon = (pid: number) => { pokemon.add(pid); addSpecies(byId.get(pid)?.sp); };
  const db = { species: new Map(raw.species.map(s => [s.id, s])) } as Db;

  const extra: Pick<PageData, 'art' | 'star' | 'effects'> = { art: [] };
  let edges: Raw['evolutions'][string] = [];
  const chain = section === 'pokemon' ? raw.species[byId.get(id)!.sp - 1].chain : 0;
  const { types, eff, generations, eggGroups, regions, locs } = raw.meta;
  const meta: Raw['meta'] = { generated: '', counts: raw.meta.counts, types, eff, generations, eggGroups: {}, regions: {}, locs: {}, natures: [], itemCats: {}, pockets: {}, vgNames: {} };

  if (section === 'pokemon') {
    const p = byId.get(id)!;
    edges = raw.evolutions[chain] ?? [];
    Object.assign(meta, { eggGroups, regions, locs });
    for (const sid of [p.sp, ...edges.flatMap(e => [e.from, e.to])]) addSpecies(sid, true);
    addSpecies(p.sp - 1);
    addSpecies(p.sp + 1);
    for (const [aid] of p.ab) abilities.add(aid);
    for (const a of raw.abilities) if (a.tera?.includes(id)) abilities.add(a.id);
    for (const iid of p.held ?? []) items.add(iid);
    for (const c of edges.flatMap(e => e.c)) {
      addSpecies(c.tradeWith); addSpecies(c.party);
      items.add(c.item).add(c.held);
      moves.add(c.move).add(c.usedMove);
    }
    extra.art = [artworkUrl(id)];
  } else if (section === 'item') {
    const it = raw.items.find(x => x.id === id)!, cat = raw.meta.itemCats[it.cat];
    items.add(id);
    moves.add(it.tm);
    it.evo?.forEach(sid => addSpecies(sid));
    it.held?.forEach(addPokemon);
    meta.itemCats = { [it.cat]: cat };
    meta.pockets = { [cat.pocket]: raw.meta.pockets[cat.pocket] };
    extra.art = [itemSpriteUrl(it.slug)];
  } else if (section === 'move') {
    const m = raw.moves.find(x => x.id === id)!;
    moves.add(id);
    items.add(m.tm);
    const star = moveStar(db, raw.pokemon.filter(p => raw.learnsets[p.id]?.m.some(e => e[0] === id)), m.t);
    if (star) {
      addPokemon(star.id);
      extra.star = star.id;
      extra.art = [artworkUrl(star.id)];
    }
  } else {
    const holders = raw.pokemon.filter(p => p.ab.some(a => a[0] === id) || raw.abilities.find(a => a.id === id)!.tera?.includes(p.id));
    abilities.add(id);
    holders.forEach(p => addPokemon(p.id));
    extra.art = showcase(db, holders, 3).map(p => artworkUrl(p.id));
    extra.effects = raw.effects[id] ? { [id]: raw.effects[id] } : {};
  }

  // Las descripciones que no se ven en esta pagina ocupan mucho
  const short = <T extends { id: number; d: L }>(list: T[], keep: boolean) => (keep ? list : list.map(x => ({ ...x, d: {}, src: undefined })));
  const mine = raw.pokemon.filter(p => pokemon.has(p.id));
  return {
    meta,
    pokemon: mine,
    species: raw.species.filter(s => species.has(s.id)).map(s => (section === 'pokemon' && s.id === byId.get(id)!.sp ? s : { ...s, d: {}, src: undefined })),
    abilities: raw.abilities.filter(a => abilities.has(a.id)),
    moves: short(raw.moves.filter(m => moves.has(m.id)), section === 'move' || section === 'item'),
    items: short(raw.items.filter(i => items.has(i.id)), section === 'item'),
    evolutions: edges.length ? { [chain]: edges } : {},
    search: [],
    tones: Object.fromEntries(mine.filter(p => raw.tones[p.id]).map(p => [p.id, raw.tones[p.id]])),
    ...extra,
  };
}
