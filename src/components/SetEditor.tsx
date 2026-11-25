// Formulario para la configuración de combate de un Pokémon (equipo y calculadora de daño).
import { useMemo } from 'react';
import { useDb, useLearnsets, type L, type Pokemon } from '../lib/data';
import { useI18n } from '../lib/i18n';
import type { PokeSet } from '../lib/storage';
import { STELLAR, STELLAR_NAME, holdableItems, learnable, toCalcPokemon, withDefaults, type Calc, STAT_KEYS } from '../lib/calc';

const MAX_EV = 252;
const MAX_TOTAL = 510;

export function SetEditor({ calc, p, value, onChange }: { calc: Calc; p: Pokemon; value: PokeSet | undefined; onChange: (s: PokeSet) => void }) {
  const { data: db } = useDb();
  const { data: learnsets } = useLearnsets();
  const { t, n, lang } = useI18n();
  const collator = useMemo(() => new Intl.Collator(lang === 'zh' ? 'zh-Hans-u-co-pinyin' : lang), [lang]);
  const items = useMemo(() => (db ? holdableItems(calc, db) : []), [calc, db]);
  const moves = useMemo(() => (db ? learnable(db, learnsets, p).filter(m => m.n[lang] || m.n.en) : []), [db, learnsets, p, lang]);
  if (!db) return null;

  const s = withDefaults(p, value);
  const set = (patch: PokeSet) => onChange({ ...value, ...patch });
  const byName = <T extends { n: L }>(list: T[]) => [...list].sort((a, b) => collator.compare(n(a.n), n(b.n)));
  const total = s.evs.reduce((a, b) => a + b, 0);
  const setEv = (i: number, v: number) => {
    const evs = [...s.evs];
    // No deja pasar de 252 por estadística ni de 510 en total
    evs[i] = Math.max(0, Math.min(MAX_EV, MAX_TOTAL - (total - s.evs[i]), Math.round(v) || 0));
    set({ evs });
  };
  const setMove = (i: number, id: number) => {
    const ms = [...s.moves];
    ms[i] = id;
    set({ moves: ms });
  };
  const stats = toCalcPokemon(calc, db, p, value)?.stats;
  const statName = (i: number) => t(`stat.${i}` as 'stat.0');

  return (
    <div className="set-form">
      <label>{t('set.level')}
        <input type="number" min={1} max={100} value={s.level} onChange={e => set({ level: Math.max(1, Math.min(100, +e.target.value || 1)) })} />
      </label>
      <label>{t('set.ability')}
        <select value={s.ability ?? ''} onChange={e => set({ ability: +e.target.value })}>
          {p.ab.map(([id, hidden]) => <option key={id} value={id}>{n(db.abilities.get(id)?.n)}{hidden ? ` (${t('pk.hidden')})` : ''}</option>)}
        </select>
      </label>
      <label>{t('set.item')}
        <select value={s.item ?? ''} onChange={e => set({ item: +e.target.value || undefined })}>
          <option value="">—</option>
          {byName(items).map(i => <option key={i.id} value={i.id}>{n(i.n)}</option>)}
        </select>
      </label>
      <label>{t('set.tera')}
        <select value={s.tera} onChange={e => set({ tera: +e.target.value })}>
          {db.meta.types.map(ty => <option key={ty.id} value={ty.id}>{n(ty.n)}</option>)}
          <option value={STELLAR}>{STELLAR_NAME[lang]}</option>
        </select>
      </label>
      <label>{t('set.nature')}
        <select value={s.nature ?? ''} onChange={e => set({ nature: +e.target.value || undefined })}>
          <option value="">—</option>
          {db.meta.natures.map(x => (
            <option key={x.id} value={x.id}>{n(x.n)}{x.up !== x.down ? ` (+${statName(x.up - 1)} −${statName(x.down - 1)})` : ''}</option>
          ))}
        </select>
      </label>

      <fieldset className="set-evs">
        <legend>{t('set.evs')} <span className="muted small">{t('set.evsLeft', { x: MAX_TOTAL - total })}</span></legend>
        {STAT_KEYS.map((k, i) => (
          <label key={k}>
            <span>{statName(i)}</span>
            <input type="number" min={0} max={MAX_EV} step={4} value={s.evs[i]} onChange={e => setEv(i, +e.target.value)} />
            {stats && <span className="set-stat" title={t('set.finalStat')}>{stats[k]}</span>}
          </label>
        ))}
      </fieldset>

      <fieldset className="set-moves">
        <legend>{t('set.moves')}</legend>
        {[0, 1, 2, 3].map(i => (
          <select key={i} value={s.moves[i] ?? ''} aria-label={`${t('set.moves')} ${i + 1}`} onChange={e => setMove(i, +e.target.value)}>
            <option value="">—</option>
            {byName(moves).map(m => <option key={m.id} value={m.id}>{n(m.n)}</option>)}
          </select>
        ))}
      </fieldset>
    </div>
  );
}
