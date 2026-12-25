import { useMemo } from 'react';
import { useDb, useLearnsets, type Move, type Pokemon } from '../lib/data';
import { useI18n, type Key } from '../lib/i18n';
import { Link, useQueryParam } from '../lib/router';
import { search } from '../lib/search';
import { showcase, typeSlug } from '../lib/pokemon';
import { Cover, Page } from '../components/Hero';
import { Artwork, Desc, NameTriple, PokemonChip, Section, Status, Types } from '../components/ui';
import { MoveClass } from '../components/Learnset';

const SORTS = ['name', 'power', 'accuracy', 'pp'] as const;

export function MovesPage() {
  const { data: db, error } = useDb();
  const { t, n, lang } = useI18n();
  const [q, setQ] = useQueryParam('q');
  const [type, setType] = useQueryParam('type');
  const [cls, setCls] = useQueryParam('class');
  const [gen, setGen] = useQueryParam('gen');
  const [sort, setSort] = useQueryParam('sort', 'name');

  const list = useMemo(() => {
    if (!db) return [];
    const ids = q.trim() ? new Set(search(db.search, q, { kinds: ['m'], limit: 5000 }).map(e => e.id)) : null;
    const collator = new Intl.Collator(lang === 'zh' ? 'zh-Hans-u-co-pinyin' : lang);
    const cmp: Record<string, (a: Move, b: Move) => number> = {
      name: (a, b) => collator.compare(n(a.n), n(b.n)),
      power: (a, b) => (b.p ?? -1) - (a.p ?? -1),
      accuracy: (a, b) => (b.a ?? 101) - (a.a ?? 101),
      pp: (a, b) => (b.pp ?? 0) - (a.pp ?? 0),
    };
    return db.moveList
      .filter(m => (!ids || ids.has(m.id)) && (!type || m.t === Number(type)) && (!cls || m.c === Number(cls)) && (!gen || m.gen === Number(gen)))
      .sort((a, b) => (cmp[sort] ?? cmp.name)(a, b) || cmp.name(a, b));
  }, [db, q, type, cls, gen, sort, lang, n]);

  if (!db) return <Status error={error} />;

  return (
    <Page title={t('nav.moves')} mon={68} tone={type ? `t-${typeSlug(Number(type))}` : undefined} head={
      <div className="filters">
        <input type="search" className="input" value={q} onChange={e => setQ(e.target.value)} placeholder={t('mv.filter')} aria-label={t('mv.filter')} />
        <div className="filter-row wrap">
          <label className="select-label">
            {t('col.type')}{' '}
            <select value={type} onChange={e => setType(e.target.value)}>
              <option value="">{t('mv.allTypes')}</option>
              {db.meta.types.map(ty => <option key={ty.id} value={ty.id}>{n(ty.n)}</option>)}
            </select>
          </label>
          <label className="select-label">
            {t('col.class')}{' '}
            <select value={cls} onChange={e => setCls(e.target.value)}>
              <option value="">{t('mv.allClasses')}</option>
              {[2, 3, 1].map(c => <option key={c} value={c}>{t(`class.${c}` as Key)}</option>)}
            </select>
          </label>
          <label className="select-label">
            {t('dex.gen')}{' '}
            <select value={gen} onChange={e => setGen(e.target.value)}>
              <option value="">{t('all')}</option>
              {db.meta.generations.map(g => <option key={g.id} value={g.id}>{g.id}</option>)}
            </select>
          </label>
          <label className="select-label">
            {t('dex.sort')}{' '}
            <select value={sort} onChange={e => setSort(e.target.value)}>
              {SORTS.map(s => <option key={s} value={s}>{t(s === 'name' ? 'col.name' : `col.${s}` as Key)}</option>)}
            </select>
          </label>
          {(q || type || cls || gen || sort !== 'name') && <a className="link-btn" href="#/moves">{t('clear')}</a>}
        </div>
      </div>
    }>
      <p className="muted count">{t('mv.count', { n: list.length })}</p>
      <div className="move-grid">
        {list.map(m => (
          <Link key={m.id} to={`/move/${m.id}`} className={`move-tile t-${typeSlug(m.t)}`}>
            <span className="move-top"><span>{n(db.meta.types[m.t - 1].n)}</span><MoveClass c={m.c} /></span>
            <strong>{n(m.n)}</strong>
            <span className="clamp">{n(m.d)}</span>
            <span className="move-nums">
              <span><b>{m.p ?? '—'}</b> {t('col.power')}</span>
              <span><b>{m.a ?? '—'}</b> {t('col.accuracy')}</span>
              <span><b>{m.pp ?? '—'}</b> {t('col.pp')}</span>
            </span>
          </Link>
        ))}
      </div>
    </Page>
  );
}

