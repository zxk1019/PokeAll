import { useMemo, useState } from 'react';
import { useDb, type Db, type Pokemon } from '../../lib/data';
import { useI18n } from '../../lib/i18n';
import { Link } from '../../lib/router';
import { artworkUrl, randomInt } from '../../lib/pokemon';
import { replay, type Step } from '../../lib/ranking';
import { useStored } from '../../lib/storage';
import { Artwork, Status, Types } from '../../components/ui';

type Saved = { ids: number[]; steps: Step[] };

/** Imagen del top 10 para descargar o compartir */
async function drawTop(list: Pokemon[], name: (p: Pokemon) => string, title: string): Promise<Blob> {
  const W = 1080, PAD = 40, GAP = 20;
  // Los 3 primeros en grande y los otros 7 debajo
  const big = (W - PAD * 2 - GAP * 2) / 3, small = (W - PAD * 2 - GAP * 3) / 4;
  const boxes = list.map((_, i) => {
    if (i < 3) return { x: PAD + i * (big + GAP), y: 150, w: big };
    const row = Math.floor((i - 3) / 4), col = (i - 3) % 4;
    return { x: PAD + col * (small + GAP), y: 150 + big + 60 + GAP + row * (small + 50 + GAP), w: small };
  });
  const last = boxes[boxes.length - 1];
  const c = document.createElement('canvas');
  c.width = W;
  c.height = last.y + last.w + 130;
  const g = c.getContext('2d')!;
  const font = getComputedStyle(document.body).fontFamily;
  g.fillStyle = '#1b1d23';
  g.fillRect(0, 0, W, c.height);
  g.textAlign = 'center';
  g.fillStyle = '#ffffff';
  g.font = `800 60px ${font}`;
  g.fillText(title, W / 2, 98, W - PAD * 2);
  const imgs = await Promise.all(list.map(async p => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = artworkUrl(p.id);
    try { await img.decode(); return img; } catch { return null; }
  }));
  list.forEach((p, i) => {
    const { x, y, w } = boxes[i], label = i < 3 ? 60 : 50;
    g.fillStyle = '#2a2d35';
    g.beginPath();
    g.roundRect(x, y, w, w + label, 20);
    g.fill();
    const img = imgs[i];
    if (img) g.drawImage(img, x + 12, y + 12, w - 24, w - 24);
    g.fillStyle = '#f2c14e';
    g.font = `800 ${i < 3 ? 44 : 32}px ${font}`;
    g.textAlign = 'left';
    g.fillText(String(i + 1), x + 16, y + (i < 3 ? 52 : 40));
    g.textAlign = 'center';
    g.fillStyle = '#ffffff';
    g.font = `700 ${i < 3 ? 32 : 24}px ${font}`;
    g.fillText(name(p), x + w / 2, y + w + label - 20, w - 16);
  });
  g.fillStyle = '#9aa0ab';
  g.font = `500 26px ${font}`;
  g.fillText('PokeAll · ' + location.host + location.pathname, W / 2, c.height - 32);
  return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('canvas'))), 'image/png'));
}

const isFinal = (db: Db) => { const from = new Set(db.speciesList.map(s => s.from)); return (p: Pokemon) => !from.has(p.sp); };

