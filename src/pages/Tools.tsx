import { useI18n } from '../lib/i18n';
import { LinkCards, type LinkCard } from '../components/ui';

// Herramientas: para añadir una, se crea su pagina, su ruta en App.tsx, su linea aqui y en SECTION_OF (Layout.tsx).
const TOOLS: LinkCard[] = [
  { path: '/scan', title: 'scan.title', desc: 'tools.scan', mon: 54 },
  { path: '/calc', title: 'calc.title', desc: 'home.calc', mon: 448 },
  { path: '/speed', title: 'speed.title', desc: 'tools.speed', mon: 663 },
  { path: '/compare', title: 'cmp.title', desc: 'home.compare', mon: 311 },
  { path: '/size', title: 'size.title', desc: 'tools.size', mon: 321 },
  { path: '/catch', title: 'catch.title', desc: 'tools.catch', mon: 113 },
  { path: '/backup', title: 'backup.title', desc: 'backup.desc', mon: 233 },
  { path: '/support', title: 'support.title', desc: 'support.desc', mon: 531 },
];

export function ToolsPage() {
  const { t } = useI18n();
  return (
    <div className="page hub">
      <h1>{t('nav.tools')}</h1>
      <LinkCards list={TOOLS} />
    </div>
  );
}
