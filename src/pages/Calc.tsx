// Calculadora de daño: los cálculos los hace @smogon/calc (la de Pokémon Showdown), con las reglas de la 9.ª generación.
// Muestra el daño de los movimientos de cada lado contra el otro, en los dos sentidos.
import { useState } from 'react';
import { useDb, type Db, type Move } from '../lib/data';
import { useI18n } from '../lib/i18n';
import { Link } from '../lib/router';
import { useStored, useTeam, type PokeSet } from '../lib/storage';
import { moveName, speciesName, toCalcPokemon, useCalc, withDefaults, type Calc } from '../lib/calc';
import { toneStyle, typeSlug } from '../lib/pokemon';
import { Page } from '../components/Hero';
import { Name, Section, Status, Thumb, Types } from '../components/ui';
import { SearchBox } from '../components/SearchBox';
import { SetEditor } from '../components/SetEditor';

interface Side { id?: number; set: PokeSet; tera: boolean; status: string; boosts: number[]; reflect: boolean; light: boolean; veil: boolean }
interface State { a: Side; b: Side; doubles: boolean; weather: string; terrain: string; crit: boolean }
const emptySide: Side = { set: {}, tera: false, status: '', boosts: [0, 0, 0, 0, 0], reflect: false, light: false, veil: false };
const INITIAL: State = { a: emptySide, b: emptySide, doubles: false, weather: '', terrain: '', crit: false };

const WEATHERS = ['Sun', 'Rain', 'Sand', 'Snow'] as const;
// Los campos y las pantallas se llaman como el movimiento que los crea
const TERRAINS = [['Electric', 'electric-terrain'], ['Grassy', 'grassy-terrain'], ['Psychic', 'psychic-terrain'], ['Misty', 'misty-terrain']] as const;
const SCREENS = [['reflect', 'reflect'], ['light', 'light-screen'], ['veil', 'aurora-veil']] as const;
const STATUSES = ['brn', 'par', 'psn', 'tox', 'slp', 'frz'] as const;
const STAGES = [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];

const moveSlugName = (db: Db, slug: string) => db.moveList.find(m => m.slug === slug)?.n;

export function CalcPage() {
  const { data: db, error } = useDb();
  const { data: lib, error: libError } = useCalc();
  const { t, n } = useI18n();
  const [saved, setState] = useStored<State>('calc', INITIAL);
  if (!db) return <Status error={error} />;
  // Ya se puede elegir Pokemon mientras llegan la calculadora, los objetos y los movimientos
  const calc = db.items.size ? lib : null;
  const loadError = error ?? libError;
  const state = { ...INITIAL, ...saved };
  const upd = (patch: Partial<State>) => setState({ ...state, ...patch });

  return (
    <Page title={t('calc.title')} mon={state.a.id ?? 448} back="/tools" hint={t('calc.hint')}>
      {/* Resultados arriba, como en Showdown: se ven sin bajar hasta el final de los formularios */}
      {calc && <Results calc={calc} state={state} atk={state.a} def={state.b} />}
      {calc && <Results calc={calc} state={state} atk={state.b} def={state.a} />}

      <div className="calc-grid">
        <SideCard calc={calc} error={loadError} label={t('calc.side1')} value={state.a} onChange={a => upd({ a })} />
        <SideCard calc={calc} error={loadError} label={t('calc.side2')} value={state.b} onChange={b => upd({ b })} />
      </div>
      <div className="actions">
        <button className="btn" onClick={() => upd({ a: state.b, b: state.a })}>⇄ {t('calc.swap')}</button>
        <Link to="/speed" className="btn">⚡ {t('speed.title')}</Link>
      </div>

      <Section title={t('calc.field')}>
        <div className="calc-opts">
          <label className="check"><input type="checkbox" checked={state.doubles} onChange={e => upd({ doubles: e.target.checked })} /> {t('calc.doubles')}</label>
          <label className="check"><input type="checkbox" checked={state.crit} onChange={e => upd({ crit: e.target.checked })} /> {t('calc.crit')}</label>
          <label>{t('calc.weather')}
            <select value={state.weather} onChange={e => upd({ weather: e.target.value })}>
              <option value="">—</option>
              {WEATHERS.map(w => <option key={w} value={w}>{t(`weather.${w}`)}</option>)}
            </select>
          </label>
          <label>{t('calc.terrain')}
            <select value={state.terrain} onChange={e => upd({ terrain: e.target.value })}>
              <option value="">—</option>
              {TERRAINS.map(([v, slug]) => <option key={v} value={v}>{n(moveSlugName(db, slug))}</option>)}
            </select>
          </label>
        </div>
      </Section>
    </Page>
  );
}

