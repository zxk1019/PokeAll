// Fechas y azar de los juegos diarios: todo el mundo tiene lo mismo cada dia.

/** Fecha (hora del navegador) como "2026-11-13"; days = -1 para ayer */
export const dayKey = (days = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Numero fijo para cada texto (FNV-1a) */
export const hash = (s: string) => {
  let h = 0x811c9dc5;
  for (const c of 'pokeall:' + s) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  return h >>> 0;
};

/** Numeros "al azar" que siempre salen iguales con la misma semilla (mulberry32) */
export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export type Stats = { played: number; won: number; streak: number; best: number; last: string };
export const NO_STATS: Stats = { played: 0, won: 0, streak: 0, best: 0, last: '' };

/** Estadisticas al acabar la partida de hoy: la racha sigue si ayer tambien se jugo y se gano */
export function finishDay(s: Stats, won: boolean): Stats {
  const today = dayKey();
  if (s.last === today) return s;
  const streak = won ? (s.last === dayKey(-1) ? s.streak + 1 : 1) : 0;
  return { played: s.played + 1, won: s.won + (won ? 1 : 0), streak, best: Math.max(s.best, streak), last: today };
}
/** Racha para enseñar: si ayer no se jugo, se ha perdido */
export const currentStreak = (s: Stats) => (s.last === dayKey() || s.last === dayKey(-1) ? s.streak : 0);
