// Junta lo guardado en este navegador con lo de la cuenta sin perder nada de ninguno de los dos.
import type { Team } from './storage';
import type { Stats } from './daily';

export type Saved = Record<string, unknown>;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Las cartas pueden estar repetidas: de cada una, las que tenga quien mas tiene */
function mergeCards(a: number[], b: number[]) {
  const out = [...a], left = new Map<number, number>();
  for (const id of a) left.set(id, (left.get(id) ?? 0) + 1);
  for (const id of b) {
    const n = left.get(id) ?? 0;
    if (n) left.set(id, n - 1); else out.push(id);
  }
  return out;
}

/** Los dos sitios han cambiado lo mismo desde la ultima vez */
function both(key: string, here: unknown, cloud: unknown): unknown {
  if (key === 'album') return mergeCards(cloud as number[], here as number[]);
  if (key === 'favorites' || key === 'scanned') return [...new Set([...(cloud as number[]), ...(here as number[])])];
  if (key === 'teams') {
    const all = [...(cloud as Team[]), ...(here as Team[])].filter(x => x.ids.length);
    return all.filter((x, i) => all.findIndex(y => same(x, y)) === i);
  }
  if (key.endsWith('-best')) return Math.max(here as number, cloud as number);
  if (key === 'pack-opened') return (here as string) > (cloud as string) ? here : cloud;
  if (key.endsWith('-stats')) {
    const a = here as Stats, b = cloud as Stats;
    return { ...(a.last >= b.last ? a : b), played: Math.max(a.played, b.played), won: Math.max(a.won, b.won), best: Math.max(a.best, b.best) };
  }
  if (key === 'daily' || key === 'grid') {
    // La partida del ultimo dia; si es el mismo, la que va mas avanzada
    type Game = { date: string; guesses?: unknown[]; tries?: number; gaveUp?: boolean; over?: boolean };
    const a = here as Game, b = cloud as Game;
    const steps = (g: Game) => (g.guesses?.length ?? g.tries ?? 0) + (g.gaveUp || g.over ? 100 : 0);
    return (a.date === b.date ? steps(a) >= steps(b) : a.date > b.date) ? a : b;
  }
  return here;
}

/** base: como estaba todo la ultima vez que se junto. Asi se distingue lo que se ha borrado de lo que aun no ha llegado */
export function merge(base: Saved, here: Saved, cloud: Saved): Saved {
  const out: Saved = {};
  for (const key of new Set([...Object.keys(cloud), ...Object.keys(here)])) {
    const h = here[key], c = cloud[key], b = base[key];
    let value: unknown;
    if (same(h, c) || same(c, b)) value = h;
    else if (same(h, b)) value = c;
    else if (h == null || c == null) value = h ?? c;
    else value = both(key, h, c);
    if (value != null) out[key] = value;
  }
  return out;
}