function SideCard({ calc, error, label, value, onChange }: { calc: Calc | null; error: string | null; label: string; value: Side; onChange: (s: Side) => void }) {
  const { data: db } = useDb();
  const { t, n } = useI18n();
  const { team, sets } = useTeam();
  if (!db) return null;
  const p = value.id ? db.pokemon.get(value.id) : undefined;
  const set = (patch: Partial<Side>) => onChange({ ...value, ...patch });
  const statName = (i: number) => t(`stat.${i}` as 'stat.0');

  return (
    <section className="slab calc-side" style={toneStyle(p)}>
      <h2>{label}</h2>
      <SearchBox kinds={['p']} placeholder={t('calc.pick')} onPick={e => set({ id: e.id, set: {}, tera: false })} />
      {team.length > 0 && (
        <div className="calc-team">
          <span className="muted small">{t('calc.fromTeam')}</span>
          {team.map((id, i) => (
            <button key={i} className="btn icon-btn" title={n(db.pokemon.get(id)?.n)} onClick={() => set({ id, set: sets[i], tera: false })}>
              <Thumb id={id} size={44} />
            </button>
          ))}
        </div>
      )}
      {p && (
        <>
          <div className="calc-mon">
            <Thumb id={p.id} size={170} />
            <div><strong><Name text={n(p.n)} /></strong><Types ids={p.t} /></div>
          </div>
          {!calc ? <Status error={error} /> : speciesName(calc, db, p) === null ? <p className="note">{t('set.unsupported')}</p> : (
            <>
              <SetEditor key={p.id} calc={calc} p={p} value={value.set} onChange={s => set({ set: s })} />
              <div className="calc-opts">
                <label className="check"><input type="checkbox" checked={value.tera} onChange={e => set({ tera: e.target.checked })} /> {t('calc.teraOn')}</label>
                <label>{t('calc.status')}
                  <select value={value.status} onChange={e => set({ status: e.target.value })}>
                    <option value="">—</option>
                    {STATUSES.map(s => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
                  </select>
                </label>
              </div>
              <fieldset className="calc-boosts">
                <legend>{t('calc.boosts')}</legend>
                {[1, 2, 3, 4, 5].map(i => (
                  <label key={i}>
                    <span>{statName(i)}</span>
                    <select value={value.boosts[i - 1] ?? 0} onChange={e => { const b = [...value.boosts]; b[i - 1] = +e.target.value; set({ boosts: b }); }}>
                      {STAGES.map(v => <option key={v} value={v}>{v > 0 ? '+' + v : v}</option>)}
                    </select>
                  </label>
                ))}
              </fieldset>
              <fieldset className="calc-opts">
                <legend>{t('calc.screens')}</legend>
                {SCREENS.map(([k, slug]) => (
                  <label key={k} className="check"><input type="checkbox" checked={value[k]} onChange={e => set({ [k]: e.target.checked })} /> {n(moveSlugName(db, slug))}</label>
                ))}
              </fieldset>
            </>
          )}
        </>
      )}
    </section>
  );
}

function Results({ calc, state, atk, def }: { calc: Calc; state: State; atk: Side; def: Side }) {
  const { data: db } = useDb();
  const { t, n } = useI18n();
  const [copied, setCopied] = useState<number | null>(null);
  const pa = atk.id ? db?.pokemon.get(atk.id) : undefined;
  const pd = def.id ? db?.pokemon.get(def.id) : undefined;
  if (!db || !pa || !pd) return null;
  const A = toCalcPokemon(calc, db, pa, atk.set, atk);
  const D = toCalcPokemon(calc, db, pd, def.set, def);
  if (!A || !D) return null; // la tarjeta del lado ya avisa de que esa forma no está

  const gen = calc.Generations.get(9);
  const field = new calc.Field({
    gameType: state.doubles ? 'Doubles' : 'Singles',
    weather: (state.weather || undefined) as never,
    terrain: (state.terrain || undefined) as never,
    defenderSide: { isReflect: def.reflect, isLightScreen: def.light, isAuroraVeil: def.veil },
  });
  // Los movimientos de estado no hacen daño
  const moves = withDefaults(pa, atk.set).moves.map(id => db.moves.get(id)).filter((m): m is Move => m !== undefined && m.c !== 1);
  const rows = moves.map((m): { m: Move; lo?: number; hi?: number; hp?: number; ko?: { chance?: number; n: number }; desc?: string } => {
    const name = moveName(calc, m);
    if (!name) return { m };
    try {
      const r = calc.calculate(gen, A, D, new calc.Move(gen, name, { isCrit: state.crit }), field);
      const [lo, hi] = r.range();
      let ko: { chance?: number; n: number } | undefined;
      let desc = '';
      try { ko = r.kochance(false); } catch { /* sin daño */ }
      try { desc = r.desc(); } catch { /* sin daño */ }
      return { m, lo, hi, hp: r.defender.maxHP(), ko, desc };
    } catch { return { m }; }
  });

  const pct = (x: number, hp: number) => (Math.floor(x * 1000 / hp) / 10).toFixed(1); // redondea hacia abajo, como Showdown
  const koText = (ko?: { chance?: number; n: number }) => {
    if (!ko?.n || !ko.chance) return '';
    const sure = ko.chance >= 1;
    if (ko.n === 1) return sure ? t('calc.ohkoSure') : t('calc.ohkoChance', { c: (ko.chance * 100).toFixed(1) });
    return sure ? t('calc.koSure', { n: ko.n }) : t('calc.koChance', { n: ko.n, c: (ko.chance * 100).toFixed(1) });
  };
  const copy = async (i: number, text: string) => {
    try { await navigator.clipboard.writeText(text); setCopied(i); setTimeout(() => setCopied(null), 1500); } catch { /* sin portapapeles */ }
  };

  return (
    <Section title={<>{n(pa.n)} → {n(pd.n)}</>}>
      {!rows.length && <p className="muted">{t('calc.noMoves')}</p>}
      <div className="calc-results">
        {rows.map((r, i) => (
          <div key={i} className="calc-row">
            <span className="calc-move"><span className={`type-dot t-${typeSlug(r.m.t)}`} aria-hidden /> {n(r.m.n)}</span>
            {r.hp === undefined || r.lo === undefined || r.hi === undefined ? <span className="muted">{t('calc.notSupported')}</span> : r.hi === 0 ? <span className="muted">{t('calc.noDamage')}</span> : (
              <>
                <span className="calc-pct">{pct(r.lo, r.hp)} – {pct(r.hi, r.hp)}%</span>
                <span className="calc-bar" aria-hidden><span className="maybe" style={{ width: Math.min(100, r.hi / r.hp * 100) + '%' }} /><span style={{ width: Math.min(100, r.lo / r.hp * 100) + '%' }} /></span>
                <span className="muted small">{r.lo}–{r.hi} / {r.hp} HP</span>
                <span className="calc-ko">
                  {koText(r.ko)}
                  {r.desc && <button className="copy-btn" title={r.desc} aria-label={t('calc.copyDesc')} onClick={() => copy(i, r.desc!)}>{copied === i ? '✓' : '⧉'}</button>}
                </span>
              </>
            )}
          </div>
        ))}
      </div>
    </Section>
  );
}
