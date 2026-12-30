// Tabla de velocidades: la velocidad final de cada Pokemon y, si eliges el tuyo, a quien le ganas.
import { useMemo, useState } from 'react';
import { useDb, type Pokemon } from '../lib/data';
import { useI18n } from '../lib/i18n';
import { Link } from '../lib/router';
import { toneStyle } from '../lib/pokemon';
import { useTeam } from '../lib/storage';
import { Page } from '../components/Hero';
import { Chips, Name, Section, Status, Thumb } from '../components/ui';
import { SearchBox } from '../components/SearchBox';
import { NumberInput } from '../components/SetEditor';

const SPE = 5;
const PAGE = 100;
type Nature = '1' | '0' | '-1';

/** Formula de una estadistica (menos los PS) desde la 3.a generacion. nature: +1 la sube un 10%, -1 la baja */
const finalStat = (base: number, iv: number, ev: number, nature: number, level: number) =>
  Math.floor((Math.floor(((2 * base + iv + Math.floor(ev / 4)) * level) / 100) + 5) * (10 + nature) / 10);

// Columnas de la tabla: [texto, IV, EV, naturaleza, con Pañuelo Eleccion]
const COLS = [
  ['speed.min', 0, 0, -1, false],
  ['speed.none', 31, 0, 0, false],
  ['speed.neutral', 31, 252, 0, false],
  ['speed.max', 31, 252, 1, false],
  ['speed.scarf', 31, 252, 1, true],
] as const;

