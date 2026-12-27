import { useEffect } from 'react';
import { Layout } from './components/Layout';
import { useDb } from './lib/data';
import { useI18n } from './lib/i18n';
import { Link, useLocation } from './lib/router';
import { SECTIONS } from './lib/routes';
import { Home } from './pages/Home';
import { Pokedex } from './pages/Pokedex';
import { PokemonPage } from './pages/PokemonPage';
import { ItemsPage, ItemPage } from './pages/Items';
import { AbilitiesPage, AbilityPage } from './pages/Abilities';
import { MovesPage, MovePage } from './pages/Moves';
import { TypesPage } from './pages/Types';
import { NaturesPage } from './pages/Natures';
import { TranslatorPage } from './pages/Translator';
import { ComparePage } from './pages/Compare';
import { TeamPage } from './pages/Team';
import { CalcPage } from './pages/Calc';
import { DataPage } from './pages/Data';
import { ToolsPage } from './pages/Tools';
import { SpeedPage } from './pages/Speed';
import { CatchPage } from './pages/Catch';
import { SizePage } from './pages/Size';
import { ScanPage } from './pages/Scan';
import { QuizPage } from './pages/games/Quiz';
import { GamesPage } from './pages/games/Games';
import { HigherLowerPage } from './pages/games/HigherLower';
import { TypeQuizPage } from './pages/games/TypeQuiz';
import { DailyPage } from './pages/games/Daily';
import { GridPage } from './pages/games/Grid';
import { TopTenPage } from './pages/games/TopTen';
import { PackPage } from './pages/games/Pack';
import { AlbumPage } from './pages/games/Album';
import { BackupPage } from './pages/Backup';
import { AccountPage } from './pages/Account';
import { PrivacyPage } from './pages/Privacy';
import { SupportPage } from './pages/Support';
import { FavoritesPage } from './pages/Favorites';
import { SearchPage } from './pages/SearchPage';

function NotFound() {
  const { t } = useI18n();
  return (
    <div className="page narrow center">
      <h1>404</h1>
      <p>{t('notFound')}</p>
      <Link to="/" className="btn">{t('backHome')}</Link>
    </div>
  );
}

function Route() {
  const { parts } = useLocation();
  const [section, param] = parts;
  const id = Number(param);
  switch (section) {
    case undefined: return <Home />;
    case 'pokedex': return <Pokedex />;
    case 'pokemon': return <PokemonPage id={id} />;
    case 'data': return <DataPage />;
    case 'items': return <ItemsPage />;
    case 'item': return <ItemPage id={id} />;
    case 'abilities': return <AbilitiesPage />;
    case 'ability': return <AbilityPage id={id} />;
    case 'moves': return <MovesPage />;
    case 'move': return <MovePage id={id} />;
    case 'types': return <TypesPage />;
    case 'natures': return <NaturesPage />;
    case 'translator': return <TranslatorPage />;
    case 'compare': return <ComparePage />;
    case 'team': return <TeamPage />;
    case 'calc': return <CalcPage />;
    case 'tools': return <ToolsPage />;
    case 'speed': return <SpeedPage />;
    case 'catch': return <CatchPage />;
    case 'size': return <SizePage />;
    case 'scan': return <ScanPage />;
    case 'games': return <GamesPage />;
    case 'quiz': return <QuizPage />;
    case 'cry': return <QuizPage key="cry" mode="cry" />;
    case 'higher-lower': return <HigherLowerPage />;
    case 'type-quiz': return <TypeQuizPage />;
    case 'daily': return <DailyPage />;
    case 'grid': return <GridPage />;
    case 'top10': return <TopTenPage />;
    case 'pack': return <PackPage />;
    case 'album': return <AlbumPage />;
    case 'backup': return <BackupPage />;
    case 'account': return <AccountPage />;
    case 'privacy': return <PrivacyPage />;
    case 'support': return <SupportPage />;
    case 'favorites': return <FavoritesPage />;
    case 'search': return <SearchPage />;
    default: return <NotFound />;
  }
}

/** El titulo para la pestaña y el historial, y la direccion que comparte el movil (la coge de canonical) */
function usePageTitle() {
  const { path, parts: [section, param], query } = useLocation();
  const { t, n, lang } = useI18n();
  const { data: db } = useDb();
  const list = { pokemon: db?.pokemon, item: db?.items, ability: db?.abilities, move: db?.moves }[section ?? ''];
  const thing = list?.get(Number(param));
  const name = thing ? n(thing.n) : section === 'search' ? t('search.title', { q: query.get('q') ?? '' }) : SECTIONS[section] && t(SECTIONS[section][0]);
  const title = name ? `${name} · PokeAll` : `PokeAll · ${t('tagline')}`;
  useEffect(() => { document.title = title; }, [title]);
  useEffect(() => { document.querySelector('link[rel=canonical]')?.setAttribute('href', window.location.href); }, [path, query, lang]);
}

export default function App() {
  const { path } = useLocation();
  usePageTitle();

  // Al cambiar de página, volver arriba
  useEffect(() => { window.scrollTo(0, 0); }, [path]);

  return (
    <Layout>
      <Route />
    </Layout>
  );
}
