import { useEffect, useState, type CSSProperties, type MouseEvent } from 'react';
import { useDb, type Db, type L } from '../lib/data';
import { useI18n } from '../lib/i18n';
import { Link } from '../lib/router';
import { Stage } from '../components/Stage';
import { Desc, Name, PokemonCard, Status, Thumb, Types } from '../components/ui';
import { randomInt, typeSlug } from '../lib/pokemon';

/** Especie del "Pokémon del día" de la portada (Daily.tsx la evita para que no destripe el secreto) */
export function dailySpecies(count: number): number {
  const d = new Date();
  const seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  let h = seed;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h ^= h >>> 16;
  return (Math.abs(h) % count) + 1;
}

const FAMOUS = [25, 6, 658, 282, 143, 448, 700, 383];

function Hero({ db }: { db: Db }) {
  const { t, n } = useI18n();
  const daily = dailySpecies(db.speciesList.length);
  const cast = [daily, ...FAMOUS.filter(id => id !== daily)];
  const [{ id, from }, setShow] = useState<{ id: number; from?: [number, number] }>({ id: daily });
  const p = db.pokemon.get(id)!;
  const d = db.species.get(p.sp)!.d as L | undefined; // llega despues que el resto

  const pick = (next: number, e: MouseEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    setShow({ id: next, from: [r.x + r.width / 2, r.y + r.height / 2 + window.scrollY] });
  };
  const step = (d: 1 | -1) => setShow({ id: cast[(cast.indexOf(id) + d + cast.length) % cast.length], from: [d > 0 ? window.innerWidth : 0, window.innerHeight / 2] });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key] as 1 | -1 | undefined;
      if (d && window.scrollY < 200 && !(e.target as Element).closest('input, select, textarea')) step(d);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <Stage p={p} from={from} onStep={step} className="home-stage">
      <div className="stage-facts">
        {id === daily && <p className="stage-note">{t('home.daily')}</p>}
        <p className="second-name"><Name text={n(p.n)} /></p>
        <Types ids={p.t} />
        {d ? <Desc text={d} /> : <div className="desc wait" />}
      </div>
      <div className="stage-actions">
        <button className="btn" onClick={e => pick(randomInt(db.speciesList.length) + 1, e)}>{t('home.random')}</button>
        <Link to={`/pokemon/${id}`} className="btn primary">{t('home.open')}</Link>
      </div>
      <div className="cast">
        {cast.map(c => (
          <button key={c} aria-pressed={c === id} aria-label={n(db.pokemon.get(c)!.n)} onClick={e => pick(c, e)}><Thumb id={c} size={58} /></button>
        ))}
      </div>
    </Stage>
  );
}

/** Alturas reales en metros, a escala, al lado de una persona de 1,70 m */
const SCALE = [25, 0, 6, 143];
const RACE = [445, 25, 143];

export function Home() {
  const { data: db, error } = useDb();
  const { t, n } = useI18n();
  if (!db) return <Status error={error} />;
  const fastest = db.pokemon.get(RACE[0])!.s[5];

  return (
    <>
      <h1 className="sr-only">{t('home.title')}</h1>
      <Hero db={db} />

      <section className="page">
        <div className="home-head">
          <div>
            <h2>{t('home.dexTitle', { n: db.speciesList.length })}</h2>
            <p>{t('home.subtitle', { p: db.speciesList.length, ...db.meta.counts })}</p>
          </div>
          <nav className="chips" aria-label={t('dex.type')}>
            {db.meta.types.map(ty => <Link key={ty.id} to={`/pokedex?type=${ty.id}`} className={`chip type-chip t-${typeSlug(ty.id)}`}>{n(ty.n)}</Link>)}
          </nav>
        </div>
        <div className="poke-grid">
          {db.speciesList.slice(0, 12).map(s => <PokemonCard key={s.id} p={db.pokemon.get(s.id)!} />)}
        </div>
        <Link to="/pokedex" className="btn primary home-all">{t('home.all', { n: db.speciesList.length })}</Link>
      </section>

      <section className="home-tools">
        <div className="page">
          <h2>{t('nav.tools')}</h2>
          <div className="rail">
            <Link to="/speed" className="tool race">
              <h3>{t('speed.title')}</h3>
              <p>{t('tools.speed')}</p>
              <span className="lanes">
                {RACE.map(id => {
                  const v = db.pokemon.get(id)!.s[5];
                  return <span className="lane" key={id} style={{ '--v': v / fastest } as CSSProperties}><Thumb id={id} size={84} alt={n(db.pokemon.get(id)!.n)} /><b>{v}</b></span>;
                })}
              </span>
            </Link>
            <Link to="/size" className="tool scale">
              <h3>{t('size.title')}</h3>
              <p>{t('tools.size')}</p>
              <span className="floor" aria-hidden>
                {SCALE.map(id => (id
                  ? <span key={id} style={{ '--m': db.pokemon.get(id)!.h / 10 } as CSSProperties}><Thumb id={id} /></span>
                  : <svg key={id} style={{ '--m': 1.7 } as CSSProperties} viewBox="0 0 60 187"><circle cx="30" cy="17" r="16" /><rect x="6" y="38" width="48" height="80" rx="16" /><rect x="13" y="96" width="15" height="91" rx="7" /><rect x="32" y="96" width="15" height="91" rx="7" /></svg>))}
              </span>
            </Link>
            <Link to="/scan" className="tool scanner">
              <h3>{t('scan.title')}</h3>
              <p>{t('tools.scan')}</p>
              <span className="shot"><Thumb id={54} alt="" size={256} /></span>
            </Link>
            <Link to="/pack" className="tool pack-link">
              <h3>{t('pack.title')}</h3>
              <p>{t('games.pack')}</p>
              <span className="mini-pack" aria-hidden><span className="pack-skin" /><Thumb id={25} size={256} /></span>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
