import { useDb } from '../lib/data';
import { useI18n, type Key } from '../lib/i18n';
import { Link, useQueryParam } from '../lib/router';
import { defensiveChart, formatHeight, formatWeight, toneStyle, total } from '../lib/pokemon';
import { Page } from '../components/Hero';
import { Artwork, Name, Section, Status, Thumb, TypeBadge, Types } from '../components/ui';
import { SearchBox } from '../components/SearchBox';

const MAX = 4;

export function ComparePage() {
  const { data: db, error } = useDb();
  const { t, n } = useI18n();
  const [idsParam, setIds] = useQueryParam('ids');
  if (!db) return <Status error={error} />;

  const ids = idsParam.split(',').map(Number).filter(id => db.pokemon.has(id)).slice(0, MAX);
  const mons = ids.map(id => db.pokemon.get(id)!);
  const add = (id: number) => { if (!ids.includes(id) && ids.length < MAX) setIds([...ids, id].join(',')); };
  const remove = (id: number) => setIds(ids.filter(x => x !== id).join(','));

  const best = (values: number[]) => { const m = Math.max(...values); return values.map(v => mons.length > 1 && v === m); };
  const totals = mons.map(total);

  return (
    <Page title={t('cmp.title')} mon={311} back="/tools" hint={t('cmp.hint')} head={ids.length < MAX && (
      <div className="picker"><SearchBox kinds={['p']} placeholder={t('cmp.add')} onPick={e => add(e.id)} /></div>
    )}>
      <div className="versus">
        {mons.map(p => (
          <section key={p.id} className="slab" style={toneStyle(p)}>
            <button className="slot-remove" onClick={() => remove(p.id)} aria-label={`${t('cmp.remove')} ${n(p.n)}`}>✕</button>
            <Link to={`/pokemon/${p.id}`} className="slab-mon"><Artwork id={p.id} size={260} alt="" /><strong><Name text={n(p.n)} /></strong></Link>
            <Types ids={p.t} />
            <dl>
              <div><dt>{t('pk.height')}</dt><dd>{formatHeight(p.h)}</dd></div>
              <div><dt>{t('pk.weight')}</dt><dd>{formatWeight(p.w)}</dd></div>
              <div><dt>{t('pk.abilities')}</dt><dd>
                {!p.ab.length && t('pk.abilityUnknown')}
                {p.ab.map(([aid, hidden]) => <span key={aid}><Link to={`/ability/${aid}`}>{n(db.abilities.get(aid)?.n)}</Link>{hidden ? ` (${t('pk.hidden')})` : ''}</span>)}
              </dd></div>
              <div><dt>{t('ty.weakTo')}</dt><dd className="types">
                {defensiveChart(db.meta, p.t).filter(c => c.mult > 1).map(c => (
                  <span key={c.type} className="weak-chip"><TypeBadge id={c.type} small />{c.mult === 4 && <b>×4</b>}</span>
                ))}
              </dd></div>
            </dl>
          </section>
        ))}
        {Array.from({ length: Math.max(0, 2 - mons.length) }, (_, i) => (
          <button key={i} type="button" className="slab empty" aria-label={t('cmp.add')} onClick={() => document.querySelector<HTMLInputElement>('.picker input')?.focus()}>+</button>
        ))}
      </div>

      {mons.length > 0 && (
        <Section title={t('pk.stats')}>
          <div className="cmp-stats">
            {[0, 1, 2, 3, 4, 5, 6].map(i => {
              const vals = i === 6 ? totals : mons.map(p => p.s[i]);
              const b = best(vals);
              return (
                <section key={i}>
                  <h3>{i === 6 ? t('pk.total') : t(`stat.${i}` as Key)}</h3>
                  {mons.map((p, j) => (
                    <div key={p.id} className={'cmp-lane' + (b[j] ? ' best' : '')} style={toneStyle(p)}>
                      <Thumb id={p.id} alt={n(p.n)} size={44} />
                      <span className="cmp-bar"><span style={{ width: `${(vals[j] / (i === 6 ? 780 : 255)) * 100}%` }} /></span>
                      <b>{vals[j]}</b>
                    </div>
                  ))}
                </section>
              );
            })}
          </div>
        </Section>
      )}
    </Page>
  );
}
