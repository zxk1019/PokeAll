import { useMemo, useState } from 'react';
import { useDb, type Pokemon } from '../../lib/data';
import { useI18n } from '../../lib/i18n';
import { Link } from '../../lib/router';
import { currentStreak, dayKey, finishDay, NO_STATS, type Stats } from '../../lib/daily';
import { gridPool, makeGrid, type Cat } from '../../lib/grid';
import { useStored } from '../../lib/storage';
import { Sprite, Status, TypeBadge } from '../../components/ui';
import { SearchBox } from '../../components/SearchBox';

const TRIES = 12;
type Saved = { date: string; cells: (number | null)[]; tries: number; over?: boolean };

export function GridPage() {
  const { data: db, error } = useDb();
  const { t, n } = useI18n();
  const date = dayKey();
  const fresh: Saved = { date, cells: Array(9).fill(null), tries: 0 };
  const [saved, setSaved] = useStored<Saved>('grid', fresh);
  const [stats, setStats] = useStored<Stats>('grid-stats', NO_STATS);
  const [cell, setCell] = useState<number | null>(null);
  const [wrong, setWrong] = useState<{ p: Pokemon; cats: Cat[] } | 'used' | 'form' | null>(null);
  const [copied, setCopied] = useState(false);
  const grid = useMemo(() => (db ? makeGrid(db, date) : null), [db, date]);
  const pool = useMemo(() => (db ? gridPool(db) : []), [db]);
  if (!db || !grid) return <Status error={error} />;

  const state = saved.date === date ? saved : fresh;
  const { cells, tries, over } = state;
  const found = cells.filter(c => c !== null).length;
  const cats = (i: number): [Cat, Cat] => [grid.rows[Math.floor(i / 3)], grid.cols[i % 3]];
  const label = (c: Cat) => (c.type ? n(db.meta.types[c.type - 1].n) : c.key ? t(c.key) : n(c.name));
  const solutions = (i: number) => pool.filter(p => cats(i).every(c => c.test(p)));

  const finish = (next: Saved) => {
    setSaved({ ...next, over: true });
    setStats(finishDay(stats, next.cells.every(c => c !== null)));
    setCell(null);
  };
  const answer = (id: number) => {
    if (cell === null || over) return;
    const p = pool.find(x => x.id === id);
    // Una mega o repetir Pokemon no gasta intento
    if (!p) return setWrong('form');
    if (cells.some(c => c !== null && db.pokemon.get(c)?.sp === p.sp)) return setWrong('used');
    const ok = cats(cell).every(c => c.test(p));
    const next: Saved = { ...state, cells: ok ? cells.map((c, i) => (i === cell ? id : c)) : cells, tries: tries + 1 };
    setWrong(ok ? null : { p, cats: cats(cell) });
    if (ok) setCell(null);
    if (next.tries >= TRIES || next.cells.every(c => c !== null)) finish(next);
    else setSaved(next);
  };
  const share = async () => {
    const rows = [0, 3, 6].map(r => cells.slice(r, r + 3).map(c => (c === null ? '⬜' : '🟩')).join(''));
    try {
      await navigator.clipboard.writeText(`PokeAll 3x3 ${date} ${found}/9 (${tries}/${TRIES})\n${rows.join('\n')}\n${location.href.split('#')[0]}#/grid`);
      setCopied(true);
    } catch { /* sin portapapeles */ }
  };
  const head = (c: Cat) => (c.type ? <TypeBadge id={c.type} link={false} /> : <span>{label(c)}</span>);

  return (
    <div className="page narrow">
      <p className="breadcrumb"><Link to="/games">{t('nav.games')}</Link></p>
      <h1>{t('grid.title')}</h1>
      <p className="muted">{t('grid.intro', { n: TRIES })}</p>

      <div className="card quiz">
        <div className="quiz-score">
          <span>{t('daily.tries')}: <strong>{tries}/{TRIES}</strong></span>
          <span>{t('quiz.streak')}: <strong>{currentStreak(stats)}</strong> · {t('quiz.best')}: <strong>{stats.best}</strong></span>
        </div>

        <div className="grid-game">
          <span />
          {grid.cols.map(c => <div key={c.id} className="grid-head">{head(c)}</div>)}
          {grid.rows.map((r, y) => [
            <div key={r.id} className="grid-head">{head(r)}</div>,
            ...[0, 1, 2].map(x => {
              const i = y * 3 + x;
              const id = cells[i];
              const all = over ? solutions(i) : [];
              // Al acabar, en las casillas vacias se ve un ejemplo
              const show = id ?? all[0]?.id;
              const name = `${label(r)} + ${label(grid.cols[x])}`;
              if (over) {
                return (
                  <Link key={i} to={`/pokemon/${show}`} className={'grid-cell ' + (id ? 'hit' : 'missed')} aria-label={`${name}: ${n(db.pokemon.get(show)?.n)}`}>
                    <Sprite id={show} size={64} /><span>{n(db.pokemon.get(show)?.n)}</span><small>{t('grid.options', { n: new Set(all.map(p => p.sp)).size })}</small>
                  </Link>
                );
              }
              return (
                <button key={i} type="button" disabled={id !== null} className={'grid-cell' + (id !== null ? ' hit' : cell === i ? ' active' : '')} aria-label={id !== null ? `${name}: ${n(db.pokemon.get(id)?.n)}` : name} aria-pressed={cell === i}
                  onClick={() => { setCell(i); setWrong(null); }}>
                  {id !== null ? <><Sprite id={id} size={64} /><span>{n(db.pokemon.get(id)?.n)}</span></> : '+'}
                </button>
              );
            }),
          ])}
        </div>

        {!over && cell !== null && (
          <div className="grid-answer">
            <p><strong>{cats(cell).map(label).join(' + ')}</strong></p>
            <SearchBox key={cell} kinds={['p']} placeholder={t('quiz.placeholder')} onPick={e => answer(e.id)} autoFocus />
          </div>
        )}
        <div role="status">
          {wrong === 'used' && <p className="bad">{t('grid.used')}</p>}
          {wrong === 'form' && <p className="bad">{t('grid.form')}</p>}
          {wrong && typeof wrong === 'object' && <p className="bad">{n(wrong.p.n)}: {wrong.cats.map(c => `${label(c)} ${c.test(wrong.p) ? '✓' : '✗'}`).join(' · ')}</p>}
        </div>

        {over ? (
          <div className="quiz-result">
            <h2 className={found === 9 ? 'good' : ''}>{found}/9</h2>
            <div className="actions" style={{ justifyContent: 'center' }}><button className="btn" onClick={share}>{copied ? t('daily.copied') : t('daily.share')}</button></div>
            <p className="muted small">{t('grid.comeBack')}</p>
          </div>
        ) : (
          <div className="actions" style={{ justifyContent: 'center' }}>
            {cell === null && <span className="muted">{t('grid.pick')}</span>}
            <button className="btn small" onClick={() => finish(state)}>{t('quiz.giveUp')}</button>
          </div>
        )}
      </div>
    </div>
  );
}
