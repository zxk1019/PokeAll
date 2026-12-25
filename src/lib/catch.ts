// Probabilidad de captura con la formula de Escarlata y Purpura.
// Formula y multiplicadores: 52poke (https://wiki.52poke.com/wiki/捕获率).
import type { Pokemon, Species } from './data';

export interface CatchState {
  /** PS que le quedan, en % */
  hp: number; status: '' | 'slp' | 'frz' | 'par' | 'psn' | 'brn'; level: number; myLevel: number; turn: number;
  night: boolean; water: boolean; caught: boolean; love: boolean; ambush: boolean;
}
export const CATCH_DEFAULT: CatchState = { hp: 100, status: '', level: 30, myLevel: 50, turn: 1, night: false, water: false, caught: false, love: false, ambush: false };

const ULTRA_BEASTS = /^(nihilego|buzzwole|pheromosa|xurkitree|celesteela|kartana|guzzlord|poipole|naganadel|stakataka|blacephalon)$/;
const MOON_STONE = /^(nidorina|nidorino|clefairy|jigglypuff|skitty|munna)$/;
const WATER = 11, BUG = 7;

type Ctx = CatchState & { p: Pokemon; sp: Species };
/** Multiplicador de cada Ball. Las que solo valen 1 siempre van juntas con la Poke Ball. */
export const BALLS: Record<string, (c: Ctx) => number> = {
  'poke-ball': () => 1,
  'great-ball': () => 1.5,
  'ultra-ball': () => 2,
  'net-ball': c => (c.p.t.includes(WATER) || c.p.t.includes(BUG) ? 3.5 : 1),
  'dive-ball': c => (c.water ? 3.5 : 1),
  'nest-ball': c => (c.level < 30 ? Math.min(4, Math.max(1, (41 - c.level) / 10)) : 1),
  'repeat-ball': c => (c.caught ? 3.5 : 1),
  'timer-ball': c => Math.min(4, 1 + 0.3 * (c.turn - 1)),
  'dusk-ball': c => (c.night ? 3 : 1),
  'quick-ball': c => (c.turn === 1 ? 5 : 1),
  'dream-ball': c => (c.status === 'slp' ? 4 : 1),
  'fast-ball': c => (c.p.s[5] >= 100 ? 4 : 1),
  'level-ball': c => (c.myLevel >= c.level * 4 ? 8 : c.myLevel >= c.level * 2 ? 4 : c.myLevel > c.level ? 2 : 1),
  'lure-ball': c => (c.water ? 4 : 1),
  'love-ball': c => (c.love ? 8 : 1),
  'moon-ball': c => (MOON_STONE.test(c.sp.slug) ? 4 : 1),
  'heavy-ball': () => 1, // no multiplica: suma al ratio de captura (ver heavyBonus)
  'beast-ball': c => (ULTRA_BEASTS.test(c.sp.slug) ? 5 : 0.1),
  'premier-ball': () => 1, 'luxury-ball': () => 1, 'heal-ball': () => 1, 'friend-ball': () => 1,
  'master-ball': () => Infinity,
};
/** Peso Ball: segun el peso en hectogramos */
const heavyBonus = (w: number) => (w < 1000 ? -20 : w < 2000 ? 0 : w < 3000 ? 20 : w < 4000 ? 30 : 40);

/** Probabilidad (0-1) de atraparlo con una Ball. No cuenta las capturas criticas, que la suben un poco. */
export function catchChance(ball: string, p: Pokemon, sp: Species, state: CatchState): number {
  if (ball === 'master-ball') return 1;
  const rate = ball === 'heavy-ball' ? Math.min(255, Math.max(1, sp.cr + heavyBonus(p.w))) : sp.cr;
  // Con los ultraentes todas valen 0,1 menos la Ente Ball
  const mult = ULTRA_BEASTS.test(sp.slug) && ball !== 'beast-ball' ? 0.1 : BALLS[ball]({ ...state, p, sp });
  const status = state.status === 'slp' || state.status === 'frz' ? 2.5 : state.status ? 1.5 : 1;
  const lowLevel = Math.max(1, (36 - 2 * state.level) / 10);
  const a = (1 - (2 * state.hp) / 300) * rate * mult * status * lowLevel * (state.ambush ? 2 : 1);
  // 4 comprobaciones de (a/255)^(3/16) cada una
  return a >= 255 ? 1 : (a / 255) ** 0.75;
}
