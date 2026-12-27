import { expect, test } from 'vitest';
import { merge } from '../src/lib/sync';

const team = (name: string, ...ids: number[]) => ({ name, ids, sets: [] });
const stats = (last: string, streak: number, best: number, played = 5) => ({ played, won: 4, streak, best, last });

test('la primera vez se junta todo y no se pierde nada', () => {
  const here = { favorites: [25, 6], scanned: [1], album: [1, 2, 2, 3], teams: [team('A', 1), team('', 4)], 'quiz-best': 7, 'pack-opened': '2026-12-27' };
  const cloud = { favorites: [6, 150], scanned: [4], album: [2, 9], teams: [team('B', 9), team('A', 1), team('')], 'quiz-best': 9, 'pack-opened': '2026-12-20', 'my-height': 180 };
  expect(merge({}, here, cloud)).toEqual({
    favorites: [6, 150, 25], scanned: [4, 1], album: [2, 9, 1, 2, 3], teams: [team('B', 9), team('A', 1), team('', 4)],
    'quiz-best': 9, 'pack-opened': '2026-12-27', 'my-height': 180,
  });
});

test('una cuenta nueva se queda con lo del navegador, y un navegador nuevo con lo de la cuenta', () => {
  const all = { favorites: [25], album: [1, 1] };
  expect(merge({}, all, {})).toEqual(all);
  expect(merge({}, {}, all)).toEqual(all);
});

test('lo que se quita en un aparato se quita en el otro', () => {
  const base = { favorites: [25, 6], scanned: [1] };
  expect(merge(base, { favorites: [25], scanned: [1] }, base)).toEqual({ favorites: [25], scanned: [1] });
  expect(merge(base, base, { favorites: [6], scanned: [1] })).toEqual({ favorites: [6], scanned: [1] });
  expect(merge(base, base, { favorites: [6] })).toEqual({ favorites: [6] });
});

test('abrir el mismo sobre en dos aparatos no repite las cartas', () => {
  expect(merge({ album: [7] }, { album: [7, 1, 2, 3] }, { album: [7, 1, 2, 3] })).toEqual({ album: [7, 1, 2, 3] });
  expect(merge({ album: [7] }, { album: [7, 1, 2, 3] }, { album: [7, 1, 2, 3, 8] })).toEqual({ album: [7, 1, 2, 3, 8] });
});

test('de las rachas manda el ultimo dia jugado y el record es el mayor', () => {
  expect(merge({}, { 'daily-stats': stats('2026-12-27', 1, 3, 8) }, { 'daily-stats': stats('2026-12-25', 9, 9) }))
    .toEqual({ 'daily-stats': stats('2026-12-27', 1, 9, 8) });
});

test('la partida de hoy es la mas avanzada', () => {
  const a = { daily: { date: '2026-12-27', guesses: [1, 2] } }, b = { daily: { date: '2026-12-27', guesses: [1] } }, old = { daily: { date: '2026-12-26', guesses: [1, 2, 3], gaveUp: true } };
  expect(merge({}, a, b)).toEqual(a);
  expect(merge({}, b, a)).toEqual(a);
  expect(merge({}, b, old)).toEqual(b);
});
