import { useEffect } from 'react';
import { Layout } from './components/Layout';
import { useDb } from './lib/data';
import { useI18n, type Key } from './lib/i18n';
import { Link, useLocation } from './lib/router';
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
    case 'favorites': return <FavoritesPage />;
    case 'search': return <SearchPage />;
    default: return <NotFound />;
  }
}

/** El titulo de cada seccion para la pestaña del navegador y el historial */
const TITLES: Record<string, Key> = {
  pokedex: 'nav.pokedex', data: 'nav.data', items: 'nav.items', abilities: 'nav.abilities', moves: 'nav.moves', types: 'nav.types', natures: 'nav.natures',
  translator: 'tr.title', compare: 'cmp.title', team: 'team.title', calc: 'calc.title', tools: 'nav.tools', speed: 'speed.title', catch: 'catch.title',
  size: 'size.title', scan: 'scan.title', games: 'nav.games', quiz: 'quiz.title', cry: 'cry.title', 'higher-lower': 'hl.title', 'type-quiz': 'tq.title',
  daily: 'daily.title', grid: 'grid.title', top10: 'top.title', pack: 'pack.title', favorites: 'nav.favorites',
};

function usePageTitle() {
  const { parts: [section, param], query } = useLocation();
  const { t, n } = useI18n();
  const { data: db } = useDb();
  const list = { pokemon: db?.pokemon, item: db?.items, ability: db?.abilities, move: db?.moves }[section ?? ''];
  const thing = list?.get(Number(param));
  const name = thing ? n(thing.n) : section === 'search' ? t('search.title', { q: query.get('q') ?? '' }) : TITLES[section] && t(TITLES[section]);
  const title = name ? `${name} · PokeAll` : `PokeAll · ${t('tagline')}`;
  useEffect(() => { document.title = title; }, [title]);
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
