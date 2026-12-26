// Tipos de los JSON que genera scripts/build-data.mjs y funciones para cargarlos.
import { useEffect, useState } from 'react';
import type { PageData } from './page-data';
import { subscribe } from './router';
import { buildSearchIndex, type SearchEntry } from './search';

export type Lang = 'zh' | 'en' | 'es';
/** Texto en varios idiomas. Si falta uno, es que no está traducido. */
export type L = Partial<Record<Lang, string>>;
/** Web de la que sale una descripción que PokeAPI no trae (ver scripts/fill-missing.mjs) */
export type Source = 'w52' | 'wdx' | 'pdb' | 'ser' | 'pcn' | 'pos' | 'api' | 'own';
export type Src = Partial<Record<Lang, Source>>;

export interface Pokemon {
  id: number; sp: number; slug: string; n: L; f?: L; def: 0 | 1; gen: number;
  t: number[]; s: number[]; ev: number[]; ab: [number, number][]; h: number; w: number;
  mega?: 1; gmax?: 1; battle?: 1; held?: number[];
  /** [tono, viveza] de su ilustracion, de tones.json (scripts/art.mjs) */
  tone: [number, number];
}
export interface Species {
  id: number; slug: string; n: L; g: L; gen: number; chain: number; forms: number[];
  gr: number; cr: number; hatch: number | null; egg: number[]; d: L; src?: Src;
  from?: number; leg?: 1; myth?: 1; baby?: 1;
}
export interface EvoCond {
  t: number; lvl?: number; item?: number; held?: number; gender?: number; loc?: number; time?: string;
  move?: number; moveType?: number; happy?: number; beauty?: number; aff?: number; phys?: number;
  party?: number; partyType?: number; tradeWith?: number; rain?: 1; upside?: 1; multi?: 1; rock?: 1;
  region?: number; usedMove?: number; count?: number; steps?: number; dmg?: number; nature?: 1;
  chance?: number; fromForm?: number; toForm?: number;
}
export interface EvoEdge { from: number; to: number; c: EvoCond[] }
export interface Ability { id: number; slug: string; n: L; d: L; src?: Src; gen: number; ex?: 'sp' | 'line'; /** Quien la tiene solo mientras esta teracristalizado */ tera?: number[] }
export interface Move {
  id: number; slug: string; n: L; d: L; src?: Src; t: number; c: number; p: number | null; a: number | null;
  pp: number | null; pr: number; gen: number; ec?: number; tm?: number;
}
export interface Item {
  id: number; slug: string; n: L; d: L; src?: Src; cat: number; cost: number; fling?: number;
  evo?: number[]; held?: number[]; tm?: number;
}
export interface TypeInfo { id: number; slug: string; n: L }
export interface Nature { id: number; slug: string; n: L; up: number; down: number; likes: number; hates: number }
export interface Meta {
  generated: string;
  types: TypeInfo[];
  /** eff[atacante-1][defensor-1] = 0 | 0.5 | 1 | 2 */
  eff: number[][];
  generations: { id: number; slug: string; n: L; region?: L }[];
  natures: Nature[];
  eggGroups: Record<string, L>;
  regions: Record<string, L>;
  locs: Record<string, L>;
  itemCats: Record<string, { slug: string; pocket: number; n: L }>;
  pockets: Record<string, L>;
  vgNames: Record<string, L>;
}
/** [id del movimiento, método (1 nivel, 2 huevo, 3 tutor, 4 MT), nivel] */
export type LearnEntry = [number, number, number];
export type Learnsets = Record<string, { v: number; m: LearnEntry[] }>;
export type SearchRow = [string, number, string, string, string, string, string, string | number];

export interface Holder { p: Pokemon; hidden?: boolean; tera?: boolean }
export interface Db {
  meta: Meta;
  species: Map<number, Species>;
  speciesList: Species[];
  pokemon: Map<number, Pokemon>;
  pokemonList: Pokemon[];
  abilities: Map<number, Ability>;
  abilityList: Ability[];
  moves: Map<number, Move>;
  moveList: Move[];
  items: Map<number, Item>;
  itemList: Item[];
  evolutions: Record<string, EvoEdge[]>;
  /** id de habilidad -> Pokemon que la tienen (oculta, o solo al teracristalizar) */
  abilityHolders: Map<number, Holder[]>;
  search: SearchEntry[];
  /** Quien ilustra el movimiento de la primera pagina, mientras no se sabe quien lo aprende */
  star?: Pokemon;
}

const BASE = import.meta.env.BASE_URL;
const files = new Map<string, Promise<unknown>>();

export function loadJson<T>(name: string): Promise<T> {
  if (!files.has(name)) {
    const p = fetch(`${BASE}data/${name}.json`).then(r => {
      if (!r.ok) throw new Error(`No se pudo cargar ${name}.json (${r.status})`);
      return r.json();
    });
    p.catch(() => files.delete(name)); // si falla, que se pueda reintentar
    files.set(name, p);
  }
  return files.get(name) as Promise<T>;
}

