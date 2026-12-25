// Cabeceras a todo color: la de cada pagina (Page), la de cada objeto, movimiento o habilidad (Cover) y la pantalla de los minijuegos (Arena).
import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { useDb, type L, type Pokemon } from '../lib/data';
import { useI18n, type Key } from '../lib/i18n';
import { dexNumber, toneStyle } from '../lib/pokemon';
import { Link } from '../lib/router';
import { Giant, useClearHeader } from './Stage';
import { Artwork, NameTriple, Types } from './ui';

/** Una pagina con el color del Pokemon que la ilustra. head: lo que va dentro de la cabecera (buscador, filtros) */
export function Page({ title, mon, back, hint, head, tone, className = '', children }: {
  title: string; mon: number; back?: '/tools' | '/games'; hint?: ReactNode; head?: ReactNode; tone?: string; className?: string; children?: ReactNode;
}) {
  const { data: db } = useDb();
  const { t } = useI18n();
  useClearHeader();
  return (
    <div className={`toned ${tone ?? ''} ${className}`} style={tone ? undefined : toneStyle(db?.pokemon.get(mon))}>
      <header className="banner">
        <div className="banner-art"><Artwork id={mon} eager /></div>
        <div className="banner-in">
          {back && <p className="breadcrumb"><Link to={back}>{t(back === '/tools' ? 'nav.tools' : 'nav.games')}</Link></p>}
          <div className="banner-title"><Giant as="h1" text={title} max={190} /></div>
          {hint && <p className="banner-hint">{hint}</p>}
          {head}
        </div>
      </header>
      <div className="page">{children}</div>
    </div>
  );
}

/** La portada de un objeto, un movimiento o una habilidad: su nombre gigante, su dibujo y sus datos principales */
export function Cover({ names, name, tone, style, art, crumb, side, children }: {
  names: L; name: string; tone?: string; style?: CSSProperties; art: ReactNode; crumb: ReactNode; side?: ReactNode; children?: ReactNode;
}) {
  const { lang } = useI18n();
  useClearHeader();
  return (
    <section className={'stage cover ' + (tone ?? '')} style={style}>
      <div className="flood" />
      <Giant className="giant" text={lang === 'zh' ? names.en ?? name : name} max={innerHeight * 0.4} hidden />
      <div className="big">{art}</div>
      <div className="stage-facts">
        <p className="breadcrumb">{crumb}</p>
        <h1 className="sr-only">{name}</h1>
        <p className="second-name" lang="zh-Hans">{names.zh}</p>
        {children}
      </div>
      {side && <div className="stage-stats">{side}</div>}
    </section>
  );
}

/** La pantalla de un minijuego: ocupa todo y tiene arriba el titulo y el marcador */
export function Arena({ title, tone, score, className = '', children }: {
  title: string; tone?: Pokemon; score?: [Key, ReactNode][]; className?: string; children: ReactNode;
}) {
  const { t } = useI18n();
  useClearHeader();
  return (
    <section className={'arena ' + className} style={toneStyle(tone)}>
      <div className="arena-top">
        <div>
          <p className="breadcrumb"><Link to="/games">{t('nav.games')}</Link></p>
          <h1>{title}</h1>
        </div>
        {score && <div className="scores">{score.map(([k, v]) => <span key={k}>{t(k)} <b>{v}</b></span>)}</div>}
      </div>
      {children}
    </section>
  );
}

/** Dos Pokemon cara a cara, cada uno en su mitad de la pantalla. cls: clase de cada lado cuando ya se ha elegido */
export function Duel({ pair, cls, value, onPick, disabled }: {
  pair: Pokemon[]; cls?: (i: number) => string; value?: (i: number) => ReactNode; onPick: (i: number) => void; disabled?: boolean;
}) {
  const { n } = useI18n();
  return (
    <div className="duel">
      {pair.map((p, i) => (
        <button key={p.id} type="button" className={'duel-side ' + (cls?.(i) ?? '')} style={toneStyle(p)} onClick={() => onPick(i)} disabled={disabled}>
          <Artwork id={p.id} size={475} alt="" eager />
          <strong>{n(p.n)}</strong>
          <Types ids={p.t} link={false} />
          {value?.(i)}
        </button>
      ))}
    </div>
  );
}

/** Para el boton de siguiente: se puede seguir con Intro sin que la pagina salte hasta el */
export const focusHere = (el: HTMLElement | null) => el?.focus({ preventScroll: true });

/** El Pokemon secreto cuando ya se sabe cual es: su color inunda la pantalla y sale su nombre detras */
export function Reveal({ p, label, good, pinyin, children }: { p: Pokemon; label: string; good: boolean; pinyin?: string; children: ReactNode }) {
  const { n, lang } = useI18n();
  useEffect(() => { window.scrollTo(0, 0); }, []);
  return (
    <div className="reveal" style={toneStyle(p)}>
      <div className="flood new" />
      <Giant className="giant" text={lang === 'zh' ? p.n.en ?? n(p.n) : n(p.n)} max={innerHeight * 0.4} hidden />
      <div className="reveal-art"><Artwork id={p.id} size={475} alt={n(p.n)} eager /></div>
      <div className="reveal-info">
        <p className={good ? 'verdict good' : 'verdict'} role="status">{label}</p>
        <h2><Link to={`/pokemon/${p.id}`}>{n(p.n)}</Link> <small>{dexNumber(p.sp)}</small></h2>
        <Types ids={p.t} />
        <div className="actions">{children}</div>
        <NameTriple names={p.n} pinyin={pinyin} />
      </div>
    </div>
  );
}
