// Puente con @smogon/calc, la calculadora de daño de Pokémon Showdown (MIT).
// Se descarga solo al abrir la calculadora o la configuración del equipo, para no hacer más pesada el resto de la web.
// Showdown usa sus propios nombres en inglés ("Raichu-Alola", "Life Orb"); aquí se pasa de los ids de la web a esos nombres.
import type * as CalcLib from '@smogon/calc';
import type { Db, Learnsets, Move, Pokemon } from './data';
import { usePromise } from './data';
import type { PokeSet } from './storage';

export type Calc = typeof CalcLib;
let lib: Promise<Calc> | null = null;
export const loadCalc = () => (lib ??= import('@smogon/calc'));
export const useCalc = () => usePromise(loadCalc);

/** Teratipo Astral: no está entre los 18 tipos de la web, va con este id aparte */
export const STELLAR = 19;
export const STELLAR_NAME = { zh: '星晶', en: 'Stellar', es: 'Astral' } as const;
/** Estadísticas en el orden de la web (Pokemon.s) y como las llama Showdown */
export const STAT_KEYS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'] as const;
export const STAT_SHORT = ['HP', 'Atk', 'Def', 'SpA', 'SpD', 'Spe'] as const;

const gen9 = (c: Calc) => c.Generations.get(9);

// Formas que en Showdown se llaman de otra manera
const SPECIES_ALIAS: Record<string, string> = {
  'necrozma-dusk': 'Necrozma-Dusk-Mane', 'necrozma-dawn': 'Necrozma-Dawn-Wings',
  'meowstic-female': 'Meowstic-F', 'indeedee-female': 'Indeedee-F', 'basculegion-female': 'Basculegion-F',
  'oinkologne-female': 'Oinkologne-F', 'darmanitan-galar-standard': 'Darmanitan-Galar',
};

/** Nombre de Showdown de un Pokémon de la web, o null si la calculadora no lo tiene (formas tótem, Pikachu compañero...) */
export function speciesName(c: Calc, db: Db, p: Pokemon): string | null {
  const g = gen9(c);
  const find = (s: string) => g.species.get(c.toID(s))?.name ?? null;
  const direct = find(SPECIES_ALIAS[p.slug] ?? (/^minior-.+-meteor$/.test(p.slug) ? 'minior-meteor' : p.slug))
    ?? (p.def ? find(db.species.get(p.sp)?.slug ?? '') : null);
  // Megas nuevas, Pikachu/Eevee compañero y tótems (solo los usa la IA; el slug no dice si son de Alola) no se adivinan
  if (direct || /-(mega|starter|totem)/.test(p.slug)) return direct;
  // Formas con los mismos datos de combate que otra que Showdown sí tiene: se quita el final del nombre hasta encontrarla
  // ("ogerpon-wellspring-mask" -> Ogerpon-Wellspring, "koraidon-limited-build" -> Koraidon, "gengar-gmax" -> Gengar)
  const parts = p.slug.split('-');
  for (let i = parts.length; i > 0; i--) {
    const name = find(parts.slice(0, i).join('-'));
    if (name) return name;
  }
  return null;
}
// Los movimientos Z salen dos veces, con "--physical" y "--special" en el slug
export const moveName = (c: Calc, m: Move) => gen9(c).moves.get(c.toID(m.slug.replace(/--.*/, '')))?.name ?? gen9(c).moves.get(c.toID(m.n.en ?? ''))?.name ?? null;
export function itemName(c: Calc, db: Db, id?: number) {
  const it = id ? db.items.get(id) : undefined;
  return it ? gen9(c).items.get(c.toID(it.n.en ?? it.slug))?.name ?? gen9(c).items.get(c.toID(it.slug))?.name ?? null : null;
}
export function abilityName(c: Calc, db: Db, id?: number) {
  const a = id ? db.abilities.get(id) : undefined;
  return a ? gen9(c).abilities.get(c.toID(a.slug))?.name ?? gen9(c).abilities.get(c.toID(a.n.en ?? ''))?.name ?? null : null;
}
export const typeName = (db: Db, id?: number) => (id === STELLAR ? STELLAR_NAME.en : id ? db.meta.types.find(t => t.id === id)?.n.en : undefined);
export const natureName = (db: Db, id?: number) => (id ? db.meta.natures.find(x => x.id === id)?.n.en : undefined) ?? 'Serious';

// Categorias con objetos que hacen algo en combate. La calculadora tambien conoce Poke Balls, fosiles, DT...
const BATTLE_CATS = new Set([
  'held-items', 'choice', 'type-enhancement', 'bad-held-items', 'species-specific', 'effort-training', 'plates', 'jewels', 'gameplay', 'plot-advancement',
  'healing', 'medicine', 'picky-healing', 'in-a-pinch', 'type-protection', 'other',
]);

