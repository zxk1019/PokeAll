import * as calc from '@smogon/calc';
import { expect, test } from 'vitest';
import { db } from './db';
import { itemName, moveName, speciesName, toCalcPokemon } from '../src/lib/calc';
import { BALLS, CATCH_DEFAULT, catchChance } from '../src/lib/catch';
import { effectiveness } from '../src/lib/pokemon';

const NORMAL = 1, GROUND = 5, GHOST = 8, FIRE = 10, WATER = 11, GRASS = 12, ELECTRIC = 13;
const pk = (slug: string) => db.pokemonList.find(p => p.slug === slug)!;

test('eficacia de tipos', () => {
  expect(effectiveness(db.meta, FIRE, [GRASS])).toBe(2);
  expect(effectiveness(db.meta, WATER, [FIRE, GROUND])).toBe(4);
  expect(effectiveness(db.meta, ELECTRIC, [WATER, GROUND])).toBe(0);
  expect(effectiveness(db.meta, NORMAL, [GHOST])).toBe(0);
});

test('captura: la Master Ball nunca falla y cada cosa sube o baja lo que toca', () => {
  const p = pk('pikachu'), sp = db.species.get(25)!;
  const at = (ball: string, s = {}) => catchChance(ball, p, sp, { ...CATCH_DEFAULT, ...s });
  expect(at('master-ball')).toBe(1);
  // Pikachu: ratio 190, PS al maximo -> (190 / 3 / 255) ^ 0,75
  expect(at('poke-ball')).toBeCloseTo((190 / 3 / 255) ** 0.75, 6);
  expect(at('ultra-ball')).toBeGreaterThan(at('great-ball'));
  expect(at('poke-ball', { hp: 10 })).toBeGreaterThan(at('poke-ball'));
  expect(at('poke-ball', { status: 'slp' })).toBeGreaterThan(at('poke-ball', { status: 'par' }));
  for (const ball of Object.keys(BALLS)) {
    expect(at(ball)).toBeGreaterThan(0);
    expect(at(ball)).toBeLessThanOrEqual(1);
  }
});

test('la calculadora de dano reconoce Pokemon, movimientos y objetos', () => {
  expect(speciesName(calc, db, pk('charizard-mega-x'))).toBe('Charizard-Mega-X');
  expect(moveName(calc, db.moveList.find(m => m.slug === 'thunderbolt')!)).toBe('Thunderbolt');
  expect(itemName(calc, db, db.itemList.find(i => i.slug === 'life-orb')!.id)).toBe('Life Orb');
  const gen = calc.Generations.get(9);
  const result = calc.calculate(gen, toCalcPokemon(calc, db, pk('pikachu'), undefined)!, toCalcPokemon(calc, db, pk('gyarados'), undefined)!, new calc.Move(gen, 'Thunderbolt'));
  expect(result.range()[0]).toBeGreaterThan(result.defender.maxHP() / 2); // x4
});