export function SpeedPage() {
  const { data: db, error } = useDb();
  const { t, n } = useI18n();
  const { team, sets } = useTeam();
  const [level, setLevel] = useState<50 | 100>(50);
  const [onlyFinal, setOnlyFinal] = useState(true);
  const [slowFirst, setSlowFirst] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [mine, setMine] = useState<number | null>(null);
  const [ev, setEv] = useState(252);
  const [nature, setNature] = useState<Nature>('1');
  const [stage, setStage] = useState(0);
  const [scarf, setScarf] = useState(false);
  const [tailwind, setTailwind] = useState(false);
  const [para, setPara] = useState(false);

  const list = useMemo(() => {
    if (!db) return [];
    const evolves = new Set(db.speciesList.map(s => s.from));
    const seen = new Set<string>();
    return db.pokemonList
      .filter(p => !p.gmax && !/totem|starter/.test(p.slug) && !(onlyFinal && evolves.has(p.sp)))
      .sort((a, b) => (slowFirst ? a.s[SPE] - b.s[SPE] : b.s[SPE] - a.s[SPE]) || a.sp - b.sp || b.def - a.def)
      // Las formas con la misma velocidad que otra de su especie sobran
      .filter(p => { const k = `${p.sp}-${p.s[SPE]}`; return !seen.has(k) && seen.add(k); });
  }, [db, onlyFinal, slowFirst]);

  if (!db) return <Status error={error} />;
  const speeds = (p: Pokemon) => COLS.map(([, iv, e, nat, sc]) => {
    const v = finalStat(p.s[SPE], iv, e, nat, level);
    return sc ? Math.floor(v * 1.5) : v;
  });

  const me = mine ? db.pokemon.get(mine) : undefined;
  let my = 0;
  if (me) {
    my = finalStat(me.s[SPE], 31, ev, Number(nature), level);
    my = Math.floor(stage >= 0 ? (my * (2 + stage)) / 2 : (my * 2) / (2 - stage));
    if (scarf) my = Math.floor(my * 1.5);
    if (tailwind) my *= 2;
    if (para) my = Math.floor(my / 2);
  }
  const cls = (v: number) => (!me ? '' : my > v ? ' faster' : my === v ? ' tie' : ' slower');
  const beaten = me ? COLS.map((_, i) => list.filter(p => my > speeds(p)[i]).length) : [];
  const pick = (id: number) => setMine(id);
  const fromTeam = (i: number) => {
    const s = sets[i];
    const nat = db.meta.natures.find(x => x.id === s.nature);
    pick(team[i]);
    setEv(s.evs?.[SPE] ?? 0);
    // En los datos las estadisticas de las naturalezas van de 1 (PS) a 6 (velocidad)
    setNature(nat && nat.up !== nat.down ? (nat.up === SPE + 1 ? '1' : nat.down === SPE + 1 ? '-1' : '0') : '0');
    setScarf(db.items.get(s.item ?? 0)?.slug === 'choice-scarf');
  };
  const item = db.itemList.find(i => i.slug === 'choice-scarf');
  const wind = db.moveList.find(m => m.slug === 'tailwind');

  return (
    <Page title={t('speed.title')} mon={mine ?? 291} back="/tools" hint={t('speed.hint')}>
      <Section title={t('speed.mine')}>
        <SearchBox kinds={['p']} placeholder={t('calc.pick')} onPick={e => pick(e.id)} />
        {team.length > 0 && (
          <div className="calc-team">
            <span className="muted small">{t('calc.fromTeam')}</span>
            {team.map((id, i) => (
              <button key={i} className="btn icon-btn" title={n(db.pokemon.get(id)?.n)} disabled={!db.moves.size} onClick={() => fromTeam(i)}><Thumb id={id} size={44} /></button>
            ))}
          </div>
        )}
        {me && (
          <>
            <div className="calc-mon">
              <Thumb id={me.id} size={130} />
              <div>
                <strong><Name text={n(me.n)} /></strong>
                <span className="speed-mine">{my}</span> <span className="muted">{t('stat.5')}</span>
              </div>
            </div>
            <div className="calc-opts">
              <label>{t('set.evs')}<NumberInput value={ev} min={0} max={252} step={4} onChange={setEv} /></label>
              <label>{t('set.nature')}
                <select value={nature} onChange={e => setNature(e.target.value as Nature)}>
                  <option value="1">+10%</option><option value="0">—</option><option value="-1">-10%</option>
                </select>
              </label>
              <label>{t('calc.boosts')}
                <select value={stage} onChange={e => setStage(Number(e.target.value))}>
                  {[6, 5, 4, 3, 2, 1, 0, -1, -2, -3, -4, -5, -6].map(s => <option key={s} value={s}>{s > 0 ? '+' + s : s}</option>)}
                </select>
              </label>
              <label className="check"><input type="checkbox" checked={scarf} onChange={e => setScarf(e.target.checked)} /> {n(item?.n)}</label>
              <label className="check"><input type="checkbox" checked={tailwind} onChange={e => setTailwind(e.target.checked)} /> {n(wind?.n)}</label>
              <label className="check"><input type="checkbox" checked={para} onChange={e => setPara(e.target.checked)} /> {t('status.par')}</label>
            </div>
            <p>{t('speed.beats', { none: beaten[1], max: beaten[3], scarf: beaten[4], total: list.length })}</p>
            <p className="speed-legend small">
              <span className="faster">{t('speed.faster')}</span> <span className="tie">{t('speed.tie')}</span> <span className="slower">{t('speed.slower')}</span>
            </p>
          </>
        )}
      </Section>

      <div className="calc-opts">
        <Chips label={t('set.level')} value={level} onChange={setLevel} options={[{ value: 50, label: t('evo.level', { n: 50 }) }, { value: 100, label: t('evo.level', { n: 100 }) }]} />
        <label className="check"><input type="checkbox" checked={onlyFinal} onChange={e => setOnlyFinal(e.target.checked)} /> {t('speed.onlyFinal')}</label>
        <label className="check"><input type="checkbox" checked={slowFirst} onChange={e => setSlowFirst(e.target.checked)} /> {t('speed.slowFirst')}</label>
      </div>

      <div className="card table-wrap">
        <table className="table speed-table">
          <thead>
            <tr>
              <th>{t('col.pokemon')}</th><th>{t('speed.base')}</th>
              {COLS.map(([k]) => <th key={k} className="num" title={t(`${k}.long` as const)}>{k === 'speed.scarf' ? n(item?.n) : t(k)}</th>)}
            </tr>
          </thead>
          <tbody>
            {list.slice(0, limit).map(p => (
              <tr key={p.id} className={p.id === mine ? 'sel' : ''}>
                <td><Link to={`/pokemon/${p.id}`} className="speed-mon"><Thumb id={p.id} size={44} /> <span><Name text={n(p.n)} /></span></Link></td>
                <td className="speed-base" style={toneStyle(p)}><span style={{ width: `${p.s[SPE] / 2}%` }} /><b>{p.s[SPE]}</b></td>
                {speeds(p).map((v, i) => <td key={i} className={'num' + cls(v)}>{v}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {limit < list.length && <div className="actions"><button className="btn" onClick={() => setLimit(limit + PAGE * 2)}>{t('speed.more', { n: list.length - limit })}</button></div>}
      <ul className="muted small">{COLS.map(([k]) => <li key={k}><strong>{k === 'speed.scarf' ? n(item?.n) : t(k)}</strong>: {t(`${k}.long` as const)}</li>)}</ul>
    </Page>
  );
}
