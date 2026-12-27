// Guardado en el navegador (favoritos, equipo, idioma, tema...).
// Todo va con try/catch porque en modo incógnito o con cookies bloqueadas localStorage puede fallar.
import { useSyncExternalStore } from 'react';

// Se queda con el nombre antiguo (TriDex) para no perder favoritos y equipos guardados en el navegador.
const PREFIX = 'tridex:';
const listeners = new Set<() => void>();
const memory = new Map<string, string>(); // por si localStorage no funciona

function read(key: string): string | null {
  try {
    const v = localStorage.getItem(PREFIX + key);
    if (v !== null) return v;
  } catch { /* sin almacenamiento */ }
  return memory.get(key) ?? null;
}

function write(key: string, value: string) {
  memory.set(key, value);
  try { localStorage.setItem(PREFIX + key, value); } catch { /* sin almacenamiento */ }
  listeners.forEach(l => l());
}

/** Avisa cuando cambia algo guardado */
export function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => { if (e.key?.startsWith(PREFIX)) cb(); };
  window.addEventListener('storage', onStorage); // cambios desde otra pestaña
  return () => { listeners.delete(cb); window.removeEventListener('storage', onStorage); };
}

export function useStored<T>(key: string, fallback: T): [T, (v: T) => void] {
  const raw = useSyncExternalStore(subscribe, () => read(key));
  let value = fallback;
  if (raw !== null) {
    try { value = JSON.parse(raw) as T; } catch { /* valor roto: usamos el de por defecto */ }
  }
  return [value, (v: T) => store(key, v)];
}

export const store = (key: string, value: unknown) => write(key, JSON.stringify(value));

export function getStored<T>(key: string, fallback: T): T {
  const raw = read(key);
  if (raw === null) return fallback;
  try { return JSON.parse(raw) as T; } catch { return fallback; }
}

export function useFavorites() {
  const [favs, setFavs] = useStored<number[]>('favorites', []);
  const toggle = (id: number) => setFavs(favs.includes(id) ? favs.filter(x => x !== id) : [...favs, id]);
  return { favs, isFav: (id: number) => favs.includes(id), toggle };
}

/** Las especies que se han reconocido con el escaner */
export function useScanned() {
  const [scanned, setScanned] = useStored<number[]>('scanned', []);
  return {
    scanned,
    keep: (sp: number) => { const now = getStored<number[]>('scanned', []); if (!now.includes(sp)) setScanned([...now, sp]); },
    drop: (sp: number) => setScanned(getStored<number[]>('scanned', []).filter(x => x !== sp)),
  };
}

export const TEAM_SIZE = 6;
export interface Team { name: string; ids: number[]; sets: PokeSet[] }
type OldSets = PokeSet[] | Record<string, PokeSet>;
// Antes solo habia un equipo (y sus sets, al principio, por id de Pokemon)
const fromOld = (ids: number[], sets: OldSets): Team => ({ name: '', ids, sets: ids.map((id, i) => (Array.isArray(sets) ? sets[i] : sets[id]) ?? {}) });
/** Los equipos guardados. Todo lo que no lleva "equipo" en el nombre es del que esta elegido. */
export function useTeam() {
  const [oldIds] = useStored<number[]>('team', []);
  const [oldSets] = useStored<OldSets>('team-sets', []);
  const [saved, setTeams] = useStored<Team[]>('teams', []);
  const [chosen, select] = useStored('team-now', 0);
  const teams = saved.length ? saved : [fromOld(oldIds, oldSets)];
  const now = Math.min(chosen, teams.length - 1);
  const team = teams[now].ids;
  const sets = team.map((_, i) => teams[now].sets[i] ?? {});
  const change = (part: Partial<Team>) => setTeams(teams.map((x, i) => (i === now ? { ...x, ...part } : x)));
  const setTeam = (ids: number[], newSets: PokeSet[] = []) => change({ ids, sets: newSets });
  return {
    teams, now, select,
    addTeam: (ids: number[] = []) => { setTeams([...teams, { name: '', ids, sets: [] }]); select(teams.length); },
    renameTeam: (name: string) => change({ name }),
    deleteTeam: () => { setTeams(teams.filter((_, i) => i !== now)); select(Math.max(0, now - 1)); },
    team,
    sets,
    setTeam,
    setSet: (i: number, s: PokeSet) => change({ sets: sets.map((old, j) => (j === i ? s : old)) }),
    add: (id: number) => { if (team.length < TEAM_SIZE) setTeam([...team, id], sets); },
    remove: (i: number) => setTeam(team.filter((_, j) => j !== i), sets.filter((_, j) => j !== i)),
    has: (id: number) => team.includes(id),
    isFull: team.length >= TEAM_SIZE,
  };
}

/** Configuración de un Pokémon para combates. Lo que falte toma un valor por defecto (ver withDefaults en calc.ts). */
export interface PokeSet { level?: number; ability?: number; item?: number; tera?: number; nature?: number; evs?: number[]; moves?: number[] }

/** Copia de seguridad: todo lo guardado menos lo que es de cada aparato (el idioma, el tema y la sesion) */
export interface Backup { app: 'PokeAll'; date: string; data: Record<string, unknown> }
const OWN = ['lang', 'theme', 'account', 'account-base'];
const LISTS = ['favorites', 'scanned', 'teams', 'team', 'album'];

export function makeBackup(): Backup {
  const data: Backup['data'] = {};
  for (const full of Object.keys(localStorage)) {
    const key = full.slice(PREFIX.length);
    if (full.startsWith(PREFIX) && !OWN.includes(key)) data[key] = getStored<unknown>(key, null);
  }
  return { app: 'PokeAll', date: new Date().toISOString(), data };
}

/** El archivo elegido, o null si no es una copia de PokeAll */
export function readBackup(text: string): Backup | null {
  try {
    const b = JSON.parse(text) as Backup;
    return b.app === 'PokeAll' && LISTS.every(k => b.data[k] == null || Array.isArray(b.data[k])) ? b : null;
  } catch { return null; }
}

export function remove(key: string) {
  memory.delete(key);
  try { localStorage.removeItem(PREFIX + key); } catch { /* sin almacenamiento */ }
  listeners.forEach(l => l());
}

/** Lo que se guarda en la cuenta: lo mismo que en la copia. El equipo antiguo se pasa a la lista de equipos para poder juntarla */
export function savedHere(): Backup['data'] {
  const { team, 'team-sets': sets, ...data } = makeBackup().data;
  if (!(data.teams as Team[] | undefined)?.length && (team as number[] | undefined)?.length) data.teams = [fromOld(team as number[], (sets ?? []) as OldSets)];
  return data;
}

/** Cambia lo que hay guardado por lo de la copia */
export function restoreBackup(b: Backup) {
  for (const key of Object.keys(makeBackup().data)) remove(key);
  for (const [key, value] of Object.entries(b.data)) if (!OWN.includes(key)) store(key, value);
}
