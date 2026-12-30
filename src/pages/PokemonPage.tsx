import { useEffect, useState } from 'react';
import { useDb, useLearnsets, type Db, type Pokemon } from '../lib/data';
import { useI18n, type Key } from '../lib/i18n';
import { Link, navigate } from '../lib/router';
import { useSpeech } from '../lib/speech';
import { useTeam } from '../lib/storage';
import { cryUrl, defensiveChart, dexNumber, formatHeight, formatWeight, multLabel, statColor, toneStyle, total } from '../lib/pokemon';
import { Stage } from '../components/Stage';
import { Desc, FavButton, ItemIcon, Name, Section, SpeakButton, speechOf, Status, Thumb, TypeBadge, Types } from '../components/ui';
import { EvolutionTree } from '../components/Evolution';
import { Learnset } from '../components/Learnset';

export function StatBars({ p, highlight }: { p: Pokemon; highlight?: boolean[] }) {
  const { t } = useI18n();
  return (
    <div className="stats">
      {p.s.map((v, i) => (
        <div className={'stat-row' + (highlight?.[i] ? ' best' : '')} key={i}>
          <span className="stat-name">{t(`stat.${i}` as Key)}</span>
          <span className="stat-val">{v}</span>
          <span className="stat-bar"><span style={{ width: `${Math.min(100, (v / 255) * 100)}%`, background: statColor(v) }} /></span>
        </div>
      ))}
      <div className="stat-row total">
        <span className="stat-name">{t('pk.total')}</span>
        <span className="stat-val">{total(p)}</span>
        <span />
      </div>
    </div>
  );
}

export function Weaknesses({ db, types }: { db: Db; types: number[] }) {
  const { t } = useI18n();
  const chart = defensiveChart(db.meta, types);
  const groups = [4, 2, 0.5, 0.25, 0].map(m => ({ m, types: chart.filter(c => c.mult === m).map(c => c.type) })).filter(g => g.types.length);
  return (
    <>
      <div className="weak-groups">
        {groups.map(g => (
          <div key={g.m} className={'weak-col m' + String(g.m).replace('.', '')}>
            <span className="mult">×{multLabel(g.m)}</span>
            <span className="weak-label">{t(g.m > 1 ? 'ty.weakTo' : g.m > 0 ? 'ty.resists' : 'ty.immune')}</span>
            <span className="types">{g.types.map(id => <TypeBadge key={id} id={id} />)}</span>
          </div>
        ))}
      </div>
      <p className="muted small">{t('pk.weakNote')}</p>
    </>
  );
}

