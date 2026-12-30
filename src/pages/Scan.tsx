import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { loadDb, useDb, type Pokemon } from '../lib/data';
import { useI18n } from '../lib/i18n';
import { Link } from '../lib/router';
import { getStored, useScanned, useStored } from '../lib/storage';
import { dexNumber, toneStyle } from '../lib/pokemon';
import { DOWNLOAD_MB, loadScanner, type Match } from '../lib/scan';
import { useSpeech } from '../lib/speech';
import { Page } from '../components/Hero';
import { Artwork, Name, SpeakButton, speechOf, Status, Thumb, Types } from '../components/ui';

/** Por debajo de esto se dice que no esta claro. Por encima acierta el 96% de las fotos dificiles (scripts/scan/README.md) */
const SURE = 0.6;
type Photo = { img: ImageBitmap; zoom: number; x: number; y: number }; // x, y: centro del encuadre (0-1)

/** Cuadrado de la foto que se ve en el encuadre */
const frame = ({ img, zoom, x, y }: Photo) => {
  const side = Math.max(img.width, img.height) / zoom;
  return { sx: x * img.width - side / 2, sy: y * img.height - side / 2, side };
};

export function ScanPage() {
  const { data: db, error } = useDb();
  const { t, n, nl } = useI18n();
  const speech = useSpeech();
  const [aloud, setAloud] = useStored('scan-aloud', true);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [camera, setCamera] = useState<MediaStream | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'working'>('idle');
  const [mb, setMb] = useState(0);
  const [result, setResult] = useState<Match[] | null>(null);
  const { scanned, keep, drop } = useScanned();
  // El que se acaba de guardar solo con esta foto: si no era ese, se cambia por el bueno
  const [added, setAdded] = useState<number | null>(null);
  const [fail, setFail] = useState<'camera' | 'image' | 'model' | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const view = useRef<HTMLCanvasElement>(null);
  const run = useRef(0);

  // La camara se apaga al hacer la foto o al salir de la pagina
  useEffect(() => {
    if (camera && video.current) video.current.srcObject = camera;
    return () => camera?.getTracks().forEach(tr => tr.stop());
  }, [camera]);
  useEffect(() => {
    const c = view.current;
    if (!c || !photo) return;
    const g = c.getContext('2d')!;
    const { sx, sy, side } = frame(photo);
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.drawImage(photo.img, sx, sy, side, side, 0, 0, c.width, c.height);
  }, [photo]);

  if (!db) return <Status error={error} />;
  const say = (p: Pokemon) => loadDb().then(all => speech.say(speechOf(p, all.species.get(p.sp)!, nl)), () => {}); // la descripcion llega despues

  const analyze = async (ph: Photo) => {
    const id = ++run.current;
    setFail(null);
    setState('loading');
    try {
      const scan = await loadScanner(setMb);
      if (id !== run.current) return;
      setState('working');
      await new Promise(r => setTimeout(r, 30)); // que se pinte el aviso antes de calcular
      const { sx, sy, side } = frame(ph);
      const found = await scan(ph.img, sx, sy, side);
      if (id !== run.current) return;
      setResult(found);
      if (added) drop(added);
      const sure = found[0].p >= SURE && !getStored<number[]>('scanned', []).includes(found[0].sp);
      if (sure) keep(found[0].sp);
      setAdded(sure ? found[0].sp : null);
      if (aloud && found[0].p >= SURE) say(db.pokemon.get(found[0].id)!);
    } catch { if (id === run.current) setFail('model'); }
    if (id === run.current) setState('idle');
  };
  const open = (img: ImageBitmap, zoom: number) => {
    const ph = { img, zoom, x: 0.5, y: 0.5 };
    setResult(null);
    setAdded(null);
    setPhoto(ph);
    analyze(ph);
  };
  const fromFile = async (file: File | undefined) => {
    if (!file) return;
    setCamera(null);
    try { open(await createImageBitmap(file), 1); } catch { setFail('image'); }
  };
  const startCamera = async () => {
    setFail(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 1280 } } });
      setPhoto(null);
      setResult(null);
      setCamera(s);
    } catch { setFail('camera'); }
  };
  const shoot = async () => {
    const v = video.current;
    if (!v?.videoWidth) return;
    const img = await createImageBitmap(v);
    setCamera(null);
    // Mismo cuadrado que se veia en la camara
    open(img, Math.max(img.width, img.height) / Math.min(img.width, img.height));
  };
  const itIs = (m: Match) => {
    if (added) drop(added);
    setAdded(scanned.includes(m.sp) ? null : m.sp);
    keep(m.sp);
    setResult([{ ...m, p: 1 }, ...result!.filter(x => x !== m)]);
  };
  const drag = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!photo || !e.buttons) return;
    const { side } = frame(photo);
    const k = side / e.currentTarget.clientWidth;
    const clamp = (v: number) => Math.min(1, Math.max(0, v));
    setPhoto({ ...photo, x: clamp(photo.x - (e.movementX * k) / photo.img.width), y: clamp(photo.y - (e.movementY * k) / photo.img.height) });
  };

  const best = result && db.pokemon.get(result[0].id)!;
  const file = (
    <label className="btn">🖼 {t('scan.file')}
      <input type="file" accept="image/*" className="sr-only" onChange={e => { fromFile(e.target.files?.[0]); e.target.value = ''; }} />
    </label>
  );

  return (
    <Page title={t('scan.title')} mon={best ? best.id : 137} back="/tools" hint={t('scan.hint')}>
      <div className="scan" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); fromFile(e.dataTransfer.files[0]); }}>
        <div className={'scan-frame' + (state === 'idle' ? '' : ' busy')}>
        {!photo && !camera && <p>{t('scan.first', { n: DOWNLOAD_MB })}</p>}
        {camera && <video ref={video} className="scan-view" autoPlay playsInline muted />}
        {photo && (
            <canvas ref={view} className="scan-view" width={480} height={480} onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={drag} onPointerUp={() => analyze(photo)} />
        )}
        </div>
        {photo && (
            <label className="scan-zoom">{t('scan.zoom')}
              <input type="range" min={1} max={6} step={0.1} value={photo.zoom} onChange={e => setPhoto({ ...photo, zoom: Number(e.target.value) })} onPointerUp={() => analyze(photo)} onKeyUp={() => analyze(photo)} />
            </label>
        )}
        <div className="actions">
          {camera
            ? <><button className="btn primary" onClick={shoot}>📸 {t('scan.shoot')}</button><button className="btn" onClick={() => setCamera(null)}>{t('scan.cancel')}</button></>
            : <button className={'btn' + (photo ? '' : ' primary')} onClick={startCamera}>📷 {t('scan.camera')}</button>}
          {file}
          <label className="check"><input type="checkbox" checked={aloud} onChange={e => setAloud(e.target.checked)} /> {t('scan.aloud')}</label>
        </div>
        <div aria-live="polite">
          {state === 'loading' && <p className="muted"><span className="spinner" aria-hidden /> {t('scan.loading', { n: Math.min(DOWNLOAD_MB, Math.round(mb)), total: DOWNLOAD_MB })}</p>}
          {state === 'working' && <p className="muted"><span className="spinner" aria-hidden /> {t('scan.working')}</p>}
          {fail && <p className="bad">{t(`scan.fail.${fail}`)}</p>}
        </div>
      </div>

      {result && best && (
        <div className="slab scan-found" style={toneStyle(best)}>
          <p>{t(result[0].p >= SURE ? 'scan.is' : 'scan.maybe')}</p>
          <div className="scan-result">
            <Artwork id={best.id} size={320} alt="" />
            <div>
              <span className="poke-num">{dexNumber(best.sp)}</span>
              <h2><Link to={`/pokemon/${best.id}`}><Name text={n(best.n)} /></Link></h2>
              <Types ids={best.t} />
              <div className="actions"><SpeakButton speech={speech} onSay={() => say(best)} /></div>
              {scanned.includes(best.sp)
                ? <p role="status"><Link to="/pokedex?scanned=1">{t('scan.kept', { n: scanned.length, total: db.speciesList.length })}</Link> <button className="link-btn" onClick={() => { drop(best.sp); setAdded(null); }}>{t('scan.drop')}</button></p>
                : <button className="btn primary" onClick={() => itIs(result[0])}>{t('scan.keep')}</button>}
            </div>
          </div>
          <h3>{t('scan.others')}</h3>
          <ul className="scan-others">
            {result.slice(1).map(m => {
              const p = db.pokemon.get(m.id)!;
              return <li key={m.sp}><Link to={`/pokemon/${p.id}`} className="poke-chip"><Thumb id={p.id} size={44} /> <span><Name text={n(p.n)} /></span></Link> <button className="btn small" onClick={() => itIs(m)}>{t('scan.this')}</button></li>;
            })}
          </ul>
        </div>
      )}
    </Page>
  );
}