export function TopTenPage() {
  const { data: db, error } = useDb();
  const { t, n } = useI18n();
  const [saved, setSaved] = useStored<Saved | null>('top10', null);
  const [gen, setGen] = useState('1');
  const [type, setType] = useState('');
  const [onlyFinal, setOnlyFinal] = useState(true);
  const [failed, setFailed] = useState(false);
  const game = useMemo(() => (saved ? replay(saved.ids, saved.steps) : null), [saved?.ids.join(), saved?.steps.length]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!db) return <Status error={error} />;

  const title = <><p className="breadcrumb"><Link to="/games">{t('nav.games')}</Link></p><h1>{t('top.title')}</h1></>;

  if (!saved || !game) {
    const final = isFinal(db);
    const ids = db.pokemonList.filter(p => p.def && (!gen || p.gen === Number(gen)) && (!type || p.t.includes(Number(type))) && (!onlyFinal || final(p))).map(p => p.id);
    const start = () => {
      const a = [...ids];
      for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
      setSaved({ ids: a, steps: [] });
    };
    return (
      <div className="page narrow">
        {title}
        <p className="muted">{t('top.intro')}</p>
        <div className="card section">
          <div className="calc-opts">
            <label>{t('dex.gen')}
              <select value={gen} onChange={e => setGen(e.target.value)}>
                <option value="">{t('all')}</option>
                {db.meta.generations.map(g => <option key={g.id} value={g.id}>{g.id} · {n(g.region)}</option>)}
              </select>
            </label>
            <label>{t('dex.type')}
              <select value={type} onChange={e => setType(e.target.value)}>
                <option value="">{t('all')}</option>
                {db.meta.types.map(ty => <option key={ty.id} value={ty.id}>{n(ty.n)}</option>)}
              </select>
            </label>
            <label className="check"><input type="checkbox" checked={onlyFinal} onChange={e => setOnlyFinal(e.target.checked)} /> {t('speed.onlyFinal')}</label>
          </div>
          {ids.length < 2 ? <p className="muted">{t('dex.empty')}</p> : <p>{t('top.size', { n: ids.length, k: replay(ids, []).left })}</p>}
          <button className="btn primary" onClick={start} disabled={ids.length < 2}>{t('top.start')}</button>
        </div>
      </div>
    );
  }

  const step = (s: Step) => setSaved({ ...saved, steps: [...saved.steps, s] });
  const undo = () => setSaved({ ...saved, steps: saved.steps.slice(0, -1) });
  const top = game.top.map(id => db.pokemon.get(id)).filter((p): p is Pokemon => !!p);

  if (game.next) {
    const pair = game.next.map(id => db.pokemon.get(id)!);
    const [a, b] = pair;
    return (
      <div className="page narrow">
        {title}
        <div className="card quiz">
          <div className="quiz-score"><span>{t('top.done', { n: saved.steps.length })}</span><span>{t('top.left', { n: game.left })}</span></div>
          <div className="calc-bar"><span style={{ width: `${(100 * saved.steps.length) / (saved.steps.length + game.left)}%` }} /></div>
          <p className="hl-question">{t('top.question')}</p>
          <div className="hl-pair">
            {pair.map((p, i) => (
              <button key={p.id} type="button" className="hl-card" onClick={() => step([p.id, pair[1 - i].id])}>
                <Artwork id={p.id} size={150} alt="" /><strong>{n(p.n)}</strong><Types ids={p.t} small link={false} />
              </button>
            ))}
          </div>
          <div className="actions" style={{ justifyContent: 'center' }}>
            <button className="btn" onClick={() => step([0, a.id, b.id])}>{t('top.neither')}</button>
            <button className="btn" disabled={!saved.steps.length} onClick={undo}>↶ {t('top.undo')}</button>
            <button className="btn" onClick={() => setSaved(null)}>{t('top.restart')}</button>
          </div>
          {top.length > 0 && <p className="muted small">{top.map((p, i) => `${i + 1}. ${n(p.n)}`).join(' · ')}</p>}
        </div>
      </div>
    );
  }

  const image = async () => {
    setFailed(false);
    try {
      const file = new File([await drawTop(top, p => n(p.n), t('top.mine'))], 'pokeall-top10.png', { type: 'image/png' });
      // En el movil se abre el menu de compartir; en el ordenador se descarga
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(file);
        a.download = file.name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }
    } catch (e) { if ((e as Error).name !== 'AbortError') setFailed(true); }
  };
  return (
    <div className="page narrow">
      {title}
      {top.length === 0 ? <p className="empty">{t('top.none')}</p> : (
        <ol className="top-list">
          {top.map((p, i) => (
            <li key={p.id}><Link to={`/pokemon/${p.id}`} className="card"><span className="top-pos">{i + 1}</span><Artwork id={p.id} size={i < 3 ? 160 : 100} alt="" /><strong>{n(p.n)}</strong></Link></li>
          ))}
        </ol>
      )}
      <div className="actions" style={{ justifyContent: 'center' }}>
        {top.length > 0 && <button className="btn primary" onClick={image}>⬇ {t('top.image')}</button>}
        <button className="btn" disabled={!saved.steps.length} onClick={undo}>↶ {t('top.undo')}</button>
        <button className="btn" onClick={() => setSaved(null)}>{t('top.restart')}</button>
      </div>
      {failed && <p className="bad center">{t('top.failed')}</p>}
    </div>
  );
}