export function MovePage({ id }: { id: number }) {
  const { data: db, error } = useDb();
  const { data: learnsets } = useLearnsets();
  const { t, n } = useI18n();

  const learners = useMemo(() => {
    if (!db || !learnsets) return null;
    const byMethod = new Map<number, { p: Pokemon; lvl: number }[]>();
    for (const [pid, ls] of Object.entries(learnsets)) {
      const p = db.pokemon.get(Number(pid));
      if (!p) continue;
      const seen = new Set<number>();
      for (const [mid, method, lvl] of ls.m) {
        if (mid !== id || seen.has(method)) continue;
        seen.add(method);
        if (!byMethod.has(method)) byMethod.set(method, []);
        byMethod.get(method)!.push({ p, lvl });
      }
    }
    for (const list of byMethod.values()) list.sort((a, b) => a.p.sp - b.p.sp || a.p.id - b.p.id);
    return byMethod;
  }, [db, learnsets, id]);

  if (!db) return <Status error={error} />;
  const m = db.moves.get(id);
  if (!m) return <div className="page narrow center"><p>{t('mv.notFound')}</p><Link to="/moves" className="btn">{t('nav.moves')}</Link></div>;
  const entry = db.search.find(e => e.kind === 'm' && e.id === id);
  const tm = m.tm ? db.items.get(m.tm) : undefined;
  // Lo ilustra uno de los que lo aprenden, mejor si es de su mismo tipo
  const all = learners ? [...learners.values()].flat().map(l => l.p) : [];
  const same = all.filter(p => p.t.includes(m.t));
  const [star] = showcase(db, same.length ? same : all, 1);

  return (
    <div className={`toned t-${typeSlug(m.t)}`}>
      <Cover names={m.n} name={n(m.n)} tone={`t-${typeSlug(m.t)}`} art={star && <Artwork key={star.id} id={star.id} eager />}
        crumb={<><Link to="/moves">{t('nav.moves')}</Link> / <Link to={`/moves?type=${m.t}`}>{n(db.meta.types[m.t - 1].n)}</Link></>}
        side={
          <dl className="cover-nums">
            <div><dd>{m.p ?? '—'}</dd><dt>{t('col.power')}</dt></div>
            <div><dd>{m.a ?? '—'}</dd><dt>{t('col.accuracy')}</dt></div>
            <div><dd>{m.pp ?? '—'}</dd><dt>{t('col.pp')}</dt></div>
          </dl>
        }>
        <div className="tags"><Types ids={[m.t]} /><MoveClass c={m.c} /></div>
      </Cover>
      <div className="page">
      <NameTriple names={m.n} pinyin={entry?.pinyin} />
      <Section title={t('col.description')}>
        <Desc text={m.d} src={m.src} />
        <dl className="facts">
          <div><dt>{t('col.priority')}</dt><dd>{m.pr > 0 ? '+' + m.pr : m.pr}</dd></div>
          {m.ec != null && <div><dt>{t('mv.effectChance')}</dt><dd>{m.ec}%</dd></div>}
          <div><dt>{t('pk.generation')}</dt><dd>{n(db.meta.generations[m.gen - 1]?.n)}</dd></div>
          {tm && <div><dt>{t('method.4')}</dt><dd><Link to={`/item/${tm.id}`}>{n(tm.n)}</Link></dd></div>}
        </dl>
      </Section>
      <Section title={t('mv.learners')}>
        {!learners ? <Status /> : learners.size === 0 ? <p className="muted">{t('mv.none')}</p> : (
          <>
            {[1, 4, 2, 3].filter(k => learners.has(k)).map(k => (
              <div key={k}>
                <h3>{t(`method.${k}` as Key)} <span className="muted small">({learners.get(k)!.length})</span></h3>
                <div className="chip-list">
                  {learners.get(k)!.map(({ p, lvl }) => (
                    <PokemonChip key={p.id} p={p} note={k === 1 ? (lvl === 0 ? t('learn.evo') : `${t('col.level')} ${lvl}`) : undefined} />
                  ))}
                </div>
              </div>
            ))}
            <p className="muted small">{t('mv.learnersNote')}</p>
          </>
        )}
      </Section>
      </div>
    </div>
  );
}
