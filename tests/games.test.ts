import { afterEach, expect, test, vi } from 'vitest';
import { db } from './db';
import { currentStreak, dayKey, finishDay, NO_STATS } from '../src/lib/daily';
import { gridPool, makeGrid } from '../src/lib/grid';
import { replay, TOP, type Step } from '../src/lib/ranking';

afterEach(() => { vi.useRealTimers(); });

test('la cuadricula de los proximos 60 dias siempre se puede resolver', () => {
  const pool = gridPool(db);
  for (let d = 0; d < 60; d++) {
    const { rows, cols } = makeGrid(db, dayKey(d));
    expect(new Set([...rows, ...cols].map(c => c.id)).size).toBe(6);
    for (const r of rows) for (const c of cols) expect(pool.some(p => r.test(p) && c.test(p))).toBe(true);
  }
});

test('la cuadricula de un dia es igual para todos', () => {
  const ids = (date: string) => { const g = makeGrid(db, date); return [...g.rows, ...g.cols].map(c => c.id); };
  expect(ids('2026-12-25')).toEqual(ids('2026-12-25'));
  expect(ids('2026-12-25')).not.toEqual(ids('2026-12-26'));
});

test('la racha sube cada dia, no cuenta dos veces y se pierde si se salta uno', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 30, 12));
  let s = finishDay(NO_STATS, true);
  expect(finishDay(s, true)).toBe(s);
  vi.setSystemTime(new Date(2026, 11, 31, 12));
  s = finishDay(s, true);
  expect(s).toMatchObject({ played: 2, won: 2, streak: 2, best: 2 });
  vi.setSystemTime(new Date(2027, 0, 1, 12)); // al dia siguiente aun se puede seguir
  expect(currentStreak(s)).toBe(2);
  vi.setSystemTime(new Date(2027, 0, 2, 12));
  expect(currentStreak(s)).toBe(0);
  expect(finishDay(s, true)).toMatchObject({ streak: 1, best: 2 });
});

test('el top 10 sale en el orden de las preferencias', () => {
  const ids = Array.from({ length: 40 }, (_, i) => i + 1);
  const steps: Step[] = [];
  // Gusta mas el numero mas bajo
  for (let r = replay(ids, steps); r.next; r = replay(ids, steps)) steps.push([Math.min(...r.next), Math.max(...r.next)]);
  expect(replay(ids, steps).top).toEqual(ids.slice(0, TOP));
});
