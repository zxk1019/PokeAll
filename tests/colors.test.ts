import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

test('el nombre de cada tipo se lee bien sobre su color (contraste de 4,5 o mas)', () => {
  const css = readFileSync('src/styles.css', 'utf8');
  const types = [...css.matchAll(/\.t-(\w+) \{[^}]*--type: (#\w{6});(?: --type-text: (#\w{6});)?/g)];
  expect(types.length).toBe(18);
  for (const [, name, color, text = '#ffffff'] of types) {
    const [a, b] = [luminance(color), luminance(text)].sort((x, y) => y - x);
    expect((a + 0.05) / (b + 0.05), name).toBeGreaterThanOrEqual(4.5);
  }
});
