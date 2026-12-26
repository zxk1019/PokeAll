// Router minimo con direcciones normales y el idioma delante: /PokeAll/es/pokemon/25.
// Cada direccion tiene su archivo en dist (scripts/pages.mjs), asi Google y WhatsApp ven cada pagina por separado.
import { useMemo, useSyncExternalStore, type AnchorHTMLAttributes } from 'react';
import type { Lang } from './data';

const BASE = import.meta.env.BASE_URL;
const LANG = /^(zh|en|es)(?=\/|$)/;
const EVENT = 'app:navigate';

const inside = () => window.location.pathname.slice(BASE.length);
const getUrl = () => '/' + inside().replace(LANG, '').replace(/^\/|\/$|\.html$/g, '') + window.location.search;
/** La pagina en la que estamos, sin idioma ni filtros: '/pokedex' */
export const urlPath = () => getUrl().split('?')[0];
/** El idioma de la direccion */
export const urlLang = () => inside().match(LANG)?.[1] as Lang | undefined;
/** '/pokemon/25' -> '/PokeAll/es/pokemon/25' */
export const href = (to: string, lang = urlLang()) => `${BASE}${lang}${to}`;

export function subscribe(cb: () => void) {
  window.addEventListener('popstate', cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener('popstate', cb);
    window.removeEventListener(EVENT, cb);
  };
}

function go(url: string, replace: boolean) {
  if (replace || url === window.location.pathname + window.location.search) history.replaceState(null, '', url);
  else history.pushState(null, '', url);
  window.dispatchEvent(new Event(EVENT));
}

export const navigate = (to: string, replace = false) => go(href(to), replace);
/** La misma pagina en otro idioma */
export const switchLang = (lang: Lang) => go(href(getUrl(), lang), true);

/** Al abrir la web: pone el idioma si la direccion no lo lleva y pasa los enlaces antiguos (#/pokemon/25) a los de ahora */
export function startRouter(lang: Lang) {
  const fix = () => {
    const old = window.location.hash.startsWith('#/') && window.location.hash.slice(1);
    if (old || !urlLang()) go(href(old || getUrl(), urlLang() ?? lang), true);
  };
  fix();
  window.addEventListener('hashchange', fix);
}

export function useLocation() {
  const url = useSyncExternalStore(subscribe, getUrl);
  return useMemo(() => {
    const [path, qs = ''] = url.split('?');
    return { path, parts: path.split('/').filter(Boolean), query: new URLSearchParams(qs) };
  }, [url]);
}

/** Lee y cambia un parámetro de la URL (?type=10) sin añadir una entrada nueva al historial. */
export function useQueryParam(key: string, fallback = ''): [string, (v: string) => void] {
  const { path, query } = useLocation();
  const value = query.get(key) ?? fallback;
  const set = (v: string) => {
    const q = new URLSearchParams(window.location.search);
    if (v === '' || v === fallback) q.delete(key);
    else q.set(key, v);
    const s = q.toString();
    navigate(path + (s ? '?' + s : ''), true);
  };
  return [value, set];
}

export function Link({ to, onClick, ...rest }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const lang = useSyncExternalStore(subscribe, urlLang);
  return (
    <a
      href={href(to, lang)}
      onClick={e => {
        onClick?.(e);
        // Con Ctrl, Mayus... el navegador lo abre en otra pestaña como siempre
        if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        navigate(to);
      }}
      {...rest}
    />
  );
}
