import { expect, test } from 'vitest';
import { db } from './db';
import { matchesName, search } from '../src/lib/search';

test.each([
  ['皮卡丘', 'Pikachu'], ['pikaqiu', 'Pikachu'], ['pkq', 'Pikachu'], ['25', 'Pikachu'], ['#25', 'Pikachu'],
  ['PIKACHU', 'Pikachu'], ['pikachuu', 'Pikachu'], ['charzard', 'Charizard'],
  ['piedra trueno', 'Thunder Stone'], ['punofuego', 'Fire Punch'], ['rayo', 'Thunderbolt'], ['十万伏特', 'Thunderbolt'],
  ['terremotto', 'Earthquake'], ['charizard mega', 'Mega Charizard X'], ['danza de espadas', 'Swords Dance'], ['比卡丘', 'Pikachu'],
])('"%s" encuentra %s', (q, name) => {
  expect(search(db.search, q)[0].n.en).toBe(name);
});

test('sin texto no hay resultados', () => {
  expect(search(db.search, '  ')).toEqual([]);
});

test('en los juegos vale la respuesta en cualquier idioma', () => {
  const { n } = db.species.get(6)!;
  for (const answer of ['charizard', 'Charizard ', '喷火龙']) expect(matchesName(n, '', answer)).toBe(true);
  expect(matchesName(n, '', 'charmander')).toBe(false);
});
