import { useMemo, type CSSProperties } from 'react';
import { useDb, type Db, type Item } from '../lib/data';
import { useI18n } from '../lib/i18n';
import { Link, useQueryParam } from '../lib/router';
import { search } from '../lib/search';
import { defaultPokemon } from '../lib/pokemon';
import { Cover, Page } from '../components/Hero';
import { Desc, ItemIcon, Name, PokemonChip, Section, Status, TypeBadge, useGradual } from '../components/ui';
import { MoveClass } from '../components/Learnset';

/** Cada categoria de objetos tiene su color */
/** Las MT no traen texto propio: en el juego enseñan el del movimiento */
const textOf = (db: Db, it: Item) => ({ ...db.moves.get(it.tm ?? 0)?.d, ...it.d });
const catTone = (cat: number) => ({ '--h': Math.round(cat * 137.5) % 360, '--c': 0.1 }) as CSSProperties;

export function ItemsPage() {
  const { data: db, error } = useDb();
  const { t, n } = useI18n();
  const [q, setQ] = useQueryParam('q');
  const [pocket, setPocket] = useQueryParam('pocket');
  const [cat, setCat] = useQueryParam('cat');

  const list = useMemo(() => {
    if (!db) return [];
    const ids = q.trim() ? new Set(search(db.search, q, { kinds: ['i'], limit: 5000 }).map(e => e.id)) : null;
    return db.itemList.filter(it => {
      const c = db.meta.itemCats[it.cat];
      if (pocket && String(c?.pocket) !== pocket) return false;
      if (cat && String(it.cat) !== cat) return false;
      if (ids && !ids.has(it.id)) return false;
      return true;
    });
  }, [db, q, pocket, cat]);

  const shown = useGradual(list);
  const tiles = useMemo(() => db && shown.map(it => (
    <Link key={it.id} to={`/item/${it.id}`} className="tile item-tile" style={catTone(it.cat)}>
      <ItemIcon slug={it.slug} size={90} />
      <strong><Name text={n(it.n)} /></strong>
      <span className="clamp">{(!it.tm || db.moves.size > 0) && n(textOf(db, it))}</span>
    </Link>
  )), [db, shown, n]);

  if (!db) return <Status error={error} />;

  const cats = Object.entries(db.meta.itemCats)
    .filter(([, c]) => !pocket || String(c.pocket) === pocket)
    .sort((a, b) => n(a[1].n).localeCompare(n(b[1].n)));

  return (
    <Page title={t('nav.items')} mon={52} head={
      <div className="filters">
        <input type="search" className="input" value={q} onChange={e => setQ(e.target.value)} placeholder={t('items.filter')} aria-label={t('items.filter')} />
        <div className="filter-row wrap">
          <label className="select-label">
            {t('item.pocket')}{' '}
            <select value={pocket} onChange={e => { setPocket(e.target.value); setCat(''); }}>
              <option value="">{t('items.allPockets')}</option>
              {Object.entries(db.meta.pockets).map(([id, name]) => <option key={id} value={id}>{n(name)}</option>)}
            </select>
          </label>
          <label className="select-label">
            {t('item.category')}{' '}
            <select value={cat} onChange={e => setCat(e.target.value)}>
              <option value="">{t('items.allCats')}</option>
              {cats.map(([id, c]) => <option key={id} value={id}>{n(c.n)}</option>)}
            </select>
          </label>
          {(q || pocket || cat) && <Link className="link-btn" to="/items">{t('clear')}</Link>}
        </div>
      </div>
    }>
      {q.trim() && !db.search.length ? <Status error={error} /> : <p className="muted count">{t('items.count', { n: list.length })}</p>}
      <div className="item-grid">
        {tiles}
      </div>
    </Page>
  );
}

export function ItemPage({ id }: { id: number }) {
  const { data: db, error } = useDb();
  const { t, n } = useI18n();
  if (!db) return <Status error={error} />;
  const it = db.items.get(id);
  if (!it) return <div className="page narrow center"><p>{t('item.notFound')}</p><Link to="/items" className="btn">{t('nav.items')}</Link></div>;
  const cat = db.meta.itemCats[it.cat];
  const move = it.tm ? db.moves.get(it.tm) : undefined;

  return (
    <div className="toned" style={catTone(it.cat)}>
      <Cover name={n(it.n)} art={<ItemIcon slug={it.slug} size={300} />}
        crumb={<><Link to="/items">{t('nav.items')}</Link> / <Link to={`/items?cat=${it.cat}`}>{n(cat?.n)}</Link></>}
        side={
          <dl className="cover-nums">
            {it.cost > 0 && <div><dd>₽{it.cost.toLocaleString()}</dd><dt>{t('item.price')}</dt></div>}
            {it.fling != null && <div><dd>{it.fling}</dd><dt>{t('item.fling')}</dt></div>}
            <div><dd>{n(db.meta.pockets[cat?.pocket ?? 0])}</dd><dt>{t('item.pocket')}</dt></div>
          </dl>
        } />
      <div className="page">
      <Section title={t('col.description')}>
        <Desc text={textOf(db, it)} src={move ? { ...move.src, ...it.src } : it.src} />
      </Section>

      {move && (
        <Section title={t('item.teaches')}>
          <Link to={`/move/${move.id}`} className="row-link">
            <span className="row-main">
              <span className="row-title"><Name text={n(move.n)} /></span>
              <span className="row-sub">{n(move.d)}</span>
            </span>
            <TypeBadge id={move.t} small link={false} />
            <MoveClass c={move.c} />
          </Link>
        </Section>
      )}

      {it.evo && (
        <Section title={t('item.evolves')}>
          <div className="chip-list">
            {it.evo.map(sid => { const p = defaultPokemon(db, sid); return p ? <PokemonChip key={sid} p={p} /> : null; })}
          </div>
        </Section>
      )}

      {it.held && (
        <Section title={t('item.heldBy')}>
          <div className="chip-list">
            {it.held.map(pid => { const p = db.pokemon.get(pid); return p ? <PokemonChip key={pid} p={p} /> : null; })}
          </div>
        </Section>
      )}
      </div>
    </div>
  );
}
