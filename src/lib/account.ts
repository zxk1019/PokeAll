// La cuenta es opcional: todo se guarda siempre en el navegador y, si hay sesion, tambien en la cuenta.
import { useSyncExternalStore } from 'react';
import type { User } from './firebase';
import { FIREBASE } from './firebase-config';
import { getStored, remove, savedHere, store, subscribe } from './storage';
import { merge, type Saved } from './sync';

export const HAS_ACCOUNTS = FIREBASE !== null || import.meta.env.DEV;

/** user: undefined = aun no se sabe */
interface Account { user: User | null | undefined; status: 'saving' | 'saved' | 'error' }
let state: Account = { user: getStored('account', '') ? undefined : null, status: 'saving' };
const watchers = new Set<() => void>();
const set = (part: Partial<Account>) => { state = { ...state, ...part }; watchers.forEach(run => run()); };
export const useAccount = () => useSyncExternalStore(run => { watchers.add(run); return () => { watchers.delete(run); }; }, () => state);

/** Como estaba todo la ultima vez que se guardo en la cuenta */
const lastSaved = (uid: string): Saved => {
  const base = getStored<{ uid: string; data: Saved } | null>('account-base', null);
  return base?.uid === uid ? base.data : {};
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const changes = (a: Saved, b: Saved) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => !same(a[k], b[k]));

let loading: Promise<typeof import('./firebase')> | null = null;
export function loadAccounts() {
  if (!loading) {
    loading = import('./firebase').then(f => {
      f.onUser(user => {
        set({ user });
        if (user) { store('account', user.uid); sync().catch(() => {}); } else forget();
      });
      return f;
    });
    loading.catch(() => { loading = null; });
    // Lo que cambie aqui va a la cuenta; al volver a la pagina se mira si ha cambiado algo desde otro aparato
    subscribe(() => { if (state.user && changes(savedHere(), lastSaved(state.user.uid)).length) later(); });
    const again = () => { if (document.visibilityState === 'visible') sync().catch(() => {}); };
    document.addEventListener('visibilitychange', again);
    window.addEventListener('online', again);
  }
  return loading;
}
const forget = () => { for (const key of ['account-base', 'account']) if (getStored<unknown>(key, null) !== null) remove(key); };

let timer = 0;
const later = () => { clearTimeout(timer); timer = window.setTimeout(() => sync().catch(() => {}), 2000); };

let running: Promise<void> | null = null;
/** Junta lo de aqui con lo de la cuenta y lo deja igual en los dos sitios */
export function sync(): Promise<void> {
  running ??= run().finally(() => { running = null; });
  return running;
}
async function run() {
  const uid = state.user?.uid;
  if (!uid) return;
  set({ status: 'saving' });
  try {
    const here = savedHere();
    const all = await (await loadAccounts()).update(uid, cloud => merge(lastSaved(uid), here, cloud));
    if (state.user?.uid !== uid) return;
    // Si algo ha cambiado aqui mientras tanto, se queda y se guarda en la siguiente vuelta
    const moved = changes(savedHere(), here);
    store('account-base', { uid, data: all });
    for (const key of changes(here, all)) if (!moved.includes(key)) { if (all[key] === undefined) remove(key); else store(key, all[key]); }
    set({ status: 'saved' });
    if (moved.length) later();
  } catch (e) {
    set({ status: 'error' });
    throw e;
  }
}

/** Cierra la sesion. Antes se asegura de que todo esta en la cuenta, porque aqui se borra: el aparato puede ser de otra persona */
export async function leave() {
  await running?.catch(() => {});
  await sync();
  await (await loadAccounts()).leave();
  set({ user: null });
  clearTimeout(timer);
  forget();
  for (const key of Object.keys(savedHere())) remove(key);
}

/** Borra la cuenta. Lo de este navegador se queda */
export async function erase(password: string) {
  clearTimeout(timer);
  await running?.catch(() => {});
  await (await loadAccounts()).erase(password);
  set({ user: null });
  forget();
}
