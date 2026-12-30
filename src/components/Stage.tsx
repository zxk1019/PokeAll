// El escenario: un Pokemon a pantalla completa sobre su propio color, con el nombre gigante detras.
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import type { Pokemon } from '../lib/data';
import { useI18n } from '../lib/i18n';
import { calm, thumbUrl, toneStyle } from '../lib/pokemon';
import { Artwork } from './ui';

/** La letra se estrecha o se ensancha para que cualquier nombre ocupe todo el ancho. max: altura maxima en pixeles */
function fit(el: HTMLElement, max: number) {
  const probe = el.cloneNode(true) as HTMLElement;
  probe.style.cssText = 'position:absolute;visibility:hidden;width:max-content;font-size:100px;transition:none';
  el.parentElement!.append(probe);
  const at = (w: number) => { probe.style.setProperty('--w', w + '%'); return probe.offsetWidth; };
  const thin = at(50), wide = at(150), room = el.clientWidth * 0.95;
  probe.remove();
  // La letra china no se estira y es mas alta: a tamaño completo taparia el nombre y las estadisticas
  const size = Math.min(wide > thin ? max : max * 0.7, (room / thin) * 100);
  const w = wide > thin ? 50 + ((room / size * 100 - thin) / (wide - thin)) * 100 : 100;
  el.style.fontSize = size + 'px';
  el.style.setProperty('--w', Math.max(50, Math.min(150, w)) + '%');
  return size;
}

/** Parte un titulo por el espacio mas cercano a la mitad */
function halves(text: string) {
  const spaces = [...text.matchAll(/ /g)].map(m => m.index);
  if (!spaces.length) return [text];
  const cut = spaces.reduce((a, b) => (Math.abs(b - text.length / 2) < Math.abs(a - text.length / 2) ? b : a));
  return [text.slice(0, cut), text.slice(cut + 1)];
}

/** Un texto gigante que siempre cabe, en dos lineas si en una saldria muy pequeño. hidden: es decoracion, asi que va sin el parentesis y los lectores de pantalla se lo saltan */
export function Giant({ text, max, as: Tag = 'div', className = 'fitted', hidden }: { text: string; max: number; as?: 'div' | 'h1'; className?: string; hidden?: boolean }) {
  const el = useRef<HTMLHeadingElement & HTMLDivElement>(null);
  useLayoutEffect(() => {
    const run = () => {
      if (!el.current) return;
      el.current.classList.remove('two');
      if (fit(el.current, max) >= 40 || el.current.children.length < 2) return;
      el.current.classList.add('two');
      fit(el.current, max);
    };
    run();
    document.fonts.ready.then(run);
    window.addEventListener('resize', run);
    return () => window.removeEventListener('resize', run);
  }, [text, max]);
  return <Tag className={className} ref={el} key={hidden ? undefined : text} aria-hidden={hidden}>{hidden ? <span key={text}>{text.replace(/ \(.+\)$/, '')}</span> : halves(text).map((part, i) => <Fragment key={i}>{i > 0 && ' '}<span>{part}</span></Fragment>)}</Tag>;
}

/** La cabecera es transparente arriba del todo; al bajar se pone el fondo para que se lea */
export function useClearHeader() {
  useEffect(() => {
    const root = document.documentElement;
    const run = () => root.classList.toggle('over-stage', window.scrollY < 24);
    run();
    window.addEventListener('scroll', run, { passive: true });
    return () => { window.removeEventListener('scroll', run); root.classList.remove('over-stage'); };
  }, []);
}

interface Props {
  p: Pokemon;
  shiny?: boolean;
  className?: string;
  /** Punto de la pantalla desde el que se extiende el color nuevo */
  from?: [number, number];
  /** Deslizar el dedo: 1 = siguiente, -1 = anterior */
  onStep?: (d: 1 | -1) => void;
  children: ReactNode;
}

export function Stage({ p, shiny, className = '', from, onStep, children }: Props) {
  const { n } = useI18n();
  const box = useRef<HTMLElement>(null);
  const swipe = useRef<number | null>(null);
  // El color anterior se queda debajo mientras el nuevo lo va tapando
  const [now, setNow] = useState<{ p: Pokemon; under: Pokemon | null }>({ p, under: null });
  if (now.p.id !== p.id) setNow({ p, under: now.p });

  useClearHeader();

  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || calm) return;
    box.current!.style.setProperty('--px', String((e.clientX / window.innerWidth - 0.5) * 2));
    box.current!.style.setProperty('--py', String((e.clientY / window.innerHeight - 0.5) * 2));
  };

  return (
    <section
      ref={box}
      className={'stage ' + className}
      data-id={p.id}
      style={{ ...toneStyle(p), '--x': from ? from[0] + 'px' : '50%', '--y': from ? from[1] + 'px' : '50%' } as CSSProperties}
      onPointerMove={move}
      onPointerDown={e => { swipe.current = (e.target as Element).closest('a, button') ? null : e.clientX; }}
      onPointerUp={e => {
        if (onStep && swipe.current !== null && Math.abs(e.clientX - swipe.current) > 60) onStep(e.clientX < swipe.current ? 1 : -1);
        swipe.current = null;
      }}
    >
      {now.under && <div className="flood" style={toneStyle(now.under)} />}
      <div className={'flood' + (now.under ? ' new' : '')} key={p.id} />
      <Giant className="giant" text={n(p.n)} max={window.innerHeight * 0.52} hidden />
      <div className="big" key={`art${p.id}`} style={{ backgroundImage: `url(${thumbUrl(p.id)})` }}>
        <Artwork id={p.id} shiny={shiny} alt={n(p.n)} size={475} eager onLoad={e => { e.currentTarget.parentElement!.style.backgroundImage = 'none'; }} />
      </div>
      {children}
    </section>
  );
}
