// Sobre del dia: se rasga arrastrando y salen 5 cartas, las mismas para todo el mundo. Se guardan en el album.
import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { useDb, type Pokemon } from '../../lib/data';
import { dayKey } from '../../lib/daily';
import { flyTo } from '../../lib/fly';
import { useI18n } from '../../lib/i18n';
import { isRare, useAlbum } from '../../lib/pack';
import { calm, dexNumber, thumbUrl, toneStyle } from '../../lib/pokemon';
import { Link } from '../../lib/router';
import { Artwork, Name, Status, Thumb, Types } from '../../components/ui';

/** copies: cuantas hay en el album (solo alli) */
export function Card({ p, i = 0, copies }: { p: Pokemon; i?: number; copies?: number }) {
  const { n } = useI18n();
  // La carta se inclina hacia el raton y el brillo lo sigue
  const tilt = (e: PointerEvent<HTMLElement>) => {
    if (calm) return;
    const el = e.currentTarget, r = el.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - r.x) / r.width)), y = Math.min(1, Math.max(0, (e.clientY - r.y) / r.height));
    for (const [k, v] of [['--rx', `${(0.5 - y) * 22}deg`], ['--ry', `${(x - 0.5) * 26}deg`], ['--mx', `${x * 100}%`], ['--my', `${y * 100}%`]]) el.style.setProperty(k, v);
  };
  const rest = (e: PointerEvent<HTMLElement>) => { for (const k of ['--rx', '--ry', '--mx', '--my']) e.currentTarget.style.removeProperty(k); };
  return (
    <Link to={`/pokemon/${p.id}`} className={'mon-card' + (isRare(p) ? ' rare' : '')} style={{ ...toneStyle(p), '--i': i } as CSSProperties} onPointerMove={tilt} onPointerLeave={rest} onClick={e => flyTo(e, p.id)}>
      <span className="face">
        <span className="foil" />
        <span className="card-top"><strong><Name text={n(p.n)} /></strong>{dexNumber(p.sp)}</span>
        {copies ? <Thumb id={p.id} size={256} /> : <Artwork id={p.id} eager />}
        <span className="card-foot">{copies! > 1 && <b>×{copies}</b>}<Types ids={p.t} small link={false} /></span>
        <span className="glare" />
      </span>
    </Link>
  );
}

export function PackPage() {
  const { data: db, error } = useDb();
  const { t } = useI18n();
  const [day] = useState(dayKey);
  const { opened, cards: cardsOf, open: keep } = useAlbum(db);
  const [state, setState] = useState<'closed' | 'opening' | 'open'>(opened === day ? 'open' : 'closed');
  const [touched, setTouched] = useState(false);
  const pack = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; cut: number } | null>(null);
  if (!db) return <Status error={error} />;
  const cards = cardsOf(day);

  const open = () => { keep(day); setState(calm ? 'open' : 'opening'); };
  const cutTo = (v: number) => {
    if (!drag.current || v <= drag.current.cut) return;
    drag.current.cut = v;
    pack.current!.style.setProperty('--cut', String(Math.min(1, v)));
    if (v > 0.92) { drag.current = null; open(); }
  };

  return (
    <section className={'pack-table pack-' + state} onPointerMove={e => {
      if (state !== 'closed' || calm || !pack.current) return;
      pack.current.style.setProperty('--ry', (e.clientX / window.innerWidth - 0.5) * 36 + 'deg');
      pack.current.style.setProperty('--rx', (0.5 - e.clientY / window.innerHeight) * 18 + 'deg');
    }}>
      <div className="say">
        <h1>{t(state === 'closed' ? 'pack.title' : 'pack.got')}</h1>
        <p>{t(state === 'closed' ? 'pack.drag' : 'pack.hint')}</p>
      </div>
      {state !== 'closed' && <div className="hand">{cards.map((p, i) => <Card key={p.id} p={p} i={i} />)}</div>}
      {state !== 'open' && (
        <div
          className={'pack' + (touched ? ' touched' : '')}
          ref={pack}
          onPointerDown={e => { if (state !== 'closed') return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, cut: 0 }; setTouched(true); }}
          onPointerMove={e => { if (drag.current) cutTo((e.clientX - drag.current.x) / e.currentTarget.offsetWidth); }}
          onPointerUp={() => { if (drag.current) { drag.current = null; pack.current!.style.setProperty('--cut', '0'); } }}
          onAnimationEnd={e => { if (e.animationName === 'pack-drop') setState('open'); }}
        >
          <div className="pack-body"><span className="pack-skin" /><strong>PokeAll</strong><img src={thumbUrl(25)} alt="" draggable={false} /></div>
          <div className="pack-lid"><span className="pack-skin" /></div>
          {state === 'closed' && <><span className="pack-guide" /><span className="pack-cut" /><span className="pack-knife" aria-hidden><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9h12M10 4l5 5-5 5" /></svg></span></>}
        </div>
      )}
      {state === 'closed' && <button className="btn primary pack-open-btn" onClick={open}>{t('pack.open')}</button>}
      {state === 'open' && <p className="pack-tomorrow" role="status">{t('pack.saved')} <Link to="/album">{t('album.open')}</Link><br />{t('pack.tomorrow')}</p>}
    </section>
  );
}
