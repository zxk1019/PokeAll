// Carga los datos de verdad (public/data) como lo hace la web, pero leyendolos del disco.
import { readFileSync } from 'node:fs';
import { vi } from 'vitest';

export const readData = (name: string) => JSON.parse(readFileSync(`public/data/${name}.json`, 'utf8'));

vi.stubGlobal('matchMedia', () => ({ matches: false }));
vi.stubGlobal('fetch', async (url: string) => ({ ok: true, json: async () => readData(url.split('/').pop()!.replace('.json', '')) }));

const { loadDb } = await import('../src/lib/data');
export const db = await loadDb();
