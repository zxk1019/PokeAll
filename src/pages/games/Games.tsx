import { useI18n, type Key } from '../../lib/i18n';
import { LinkCards } from '../../components/ui';

// Minijuegos: para añadir uno, se crea su página en esta carpeta, su ruta en App.tsx y una línea aquí.
const GAMES: { path: string; title: Key; desc: Key; icon: string }[] = [
  { path: '/daily', title: 'daily.title', desc: 'games.daily', icon: '📅' },
  { path: '/grid', title: 'grid.title', desc: 'games.grid', icon: '▦' },
  { path: '/quiz', title: 'quiz.title', desc: 'home.quiz', icon: '👤' },
  { path: '/cry', title: 'cry.title', desc: 'games.cry', icon: '🔊' },
  { path: '/higher-lower', title: 'hl.title', desc: 'games.hl', icon: '⚖' },
  { path: '/type-quiz', title: 'tq.title', desc: 'games.tq', icon: '◈' },
  { path: '/top10', title: 'top.title', desc: 'games.top', icon: '🏆' },
];

export function GamesPage() {
  const { t } = useI18n();
  return (
    <div className="page">
      <h1>{t('nav.games')}</h1>
      <LinkCards list={GAMES} />
      <p className="muted small">{t('games.more')}</p>
    </div>
  );
}
