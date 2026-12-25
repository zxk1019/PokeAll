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

function subscribe(cb: () => void) {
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
  return [value, (v: T) => write(key, JSON.stringify(v))];
}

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

export const TEAM_SIZE = 6;
export function useTeam() {
  const [team, setIds] = useStored<number[]>('team', []);
  const [saved, setSaved] = useStored<PokeSet[] | Record<string, PokeSet>>('team-sets', []);
  // Una por hueco, en el mismo orden que team. Antes se guardaban por id de Pokemon: se convierten al leerlas.
  const sets = team.map((id, i) => (Array.isArray(saved) ? saved[i] : saved[id]) ?? {});
  const setTeam = (ids: number[], newSets: PokeSet[] = []) => { setSaved(newSets); setIds(ids); };
  return {
    team,
    sets,
    setTeam,
    setSet: (i: number, s: PokeSet) => setSaved(sets.map((old, j) => (j === i ? s : old))),
    add: (id: number) => { if (team.length < TEAM_SIZE) setTeam([...team, id], sets); },
    remove: (i: number) => setTeam(team.filter((_, j) => j !== i), sets.filter((_, j) => j !== i)),
    has: (id: number) => team.includes(id),
    isFull: team.length >= TEAM_SIZE,
  };
}

/** Configuración de un Pokémon para combates. Lo que falte toma un valor por defecto (ver withDefaults en calc.ts). */
export interface PokeSet { level?: number; ability?: number; item?: number; tera?: number; nature?: number; evs?: number[]; moves?: number[] }
