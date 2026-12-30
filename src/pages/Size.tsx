// Comparador de tamaño: Pokemon y una persona dibujados a la misma escala. El SVG va en metros, asi escala solo.
import { useEffect, useState } from 'react';
import { useDb, type Pokemon } from '../lib/data';
import { useI18n } from '../lib/i18n';
import { Link, useQueryParam } from '../lib/router';
import { useStored } from '../lib/storage';
import { artworkUrl, defaultPokemon, formatHeight, formatWeight, toneStyle } from '../lib/pokemon';
import { Page } from '../components/Hero';
import { Name, Status, Thumb } from '../components/ui';
import { SearchBox } from '../components/SearchBox';
import { NumberInput } from '../components/SetEditor';

const MAX = 5;
interface Art { src: string; ratio: number }
const cache = new Map<string, Promise<Art>>();

/** Quita el borde transparente de una ilustracion: si no, el Pokemon saldria mas pequeño de lo que toca */
function trimmed(url: string): Promise<Art> {
  let art = cache.get(url);
  if (!art) {
    art = (async () => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = url;
      await img.decode();
      const c = document.createElement('canvas');
      const g = c.getContext('2d', { willReadFrequently: true })!;
      const W = (c.width = img.naturalWidth), H = (c.height = img.naturalHeight);
      g.drawImage(img, 0, 0);
      const px = g.getImageData(0, 0, W, H).data;
      let x0 = W, x1 = 0, y0 = H, y1 = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[(y * W + x) * 4 + 3] > 20) {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      const w = x1 - x0 + 1, h = y1 - y0 + 1;
      const cut = g.getImageData(x0, y0, w, h);
      c.width = w; c.height = h;
      g.putImageData(cut, 0, 0);
      return { src: c.toDataURL(), ratio: w / h };
    })();
    art.catch(() => cache.delete(url));
    cache.set(url, art);
  }
  return art;
}

export function SizePage() {
  const { data: db, error } = useDb();
  const { t, n, lang } = useI18n();
  const [idsParam, setIds] = useQueryParam('ids', '25,6,143');
  const [cm, setCm] = useStored('my-height', 170);
  const [arts, setArts] = useState<Record<number, Art | null>>({});

  const ids = idsParam.split(',').map(Number).filter(id => db?.pokemon.has(id)).slice(0, MAX);
  useEffect(() => {
    if (!db) return;
    let alive = true;
    for (const id of ids) {
      const base = defaultPokemon(db, db.pokemon.get(id)!.sp)!.id;
      trimmed(artworkUrl(id)).catch(() => trimmed(artworkUrl(base))).catch(() => null)
        .then(a => alive && setArts(old => ({ ...old, [id]: a })));
    }
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, idsParam]);

  if (!db) return <Status error={error} />;
  const mons = ids.map(id => db.pokemon.get(id)!);
  const me = cm / 100;
  // La medida de la Pokedex es la del lado mas largo del dibujo: asi Wailord mide 14,5 m de largo y no de alto
  const box = (p: Pokemon) => {
    const m = p.h / 10, r = arts[p.id]?.ratio ?? 1;
    return r > 1 ? { w: m, h: m / r } : { w: m * r, h: m };
  };
  const meW = me * 0.34;
  const gap = Math.max(me, ...mons.map(p => p.h / 10)) * 0.05;
  let x = meW + gap;
  const placed = mons.map(p => { const b = box(p); const at = x; x += b.w + gap; return { p, ...b, x: at }; });
  const width = x - gap, height = Math.max(me, ...placed.map(b => b.h));

  return (
    <Page title={t('size.title')} mon={321} back="/tools" hint={t('size.hint')} className="size-page" head={<>
      <div className="calc-opts">
        <label>{t('size.me')}<NumberInput value={cm} min={50} max={250} onChange={setCm} /></label>
      </div>
      {ids.length < MAX && <div className="picker"><SearchBox kinds={['p']} placeholder={t('cmp.add')} onPick={e => { if (!ids.includes(e.id)) setIds([...ids, e.id].join(',')); }} /></div>}
    </>}>
      <section className="size-scene" aria-label={t('size.scale')}>
        <svg className="size-stage" preserveAspectRatio="xMidYMax" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={mons.map(p => `${n(p.n)} ${formatHeight(p.h)}`).join(', ')}>
          <g className="size-me" transform={`translate(0 ${height - me}) scale(${me})`}>
            <circle cx=".17" cy=".07" r=".065" />
            <path d="M.09 .16h.16a.07 .07 0 0 1 .07 .07v.27a.03 .03 0 0 1-.06 0v-.23h-.01v.69a.04 .04 0 0 1-.075 0v-.38h-.01v.38a.04 .04 0 0 1-.075 0v-.69h-.01v.23a.03 .03 0 0 1-.06 0v-.27a.07 .07 0 0 1 .07-.07z" />
          </g>
          {placed.map(b => arts[b.p.id] && <image key={b.p.id} href={arts[b.p.id]!.src} x={b.x} y={height - b.h} width={b.w} height={b.h} />)}
        </svg>
        <p className="muted small">{t('size.note')}</p>
      </section>

      <div className="size-list">
        {mons.map(p => (
          <div key={p.id} className="slab size-card" style={toneStyle(p)}>
            <Link to={`/pokemon/${p.id}`}><Thumb id={p.id} size={84} /> <strong><Name text={n(p.n)} /></strong></Link>
            <span>{formatHeight(p.h)} · {p.w ? formatWeight(p.w) : '—'}</span>
            <span className="muted small">{t('size.times', { n: (p.h / 10 / me).toLocaleString(lang, { maximumFractionDigits: p.h / 10 < me ? 2 : 1 }) })}</span>
            {ids.length > 1 && <button className="slot-remove" onClick={() => setIds(ids.filter(i => i !== p.id).join(','))} aria-label={`${t('cmp.remove')} ${n(p.n)}`}>✕</button>}
          </div>
        ))}
      </div>
    </Page>
  );
}