export function PokemonPage({ id }: { id: number }) {
  const { data: db, error } = useDb();
  const { data: learnsets } = useLearnsets();
  const { t, n, nl, lang } = useI18n();
  const speech = useSpeech();
  const [shiny, setShiny] = useState(false);
  const team = useTeam();
  useEffect(() => speech.stop, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!db) return <Status error={error} />;
  const p = db.pokemon.get(id);
  if (!p) return <div className="page narrow center"><p>{t('pk.notFound')}</p><Link to="/pokedex" className="btn">{t('nav.pokedex')}</Link></div>;
  const sp = db.species.get(p.sp)!;
  const teraAbility = db.abilityList.find(a => a.tera?.includes(p.id));
  const prev = db.species.get(p.sp - 1);
  const next = db.species.get(p.sp + 1);

  const gender = sp.gr === -1 ? t('pk.genderless') : `♂ ${100 - (sp.gr / 8) * 100}% · ♀ ${(sp.gr / 8) * 100}%`;
  const evs = p.ev.map((v, i) => (v ? `${v} ${t(`stat.${i}` as Key)}` : null)).filter(Boolean).join(', ');
  // Nombre corto de una forma; si no está traducida, usamos "Gigamax"/"Megaevolución" de la interfaz
  const formLabel = (f: Pokemon) => {
    if (f.def || !f.f) return n(f.n);
    if (f.f[lang]) return f.f[lang]!;
    if (f.gmax) return t('pk.gmax');
    if (f.mega) return t('pk.mega') + (/-[xy]$/.test(f.slug) ? ' ' + f.slug.slice(-1).toUpperCase() : '');
    return n(f.f);
  };
  const playCry = () => { new Audio(cryUrl(p.id)).play().catch(() => new Audio(cryUrl(p.sp)).play().catch(() => {})); };

  return (
    <div className="toned" style={toneStyle(p)}>
      <Stage p={p} shiny={shiny} className="mon-stage" onStep={d => { const to = d > 0 ? next : prev; if (to) navigate(`/pokemon/${to.id}`); }}>
        <div className="stage-facts">
          <span className="poke-num">{dexNumber(p.sp)}</span>
          <h1 className="second-name"><Name text={n(p.n)} /></h1>
          <p className="genus">{n(sp.g)}</p>
          <div className="tags">
            <Types ids={p.t} />
            {sp.leg && <span className="tag">{t('cat.legendary')}</span>}
            {sp.myth && <span className="tag">{t('cat.mythical')}</span>}
            {sp.baby && <span className="tag">{t('cat.baby')}</span>}
            {p.mega && <span className="tag">{t('pk.mega')}</span>}
            {p.gmax && <span className="tag">{t('pk.gmax')}</span>}
          </div>
        </div>
        <div className="stage-stats"><StatBars p={p} /></div>
        <nav className="prev-next" aria-label="Pokémon">
          {prev ? <Link to={`/pokemon/${prev.id}`} aria-label={`${t('pk.prev')}: ${n(prev.n)}`}>← <Thumb id={prev.forms[0]} size={44} /><span>{dexNumber(prev.id)} {n(prev.n)}</span></Link> : <span />}
          <div className="seg" role="group">
            <button className={!shiny ? 'active' : ''} aria-pressed={!shiny} onClick={() => setShiny(false)}>{t('pk.normal')}</button>
            <button className={shiny ? 'active' : ''} aria-pressed={shiny} onClick={() => setShiny(true)}>{t('pk.shiny')}</button>
          </div>
          {next ? <Link to={`/pokemon/${next.id}`} aria-label={`${t('pk.next')}: ${n(next.n)}`}><span>{n(next.n)} {dexNumber(next.id)}</span><Thumb id={next.forms[0]} size={44} /> →</Link> : <span />}
        </nav>
      </Stage>

      <div className="page">
      <div className="actions">
        <FavButton id={p.id} />
        <button className="btn" onClick={playCry}>🔊 {t('pk.cry')}</button>
        <SpeakButton speech={speech} onSay={() => speech.say(speechOf(p, sp, nl))} />
        <button className="btn" disabled={!team.has(p.id) && team.isFull} onClick={() => (team.has(p.id) ? navigate('/team') : team.add(p.id))}>
          {team.has(p.id) ? '✓ ' + t('pk.inTeam') : '⬡ ' + t(team.isFull ? 'pk.teamFull' : 'pk.addTeam')}
        </button>
        <Link className="btn" to={`/compare?ids=${p.id}`}>⇄ {t('pk.compare')}</Link>
      </div>

      {sp.forms.length > 1 && (
        <Section title={t('pk.forms')}>
          <div className="form-list">
            {sp.forms.map(fid => {
              const f = db.pokemon.get(fid)!;
              return (
                <Link key={fid} to={`/pokemon/${fid}`} className={'form-tile' + (fid === p.id ? ' active' : '')} style={toneStyle(f)} aria-current={fid === p.id ? 'page' : undefined}>
                  <Thumb id={fid} size={104} />
                  <span><Name text={formLabel(f)} /></span>
                </Link>
              );
            })}
          </div>
        </Section>
      )}

      <div className="about">
        <section className="quote" aria-label={t('pk.description')}><Desc text={sp.d} src={sp.src} /></section>
        <section aria-label={t('pk.data')}>
          <dl className="facts big-facts">
            <div><dt>{t('pk.height')}</dt><dd>{formatHeight(p.h)}</dd></div>
            <div><dt>{t('pk.weight')}</dt><dd>{formatWeight(p.w)}</dd></div>
            <div><dt>{t('pk.gender')}</dt><dd>{gender}</dd></div>
            <div><dt>{t('pk.catchRate')}</dt><dd>{sp.cr}</dd></div>
            <div><dt>{t('pk.eggGroups')}</dt><dd>{sp.egg.map(e => n(db.meta.eggGroups[e])).join(', ') || '—'}</dd></div>
            <div><dt>{t('pk.hatch')}</dt><dd>{sp.hatch ?? '—'}</dd></div>
            <div><dt>{t('pk.ev')}</dt><dd>{evs || '—'}</dd></div>
            <div><dt>{t('pk.generation')}</dt><dd><Link to={`/pokedex?gen=${p.gen}`}>{n(db.meta.generations[p.gen - 1]?.n)}</Link></dd></div>
          </dl>
        </section>
      </div>

      <Section title={t('pk.abilities')}>
        {/* Megas nuevas de Leyendas Z-A (Mega-Darkrai...): las wikis aún no saben su habilidad */}
        {!p.ab.length && <p className="muted">{t('pk.abilityUnknown')}</p>}
        <ul className="ability-list">
          {[...p.ab, ...(teraAbility ? [[teraAbility.id, 0]] : [])].map(([aid, hidden]) => {
            const a = db.abilities.get(aid);
            if (!a) return null;
            return (
              <li key={aid}>
                <div className="ability-name">
                  <Link to={`/ability/${aid}`}><Name text={n(a.n)} /></Link>
                  {hidden === 1 && <span className="tag">{t('pk.hidden')}</span>}
                  {a === teraAbility && <span className="tag">{t('ab.asTera')}</span>}
                  {a.ex && <span className="tag gold" title={t(`ab.ex.${a.ex}.long` as Key)}>★ {t(`ab.ex.${a.ex}` as Key)}</span>}
                </div>
                <p className="muted">{n(a.d)}</p>
              </li>
            );
          })}
        </ul>
      </Section>

      <Section title={t('pk.weaknesses')}>
        <Weaknesses db={db} types={p.t} />
      </Section>

      <Section title={t('pk.evolution')}>
        <EvolutionTree db={db} speciesId={p.sp} current={p.id} />
      </Section>

      {p.held && p.held.length > 0 && (
        <Section title={t('pk.heldItems')}>
          <div className="chip-list">
            {p.held.map(iid => {
              const it = db.items.get(iid);
              return it ? <Link key={iid} to={`/item/${iid}`} className="poke-chip"><ItemIcon slug={it.slug} /> <span><Name text={n(it.n)} /></span></Link> : null;
            })}
          </div>
        </Section>
      )}

      <Section title={t('pk.moves')}>
        {learnsets ? <Learnset db={db} p={p} learnsets={learnsets} /> : <Status />}
      </Section>
      </div>
    </div>
  );
}
