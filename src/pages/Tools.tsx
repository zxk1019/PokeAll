import { useI18n, type Key } from '../lib/i18n';
import { LinkCards } from '../components/ui';

// Herramientas: para añadir una, se crea su pagina, su ruta en App.tsx, su linea aqui y en SECTION_OF (Layout.tsx).
const TOOLS: { path: string; title: Key; desc: Key; icon: string }[] = [
  { path: '/scan', title: 'scan.title', desc: 'tools.scan', icon: '📷' },
  { path: '/calc', title: 'calc.title', desc: 'home.calc', icon: '⚔' },
  { path: '/speed', title: 'speed.title', desc: 'tools.speed', icon: '💨' },
  { path: '/compare', title: 'cmp.title', desc: 'home.compare', icon: '⇄' },
  { path: '/size', title: 'size.title', desc: 'tools.size', icon: '📏' },
  { path: '/catch', title: 'catch.title', desc: 'tools.catch', icon: '◓' },
];

export function ToolsPage() {
  const { t } = useI18n();
  return (
    <div className="page">
      <h1>{t('nav.tools')}</h1>
      <LinkCards list={TOOLS} />
    </div>
  );
}
