import { useI18n } from '../../lib/i18n';
import { LinkCards, type LinkCard } from '../../components/ui';

// Minijuegos: para añadir uno, se crea su página en esta carpeta, su ruta en App.tsx y una línea aquí.
const GAMES: LinkCard[] = [
  { path: '/pack', title: 'pack.title', desc: 'games.pack', mon: 25 },
  { path: '/album', title: 'album.title', desc: 'album.desc', mon: 196 },
  { path: '/daily', title: 'daily.title', desc: 'games.daily', mon: 151 },
  { path: '/grid', title: 'grid.title', desc: 'games.grid', mon: 137 },
  { path: '/quiz', title: 'quiz.title', desc: 'home.quiz', mon: 94 },
  { path: '/cry', title: 'cry.title', desc: 'games.cry', mon: 441 },
  { path: '/higher-lower', title: 'hl.title', desc: 'games.hl', mon: 107 },
  { path: '/type-quiz', title: 'tq.title', desc: 'games.tq', mon: 133 },
  { path: '/top10', title: 'top.title', desc: 'games.top', mon: 700 },
];

export function GamesPage() {
  const { t } = useI18n();
  return (
    <div className="page hub">
      <h1>{t('nav.games')}</h1>
      <LinkCards list={GAMES} />
      <p className="muted small">{t('games.more')}</p>
    </div>
  );
}
