import { useMemo, useState } from 'react';
import { useDb, type Lang } from '../lib/data';
import { useI18n, LANGS, type Key } from '../lib/i18n';
import { Link, useQueryParam } from '../lib/router';
import { KINDS, search, type Kind } from '../lib/search';
import { Page } from '../components/Hero';
import { Chips, Status } from '../components/ui';
import { EntryIcon, entryPath } from '../components/SearchBox';

const EXAMPLES = ['皮卡丘', 'Thunderbolt', 'Piedra Trueno', 'pkq', 'Levitate', '喷火龙'];

function CopyText({ text, lang }: { text?: string; lang: Lang }) {
  const { t } = useI18n();
  const [done, setDone] = useState(false);
  if (!text) return <span className="muted">—</span>;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1000);
    } catch { /* sin portapapeles */ }
  };
  return (
    <button className="copy-text" onClick={copy} title={t('tr.copy')} lang={lang === 'zh' ? 'zh-Hans' : lang}>
      {text} <span className="copy-icon" aria-hidden>{done ? '✓' : '⧉'}</span>
      <span className="sr-only">{done ? t('tr.copied') : t('tr.copy')}</span>
    </button>
  );
}

export function TranslatorPage() {
  const { data: db, error } = useDb();
  const { t, n } = useI18n();
  const [q, setQ] = useQueryParam('q');
  const [kind, setKind] = useQueryParam('kind');

  const results = useMemo(
    () => (db && q.trim() ? search(db.search, q, { kinds: kind ? [kind as Kind] : undefined, limit: 80 }) : []),
    [db, q, kind],
  );

  if (!db) return <Status error={error} />;

  return (
    <Page title={t('nav.translator')} mon={235} hint={t('tr.hint')} head={
      <div className="filters">
        <input type="search" className="input big" autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder={t('tr.placeholder')} aria-label={t('tr.title')} />
        <Chips label={t('col.type')} value={kind} onChange={setKind}
          options={[{ value: '', label: t('all') }, ...KINDS.map(k => ({ value: k, label: t(`kind.${k}` as Key) }))]} />
        {!q && (
          <p className="examples">
            {t('tr.examples')}{' '}
            {EXAMPLES.map(ex => <button key={ex} className="chip" onClick={() => setQ(ex)}>{ex}</button>)}
          </p>
        )}
      </div>
    }>
      {q.trim() && results.length === 0 && <p className="empty">{t('search.noResults')}</p>}
      <ul className="tr-list">
        {results.map(e => (
          <li key={e.kind + e.id}>
            <Link to={entryPath(e)} className="tr-icon" aria-label={n(e.n)}><EntryIcon e={e} size={64} /></Link>
            {LANGS.map(l => (
              <div key={l}>
                <span className="muted small">{t(`lang.${l}` as Key)}</span>
                <CopyText text={e.n[l]} lang={l} />
                {l === 'zh' && e.pinyin && <span className="pinyin">{e.pinyin}</span>}
              </div>
            ))}
            <span className="tag">{t(`kind.${e.kind}` as Key)}</span>
          </li>
        ))}
      </ul>
    </Page>
  );
}
