import { useState } from 'react';
import { useDb } from '../lib/data';
import { useI18n } from '../lib/i18n';
import { Link, useQueryParam } from '../lib/router';
import { BALLS, CATCH_DEFAULT, catchChance, type CatchState } from '../lib/catch';
import { Artwork, ItemIcon, Section, Status, Types } from '../components/ui';
import { SearchBox } from '../components/SearchBox';
import { NumberInput } from '../components/SetEditor';

const STATUSES = ['slp', 'frz', 'par', 'psn', 'brn'] as const;
const CHECKS = ['night', 'water', 'caught', 'love', 'ambush'] as const;

export function CatchPage() {
  const { data: db, error } = useDb();
  const { t, n, lang } = useI18n();
  const [id, setId] = useQueryParam('id', '25');
  const [s, setS] = useState<CatchState>(CATCH_DEFAULT);
  if (!db) return <Status error={error} />;
  const p = db.pokemon.get(Number(id)) ?? db.pokemon.get(25)!;
  const sp = db.species.get(p.sp)!;
  const set = (patch: Partial<CatchState>) => setS({ ...s, ...patch });

  // Las Balls con la misma probabilidad van en la misma fila
  const groups = new Map<number, string[]>();
  for (const ball of Object.keys(BALLS)) {
    const c = catchChance(ball, p, sp, s);
    groups.set(c, [...(groups.get(c) ?? []), ball]);
  }
  const rows = [...groups].sort((a, b) => b[0] - a[0]);
  const num = (v: number, digits: number) => v.toLocaleString(lang, { maximumFractionDigits: digits });
  const ballItem = (slug: string) => db.itemList.find(i => i.slug === slug);

  return (
    <div className="page">
      <p className="breadcrumb"><Link to="/tools">{t('nav.tools')}</Link></p>
      <h1>{t('catch.title')}</h1>
      <p className="muted">{t('catch.hint')}</p>
      <div className="picker"><SearchBox kinds={['p']} placeholder={t('calc.pick')} onPick={e => setId(String(e.id))} /></div>

      <div className="calc-grid">
        <Section title={<Link to={`/pokemon/${p.id}`}>{n(p.n)}</Link>} aside={<Types ids={p.t} small />}>
          <div className="center-art"><Artwork id={p.id} size={150} alt={n(p.n)} /></div>
          <p className="muted small">{t('pk.catchRate')}: <strong>{sp.cr}</strong> / 255</p>
          <label className="catch-hp">{t('catch.hp', { n: s.hp })}
            <input type="range" min={1} max={100} value={s.hp} onChange={e => set({ hp: Number(e.target.value) })} />
          </label>
          <div className="calc-opts">
            <label>{t('calc.status')}
              <select value={s.status} onChange={e => set({ status: e.target.value as CatchState['status'] })}>
                <option value="">—</option>
                {STATUSES.map(x => <option key={x} value={x}>{t(`status.${x}`)}</option>)}
              </select>
            </label>
            <label>{t('catch.level')}<NumberInput value={s.level} min={1} max={100} onChange={level => set({ level })} /></label>
            <label>{t('catch.myLevel')}<NumberInput value={s.myLevel} min={1} max={100} onChange={myLevel => set({ myLevel })} /></label>
            <label>{t('catch.turn')}<NumberInput value={s.turn} min={1} max={99} onChange={turn => set({ turn })} /></label>
          </div>
          <div className="catch-checks">
            {CHECKS.map(k => <label key={k} className="check"><input type="checkbox" checked={s[k]} onChange={e => set({ [k]: e.target.checked })} /> {t(`catch.${k}`)}</label>)}
          </div>
        </Section>

        <Section title={t('catch.result')}>
          <ol className="catch-list">
            {rows.map(([c, balls]) => (
              <li key={balls[0]}>
                <span className="catch-pct">{num(c * 100, c < 0.1 ? 1 : 0)}%</span>
                <span className="catch-info">
                  <span className="chip-list">
                    {balls.map(b => { const it = ballItem(b); return it && <Link key={b} to={`/item/${it.id}`} className="poke-chip"><ItemIcon slug={b} size={24} /> {n(it.n)}</Link>; })}
                  </span>
                  <span className="calc-bar"><span style={{ width: `${c * 100}%` }} /></span>
                  <span className="muted small">{c === 1 ? t('catch.sure') : t('catch.average', { n: num(1 / c, 1) })}</span>
                </span>
              </li>
            ))}
          </ol>
        </Section>
      </div>
      <p className="muted small">{t('catch.note')} <a href="https://wiki.52poke.com/wiki/%E6%8D%95%E8%8E%B7%E7%8E%87" target="_blank" rel="noreferrer">52poké Wiki</a> (<a href="https://creativecommons.org/licenses/by-nc-sa/3.0/" target="_blank" rel="noreferrer">CC BY-NC-SA 3.0</a>).</p>
    </div>
  );
}