/** Objetos utiles en combate que la calculadora conoce, mas las megapiedras (y los discos de Silvally) solo de ese Pokemon */
export function holdableItems(c: Calc, db: Db, p: Pokemon) {
  const known = new Set([...gen9(c).items].map(i => i.id));
  const normal = db.pokemon.get(db.species.get(p.sp)?.forms[0] ?? p.id);
  const base = normal ? speciesName(c, db, normal) : null;
  const stones = new Set(Object.entries(c.MEGA_STONES)
    .filter(([, megas]) => Object.keys(megas).some(name => name === base || name.startsWith(base + '-')))
    .map(([stone]) => c.toID(stone)));
  return db.itemList.filter(i => {
    const id = [c.toID(i.n.en ?? i.slug), c.toID(i.slug)].find(x => known.has(x));
    if (!id) return false;
    const cat = db.meta.itemCats[i.cat]?.slug;
    return BATTLE_CATS.has(cat) || stones.has(id) || (cat === 'memories' && base === 'Silvally');
  });
}

/** Movimientos que aprende un Pokémon (si la forma no tiene lista propia, la de la forma normal) */
export function learnable(db: Db, learnsets: Learnsets | null, p: Pokemon): Move[] {
  const ls = learnsets?.[p.id] ?? learnsets?.[db.species.get(p.sp)?.forms[0] ?? 0];
  if (!ls) return db.moveList;
  const ids = new Set(ls.m.map(m => m[0]));
  return db.moveList.filter(m => ids.has(m.id));
}

/** Valores por defecto de un set: primera habilidad, teratipo = su primer tipo, nivel 50 (el de los combates oficiales) */
export const withDefaults = (p: Pokemon, s: PokeSet = {}): Required<Omit<PokeSet, 'item' | 'nature'>> & PokeSet => ({
  level: 50, ability: p.ab[0]?.[0], tera: p.t[0], moves: [], evs: [0, 0, 0, 0, 0, 0], ...s,
} as Required<Omit<PokeSet, 'item' | 'nature'>> & PokeSet);

/** Equipo en el formato de texto de Showdown (se pega en "Import from text") */
export function toShowdown(c: Calc, db: Db, members: Pokemon[], sets: PokeSet[]): string {
  return members.map((p, i) => {
    const s = withDefaults(p, sets[i]);
    const item = itemName(c, db, s.item);
    const lines = [(speciesName(c, db, p) ?? p.n.en ?? p.slug) + (item ? ` @ ${item}` : '')];
    const ab = abilityName(c, db, s.ability);
    if (ab) lines.push(`Ability: ${ab}`);
    lines.push(`Level: ${s.level}`);
    const tera = typeName(db, s.tera);
    if (tera) lines.push(`Tera Type: ${tera}`);
    const evs = s.evs.map((v, i) => (v ? `${v} ${STAT_SHORT[i]}` : '')).filter(Boolean);
    if (evs.length) lines.push(`EVs: ${evs.join(' / ')}`);
    if (s.nature) lines.push(`${natureName(db, s.nature)} Nature`);
    for (const id of s.moves) {
      const m = id ? db.moves.get(id) : undefined;
      if (m) lines.push(`- ${moveName(c, m) ?? m.n.en}`);
    }
    return lines.join('\n');
  }).join('\n\n');
}

export interface BattleState { tera?: boolean; status?: string; boosts?: number[] }
const table = (keys: readonly string[], vals: number[]) => Object.fromEntries(keys.map((k, i) => [k, vals[i] ?? 0]));

/** El Pokémon con su set en el formato de la calculadora (null si no lo tiene) */
export function toCalcPokemon(c: Calc, db: Db, p: Pokemon, s: PokeSet | undefined, b: BattleState = {}) {
  const name = speciesName(c, db, p);
  if (!name) return null;
  const set = withDefaults(p, s);
  try {
    return new c.Pokemon(gen9(c), name, {
      level: set.level,
      ability: abilityName(c, db, set.ability) ?? undefined,
      item: itemName(c, db, set.item) ?? undefined,
      nature: natureName(db, set.nature),
      evs: table(STAT_KEYS, set.evs),
      boosts: table(STAT_KEYS.slice(1), b.boosts ?? []),
      status: (b.status ?? '') as never,
      teraType: (b.tera ? typeName(db, set.tera) : undefined) as never,
    });
  } catch { return null; }
}
