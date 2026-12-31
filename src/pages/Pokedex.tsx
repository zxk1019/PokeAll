import { useEffect, useMemo, useState } from 'react';
import { loadJson, useDb, type Learnsets, type Pokemon } from '../lib/data';
import { useI18n, type Key } from '../lib/i18n';
import { Link, useQueryParam } from '../lib/router';
import { search } from '../lib/search';
import { useFavorites, useScanned } from '../lib/storage';
import { defaultPokemon, effectiveness, total, typeSlug } from '../lib/pokemon';
import { Page } from '../components/Hero';
import { Chips, PokemonCard, Status, Types, useGradual } from '../components/ui';
import { SearchBox } from '../components/SearchBox';

const MAX_MOVES = 4;
const SORTS = ['num', 'name', 'total', '0', '1', '2', '3', '4', '5'];

export function Pokedex() {
  const { data: db, error } = useDb();
  const { t, n, lang } = useI18n();
  const { favs } = useFavorites();
  const { scanned } = useScanned();
  const [q, setQ] = useQueryParam('q');
  const [gen, setGen] = useQueryParam('gen');
  const [typeParam, setTypes] = useQueryParam('type');
  const [sort, setSort] = useQueryParam('sort', 'num');
  const [forms, setForms] = useQueryParam('forms');
  const [onlyFavs, setOnlyFavs] = useQueryParam('favs');
  const [onlyScanned, setOnlyScanned] = useQueryParam('scanned');
  const [cat, setCat] = useQueryParam('cat');

  // Busqueda avanzada: habilidad, movimientos que aprende (todos) y minimo de cada estadistica (la 7.a es el total)
  const [ability, setAbility] = useQueryParam('ability');
  const [movesParam, setMoves] = useQueryParam('moves');
  const [minParam, setMin] = useQueryParam('min');
  const moves = movesParam ? movesParam.split(',').map(Number) : [];
  const mins = minParam.split(',').map(Number);
  const advanced = !!(ability || movesParam || minParam);
  const [openAdv, setOpenAdv] = useState(advanced);
  // La lista de movimientos de cada Pokemon pesa bastante: solo se descarga si se filtra por ellos
  const [learnsets, setLearnsets] = useState<Learnsets | null>(null);
  const [learnError, setLearnError] = useState<string | null>(null);
  useEffect(() => {
    if (movesParam) loadJson<Learnsets>('learnsets').then(setLearnsets, e => setLearnError(String(e?.message ?? e)));
  }, [movesParam]);

  const types = typeParam ? typeParam.split(',').map(Number) : [];

  const list = useMemo(() => {
    if (!db) return [];
    let ids: Set<number> | null = null;
    if (q.trim()) ids = new Set(search(db.search, q, { kinds: ['p'], limit: 5000 }).map(e => e.id));
    const out = db.pokemonList.filter(p => {
      if (!forms && !p.def) return false;
      if (ids && !ids.has(p.id)) return false;
      if (gen && p.gen !== Number(gen)) return false;
      if (types.length && !types.every(tid => p.t.includes(tid))) return false;
      if (onlyFavs && !favs.includes(p.id)) return false;
      if (onlyScanned && !scanned.includes(p.sp)) return false;
      if (ability && !p.ab.some(([a]) => a === Number(ability))) return false;
      if (mins.some((v, i) => v && (i === 6 ? total(p) : p.s[i]) < v)) return false;
      if (moves.length) {
        const learns = (learnsets?.[p.id] ?? learnsets?.[defaultPokemon(db, p.sp)!.id])?.m;
        if (!learns || !moves.every(id => learns.some(l => l[0] === id))) return false;
      }
      if (cat) {
        const s = db.species.get(p.sp)!;
        if (cat === 'leg' && !s.leg) return false;
        if (cat === 'myth' && !s.myth) return false;
        if (cat === 'baby' && !s.baby) return false;
        if (cat === 'normal' && (s.leg || s.myth || s.baby)) return false;
      }
      return true;
    });
    const collator = new Intl.Collator(lang === 'zh' ? 'zh-Hans-u-co-pinyin' : lang);
    const cmp: Record<string, (a: Pokemon, b: Pokemon) => number> = {
      num: (a, b) => a.sp - b.sp || a.id - b.id,
      name: (a, b) => collator.compare(n(a.n), n(b.n)),
      total: (a, b) => total(b) - total(a) || a.sp - b.sp,
    };
    const statIdx = Number(sort);
    const sorter = cmp[sort] ?? (Number.isInteger(statIdx) ? (a: Pokemon, b: Pokemon) => b.s[statIdx] - a.s[statIdx] || a.sp - b.sp : cmp.num);
    return out.sort(sorter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, q, gen, typeParam, sort, forms, onlyFavs, onlyScanned, cat, favs.join(','), scanned.join(','), lang, ability, movesParam, minParam, learnsets]);

  const shown = useGradual(list);
  const cards = useMemo(() => shown.map(p => <PokemonCard key={p.id} p={p} showFav />), [shown]);

  if (!db) return <Status error={error} />;

  const toggleType = (id: number) => {
    let next = types.includes(id) ? types.filter(x => x !== id) : [...types, id];
    if (next.length > 2) next = next.slice(-2);
    setTypes(next.join(','));
  };
  const hasFilters = q || gen || typeParam || forms || onlyFavs || onlyScanned || cat || advanced;
  const setStat = (i: number, v: string) => {
    const next = Array.from({ length: 7 }, (_, j) => (j === i ? Number(v) || 0 : mins[j] || 0));
    setMin(next.some(Boolean) ? next.join(',') : '');
  };

  return (
    <Page title={t('nav.pokedex')} mon={479} tone={types.length ? `t-${typeSlug(types[0])}` : undefined} head={
      <div className="filters">
        <input type="search" className="input" value={q} onChange={e => setQ(e.target.value)} placeholder={t('dex.filter')} aria-label={t('dex.filter')} />

        <div className="filter-row">
          <span className="filter-label">{t('dex.gen')}</span>
          <Chips
            label={t('dex.gen')}
            value={gen}
            onChange={setGen}
            options={[{ value: '', label: t('all') }, ...db.meta.generations.map(g => ({ value: String(g.id), label: <>{g.id}<span className="chip-sub"> {n(g.region)}</span></> }))]}
          />
        </div>

        <div className="filter-row">
          <span className="filter-label">{t('dex.type')}</span>
          <div className="chips" role="group" aria-label={t('dex.type')}>
            {db.meta.types.map(ty => (
              <button key={ty.id} className={`chip type-chip t-${typeSlug(ty.id)}` + (types.includes(ty.id) ? ' active' : '')} aria-pressed={types.includes(ty.id)} onClick={() => toggleType(ty.id)}>
                {n(ty.n)}
              </button>
            ))}
          </div>
        </div>

      </div>
    }>
      <div className="filters more">
        <div className="filter-row">
          <span className="filter-label">{t('dex.category')}</span>
          <Chips
            label={t('dex.category')}
            value={cat}
            onChange={setCat}
            options={[
              { value: '', label: t('all') },
              { value: 'normal', label: t('cat.normal') },
              { value: 'leg', label: t('cat.legendary') },
              { value: 'myth', label: t('cat.mythical') },
              { value: 'baby', label: t('cat.baby') },
            ]}
          />
        </div>

        <details className="advanced" open={openAdv} onToggle={e => setOpenAdv(e.currentTarget.open)}>
          <summary>{t('adv.title')}</summary>
          <div className="filter-row">
            <span className="filter-label">{t('kind.a')}</span>
            <div className="adv-pick">
              {ability
                ? <button className="chip active" onClick={() => setAbility('')} aria-label={`${t('cmp.remove')}: ${n(db.abilities.get(Number(ability))?.n)}`}>{n(db.abilities.get(Number(ability))?.n)} ✕</button>
                : <SearchBox kinds={['a']} placeholder={t('adv.ability')} onPick={e => setAbility(String(e.id))} />}
            </div>
          </div>
          <div className="filter-row">
            <span className="filter-label">{t('adv.learns')}</span>
            <div className="adv-pick">
              {moves.map(id => (
                <button key={id} className="chip active" onClick={() => setMoves(moves.filter(x => x !== id).join(','))} aria-label={`${t('cmp.remove')}: ${n(db.moves.get(id)?.n)}`}>{n(db.moves.get(id)?.n)} ✕</button>
              ))}
              {moves.length < MAX_MOVES && <SearchBox kinds={['m']} placeholder={t('adv.move')} onPick={e => { if (!moves.includes(e.id)) setMoves([...moves, e.id].join(',')); }} />}
              {moves.length > 0 && <span className="muted small">{t('mv.learnersNote')}</span>}
            </div>
          </div>
          <div className="filter-row">
            <span className="filter-label">{t('adv.min')}</span>
            <div className="adv-stats">
              {[0, 1, 2, 3, 4, 5, 6].map(i => (
                <label key={i}>{i === 6 ? t('pk.total') : t(`stat.${i}` as Key)}
                  <input type="number" className="input" min={0} max={i === 6 ? 1125 : 255} value={mins[i] || ''} placeholder="0" onChange={e => setStat(i, e.target.value)} />
                </label>
              ))}
            </div>
          </div>
        </details>

        <div className="filter-row wrap">
          <label className="select-label">
            {t('dex.sort')}{' '}
            <select value={sort} onChange={e => setSort(e.target.value)}>
              {SORTS.map(s => (
                <option key={s} value={s}>{/^\d$/.test(s) ? t(`stat.${s}` as Key) : t(`sort.${s === 'num' ? 'number' : s}` as Key)}</option>
              ))}
            </select>
          </label>
          <label className="check"><input type="checkbox" checked={!!forms} onChange={e => setForms(e.target.checked ? '1' : '')} /> {t('dex.showForms')}</label>
          <label className="check"><input type="checkbox" checked={!!onlyFavs} onChange={e => setOnlyFavs(e.target.checked ? '1' : '')} /> ★ {t('dex.onlyFavs')}</label>
          <label className="check"><input type="checkbox" checked={!!onlyScanned} onChange={e => setOnlyScanned(e.target.checked ? '1' : '')} /> 📷 {t('dex.onlyScanned')}</label>
          {hasFilters && <Link className="link-btn" to="/pokedex">{t('clear')}</Link>}
        </div>
      </div>

      {(movesParam && !learnsets) || (q.trim() && !db.search.length) ? <Status error={learnError ?? error} /> : <>
      <p className="muted count">{t('dex.count', { n: list.length })}</p>
      {types.length > 0 && (
        <p className="against">{t('dex.against', { x: types.map(id => n(db.meta.types[id - 1].n)).join(' / ') })} <Types ids={db.meta.types.filter(a => effectiveness(db.meta, a.id, types) > 1).map(a => a.id)} /></p>
      )}
      {list.length === 0 ? <p className="empty">{t('dex.empty')}</p> : (
        <div className="poke-grid">
          {cards}
        </div>
      )}
      </>}
    </Page>
  );
}
