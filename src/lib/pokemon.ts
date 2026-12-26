// Funciones de ayuda: imágenes, tabla de tipos y formatos.
import type { CSSProperties } from 'react';
import type { Db, Meta, Pokemon } from './data';

const SPR = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites';

export const spriteUrl = (id: number, shiny = false) => `${SPR}/pokemon/${shiny ? 'shiny/' : ''}${id}.png`;
/** Formas cuya ilustracion oficial no tiene PokeAPI y si WikiDex (scripts/art.mjs) */
const OWN_ART = [10264, 10268];
export const artworkUrl = (id: number, shiny = false) => (OWN_ART.includes(id) && !shiny
  ? `${import.meta.env.BASE_URL}art/${id}.webp` : `${SPR}/pokemon/other/official-artwork/${shiny ? 'shiny/' : ''}${id}.png`);
/** Miniatura propia de la ilustracion oficial (scripts/art.mjs) */
export const thumbUrl = (id: number) => `${import.meta.env.BASE_URL}thumbs/${id}.webp`;
export const itemSpriteUrl = (slug: string) => `${SPR}/items/${slug}.png`;
export const cryUrl = (id: number) => `https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/${id}.ogg`;

export const TYPE_SLUGS = [
  'normal', 'fighting', 'flying', 'poison', 'ground', 'rock', 'bug', 'ghost', 'steel',
  'fire', 'water', 'grass', 'electric', 'psychic', 'ice', 'dragon', 'dark', 'fairy',
];
export const typeSlug = (id: number) => TYPE_SLUGS[id - 1] ?? 'normal';

/** Multiplicador de daño de un tipo atacante contra uno o dos tipos defensores. */
export function effectiveness(meta: Meta, attack: number, defend: number[]): number {
  return defend.reduce((acc, d) => acc * meta.eff[attack - 1][d - 1], 1);
}

/** Para cada tipo atacante (1-18), cuánto daño recibe un Pokémon con estos tipos. */
export function defensiveChart(meta: Meta, defend: number[]): { type: number; mult: number }[] {
  return meta.types.map(t => ({ type: t.id, mult: effectiveness(meta, t.id, defend) }));
}

/** Color propio de cada Pokemon: --h (tono) y --c (viveza) para usarlos en CSS */
export const toneStyle = (p: Pokemon | undefined) => (p ? { '--h': p.tone[0], '--c': p.tone[1] } as CSSProperties : undefined);
/** La persona prefiere pocas animaciones */
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const dexNumber = (n: number) => '#' + String(n).padStart(4, '0');
export const formatHeight = (dm: number) => (dm / 10).toFixed(1) + ' m';
export const formatWeight = (hg: number) => (hg / 10).toFixed(1) + ' kg';
export const total = (p: Pokemon) => p.s.reduce((a, b) => a + b, 0);

/** Los Pokemon que mejor ilustran una lista: los mas fuertes, sin legendarios si se puede y uno por especie */
export function showcase(db: Db, list: Pokemon[], max: number): Pokemon[] {
  const seen = new Set<number>();
  const rank = (p: Pokemon) => total(p) - (db.species.get(p.sp)?.leg || db.species.get(p.sp)?.myth ? 2000 : 0) - (p.def ? 0 : 1000);
  return [...list].sort((a, b) => rank(b) - rank(a)).filter(p => !seen.has(p.sp) && seen.add(p.sp)).slice(0, max);
}

/** Quien ilustra un movimiento: uno de los que lo aprenden, mejor si es de su mismo tipo */
export function moveStar(db: Db, learners: Pokemon[], type: number): Pokemon | undefined {
  const same = learners.filter(p => p.t.includes(type));
  return showcase(db, (same.length ? same : learners).sort((a, b) => a.id - b.id), 1)[0];
}

/** El Pokémon "normal" de una especie (su primera forma). */
export const defaultPokemon = (db: Db, speciesId: number) => db.pokemon.get(db.species.get(speciesId)?.forms[0] ?? speciesId);

export function multLabel(m: number): string {
  if (m === 0.25) return '¼';
  if (m === 0.5) return '½';
  return String(m);
}

/** Color de la barra de una estadística según lo alta que sea. */
export function statColor(v: number): string {
  if (v < 50) return 'var(--stat-1)';
  if (v < 80) return 'var(--stat-2)';
  if (v < 100) return 'var(--stat-3)';
  if (v < 120) return 'var(--stat-4)';
  if (v < 150) return 'var(--stat-5)';
  return 'var(--stat-6)';
}

export function randomInt(max: number) {
  return Math.floor(Math.random() * max);
}
