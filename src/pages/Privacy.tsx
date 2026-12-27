import { useI18n, type Key } from '../lib/i18n';
import { Link } from '../lib/router';
import { Page } from '../components/Hero';
import { Section } from '../components/ui';

const PARTS = ['what', 'why', 'where', 'delete', 'age', 'who'] as const;

export function PrivacyPage() {
  const { t } = useI18n();
  return (
    <Page title={t('privacy.title')} mon={143} hint={t('privacy.short')}>
      <Section title={t('privacy.head')}>
        <dl className="facts stacked">
          {PARTS.map(p => (
            <div key={p}><dt>{t(`privacy.${p}` as Key)}</dt><dd>{t(`privacy.${p}.text` as Key)} {p === 'who' && <Link to="/support">{t('support.title')}</Link>}</dd></div>
          ))}
        </dl>
      </Section>
      <Section title={t('privacy.support')}><p>{t('privacy.support.text')}</p></Section>
    </Page>
  );
}
