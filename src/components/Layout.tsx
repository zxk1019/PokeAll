import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useI18n, LANGS, LANG_LABEL, type Key } from '../lib/i18n';
import { Link, useLocation } from '../lib/router';
import { useAccount } from '../lib/account';
import { useStored } from '../lib/storage';
import { SearchBox } from './SearchBox';
import type { LinkCard } from './ui';

type Theme = 'auto' | 'light' | 'dark';

/** Menu principal: arriba en el ordenador y abajo en el movil (alli con el dibujo) */
const NAV: { path: string; key: Key; draw: ReactNode }[] = [
  { path: '/pokedex', key: 'nav.pokedex', draw: <><circle cx="12" cy="12" r="9" /><path d="M3 12h6m6 0h6" /><circle cx="12" cy="12" r="3" /></> },
  { path: '/data', key: 'nav.data', draw: <path d="M4 19V5a1 1 0 0 1 1-1h6v16H5a1 1 0 0 1-1-1Zm7-15h8a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-8M14.5 8.5h2.5m-2.5 4h2.5" /> },
  { path: '/team', key: 'nav.team', draw: <><circle cx="8" cy="7" r="3" /><circle cx="16" cy="7" r="3" /><circle cx="5" cy="16" r="3" /><circle cx="12" cy="16" r="3" /><circle cx="19" cy="16" r="3" /></> },
  { path: '/tools', key: 'nav.tools', draw: <path d="M4 9V6a2 2 0 0 1 2-2h3m6 0h3a2 2 0 0 1 2 2v3m0 6v3a2 2 0 0 1-2 2h-3m-6 0H6a2 2 0 0 1-2-2v-3m0-3h16" /> },
  { path: '/games', key: 'nav.games', draw: <><rect x="3" y="7" width="18" height="11" rx="5.5" /><path d="M8 10.5v4m-2-2h4m5.5-1h.01m2 2h.01" /></> },
];

/** Los apartados de Datos: salen en su pagina y como segundo menu dentro de cada uno */
export const DATA_NAV: LinkCard[] = [
  { path: '/items', title: 'nav.items', desc: 'home.items', mon: 52 },
  { path: '/abilities', title: 'nav.abilities', desc: 'home.abilities', mon: 132 },
  { path: '/moves', title: 'nav.moves', desc: 'home.moves', mon: 68 },
  { path: '/types', title: 'nav.types', desc: 'home.types', mon: 493 },
  { path: '/natures', title: 'nav.natures', desc: 'home.natures', mon: 327 },
  { path: '/translator', title: 'nav.translator', desc: 'home.translator', mon: 235 },
];

const SECTION_OF: Record<string, string> = { pokemon: '/pokedex', item: '/items', ability: '/abilities', move: '/moves', quiz: '/games', cry: '/games', 'higher-lower': '/games', 'type-quiz': '/games', daily: '/games', grid: '/games', top10: '/games', pack: '/games', album: '/games', calc: '/tools', compare: '/tools', speed: '/tools', catch: '/tools', size: '/tools', scan: '/tools', backup: '/tools', support: '/tools' };

export function Layout({ children }: { children: ReactNode }) {
  const { t, lang, setLang } = useI18n();
  const { parts } = useLocation();
  const { user } = useAccount();
  const [theme, setTheme] = useStored<Theme>('theme', 'auto');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
  }, [theme]);

  // Altura de la cabecera fija en --header-h, para lo que se pega debajo al hacer scroll (la explicación de la tabla de tipos)
  const header = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = header.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty('--header-h', el.offsetHeight + 'px');
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const current = '/' + (parts[0] ?? '');
  const activePath = SECTION_OF[parts[0] ?? ''] ?? current;
  const inData = DATA_NAV.some(d => d.path === activePath);
  const activeNav = inData ? '/data' : activePath;
  const nextTheme: Record<Theme, Theme> = { auto: 'light', light: 'dark', dark: 'auto' };
  const themeIcon = { auto: '◐', light: '☀', dark: '☾' }[theme];

  return (
    <>
      <a href="#main" className="skip-link" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus(); }}>↓</a>
      <header className="topbar" ref={header}>
        <div className="topbar-inner">
          <Link to="/" className="logo" aria-label={t('nav.home')}>
            <span className="logo-ball" aria-hidden />
            <span className="logo-text">PokeAll</span>
          </Link>
          <nav className="mainnav" aria-label="Main">
            {NAV.map(item => (
              <Link key={item.path} to={item.path} className={activeNav === item.path ? 'active' : ''} aria-current={activeNav === item.path ? 'page' : undefined}>
                <svg className="nav-icon" viewBox="0 0 24 24" aria-hidden>{item.draw}</svg>
                {t(item.key)}
              </Link>
            ))}
          </nav>
          <SearchBox shortcut />
          <div className="topbar-actions">
            <div className="lang-switch" role="group" aria-label={t('language')}>
              {LANGS.map(l => (
                <button key={l} className={l === lang ? 'active' : ''} aria-pressed={l === lang} onClick={() => setLang(l)}>
                  {LANG_LABEL[l]}
                </button>
              ))}
            </div>
            <Link to="/account" className={'round-btn' + (current === '/account' ? ' active' : '')} title={t('account.title')} aria-label={t('account.title')}>
              <svg className="nav-icon" viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="8" r="4" /><path d="M4.500 20a7.500 7.500 0 0 1 15 0" /></svg>
              {user && <span className="on-dot" aria-hidden />}
            </Link>
            <Link to="/favorites" className={'round-btn fav-link' + (current === '/favorites' ? ' active' : '')} title={t('nav.favorites')} aria-label={t('nav.favorites')}>★</Link>
            <button className="round-btn" onClick={() => setTheme(nextTheme[theme])} title={t(`theme.${theme}`)} aria-label={t(`theme.${theme}`)}>
              {themeIcon}
            </button>
          </div>
        </div>
      </header>
      {inData && (
        <nav className="subnav" aria-label={t('nav.data')}>
          {DATA_NAV.map(d => <Link key={d.path} to={d.path} className={'chip' + (activePath === d.path ? ' active' : '')} aria-current={activePath === d.path ? 'page' : undefined}>{t(d.title)}</Link>)}
        </nav>
      )}
      <main id="main" tabIndex={-1}>{children}</main>
      <footer className="footer">
        <p>{t('footer')} <Link to="/support">{t('support.title')}</Link> · <Link to="/privacy">{t('privacy.title')}</Link></p>
      </footer>
    </>
  );
}
