import { useI18n } from '../lib/i18n';
import { DATA_NAV } from '../components/Layout';
import { LinkCards } from '../components/ui';

export function DataPage() {
  const { t } = useI18n();
  return (
    <div className="page hub">
      <h1>{t('nav.data')}</h1>
      <LinkCards list={DATA_NAV} />
    </div>
  );
}