/** Lo que hay en los JSON, tal cual */
export interface Raw {
  meta: Meta; species: Species[]; pokemon: Pokemon[]; abilities: Ability[]; moves: Move[]; items: Item[];
  evolutions: Record<string, EvoEdge[]>; search: SearchRow[]; tones: Record<string, [number, number]>;
}

const byId = <T extends { id: number }>(list: T[]) => new Map(list.map(x => [x.id, x]));

function makeDb(raw: Raw): Db {
  const { meta, species: speciesList, pokemon: pokemonList, abilities: abilityList, moves: moveList, items: itemList, evolutions, tones } = raw;
  const species = byId(speciesList);
  for (const p of pokemonList) p.tone = tones[p.id] ?? tones[species.get(p.sp)!.forms[0]] ?? [250, 0.012];
  const abilityHolders = new Map<number, Holder[]>();
  for (const p of pokemonList) for (const [aid, hidden] of p.ab) {
    if (!abilityHolders.has(aid)) abilityHolders.set(aid, []);
    abilityHolders.get(aid)!.push({ p, hidden: hidden === 1 });
  }
  for (const a of abilityList) if (a.tera) abilityHolders.set(a.id, pokemonList.filter(p => a.tera!.includes(p.id)).map(p => ({ p, tera: true })));
  return {
    meta, speciesList, pokemonList, abilityList, moveList, itemList, evolutions, abilityHolders, species,
    pokemon: byId(pokemonList), abilities: byId(abilityList), moves: byId(moveList), items: byId(itemList),
    search: buildSearchIndex(raw.search),
  };
}

const pagePath = () => window.location.pathname.match(/\/(pokemon|item|move|ability)\/\d+$/)?.[0];
// Al entrar directamente en un Pokemon, objeto, movimiento o habilidad, sus datos ya vienen en el html (en desarrollo no)
const inPage = globalThis.document?.getElementById('page-data')?.textContent;
const pageJson: PageData | null = inPage ? JSON.parse(inPage) : null;
const first = pageJson && { path: pagePath(), db: makeDb(pageJson), art: pageJson.art, effects: pageJson.effects };
if (first) first.db.star = first.db.pokemon.get(pageJson.star ?? 0);
const onFirst = () => (first?.path === pagePath() ? first : null);

/** Espera a que se vean los dibujos de la cabecera (o a que se cambie de pagina), para que el resto de datos no los retrase */
const firstShown = (art: string[]) => Promise.race([
  Promise.all(art.map(src => new Promise(done => { const img = new Image(); img.crossOrigin = 'anonymous'; img.onload = img.onerror = done; img.src = src; }))),
  new Promise<void>(done => { subscribe(done); }),
  new Promise(done => { setTimeout(done, 3000); }),
]);

let dbPromise: Promise<Db> | null = null;
export function loadDb(): Promise<Db> {
  dbPromise ??= (async () => {
    if (first) await firstShown(first.art);
    const [meta, species, pokemon, abilities, moves, items, evolutions, search, tones] = await Promise.all([
      loadJson<Meta>('meta'), loadJson<Species[]>('species'), loadJson<Pokemon[]>('pokemon'),
      loadJson<Ability[]>('abilities'), loadJson<Move[]>('moves'), loadJson<Item[]>('items'),
      loadJson<Record<string, EvoEdge[]>>('evolutions'), loadJson<SearchRow[]>('search'),
      loadJson<Record<string, [number, number]>>('tones'),
    ]);
    return makeDb({ meta, species, pokemon, abilities, moves, items, evolutions, search, tones });
  })();
  dbPromise.catch(() => { dbPromise = null; });
  return dbPromise;
}

/** Devuelve el resultado de una promesa (o null mientras carga). */
export function usePromise<T>(factory: () => Promise<T>): { data: T | null; error: string | null } {
  const [state, setState] = useState<{ data: T | null; error: string | null }>({ data: null, error: null });
  useEffect(() => {
    let alive = true;
    factory().then(
      data => alive && setState({ data, error: null }),
      err => alive && setState({ data: null, error: String(err?.message ?? err) }),
    );
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return state;
}

/** Todos los datos. En la primera pagina, mientras llegan, los que trae su html */
export function useDb() {
  const all = usePromise(loadDb);
  const page = onFirst();
  return !all.data && page ? { ...all, data: page.db } : all;
}
export const useLearnsets = () => usePromise(() => loadDb().then(() => loadJson<Learnsets>('learnsets')));
/** Efecto detallado de cada habilidad (lo escriben las wikis): id -> textos por idioma, una línea por párrafo */
export type AbilityEffect = L & { src: Src };
export const useAbilityEffects = () => usePromise(async () => onFirst()?.effects ?? loadJson<Record<string, AbilityEffect>>('ability-effects'));
