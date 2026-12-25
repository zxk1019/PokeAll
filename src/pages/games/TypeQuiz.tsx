import { useEffect, useMemo, useState } from 'react';
import { useDb, type Pokemon } from '../../lib/data';
import { useI18n } from '../../lib/i18n';
import { useStored } from '../../lib/storage';
import { effectiveness, multLabel, randomInt } from '../../lib/pokemon';
import { Arena, focusHere } from '../../components/Hero';
import { Artwork, Status, TypeBadge, Types } from '../../components/ui';

// Respuestas posibles: el multiplicador de daño de un tipo contra los tipos del Pokémon (sin contar habilidades)
const ANSWERS = [0, 0.25, 0.5, 1, 2, 4];

type Round = { attack: number; p: Pokemon };

export function TypeQuizPage() {
  const { data: db, error } = useDb();
  const { t, n } = useI18n();
  const [best, setBest] = useStored<number>('types-best', 0);
  const [streak, setStreak] = useState(0);
  const [round, setRound] = useState<Round | null>(null);
  const [picked, setPicked] = useState<number | null>(null);

  const pool = useMemo(() => (db ? db.pokemonList.filter(p => p.def) : []), [db]);
  const newRound = (): Round | null => {
    if (!db || !pool.length) return null;
    const p = pool[randomInt(pool.length)];
    const types = db.meta.types.map(x => x.id);
    // La mitad de las veces un tipo que no hace daño normal (si no, casi siempre sería ×1)
    const special = types.filter(a => effectiveness(db.meta, a, p.t) !== 1);
    const from = special.length && Math.random() < 0.6 ? special : types;
    return { attack: from[randomInt(from.length)], p };
  };

  useEffect(() => {
    if (!round && pool.length) setRound(newRound());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pool, round]);

  if (!db) return <Status error={error} />;
  if (!round) return <Status />;

  const answer = effectiveness(db.meta, round.attack, round.p.t);
  const pick = (m: number) => {
    if (picked !== null) return;
    setPicked(m);
    if (m === answer) {
      const s = streak + 1;
      setStreak(s);
      if (s > best) setBest(s);
    } else setStreak(0);
  };
  const next = () => { setRound(newRound()); setPicked(null); };

  return (
    <Arena title={t('tq.title')} tone={round.p} score={[['quiz.streak', streak], ['quiz.best', best]]}>
      <div className="arena-art" key={round.p.id}><Artwork id={round.p.id} size={475} alt={n(round.p.n)} eager /></div>
      <div className="arena-panel">
        <p className="tq-line">{t('tq.attack')} <TypeBadge id={round.attack} link={false} /></p>
        <p className="tq-line"><strong>{n(round.p.n)}</strong> <Types ids={round.p.t} link={false} /></p>
        <h2>{t('tq.question')}</h2>
        <div className="tq-answers">
          {ANSWERS.map(m => {
            const cls = 'btn tq-answer' + (picked !== null ? (m === answer ? ' right' : m === picked ? ' wrong' : '') : '');
            return <button key={m} type="button" className={cls} onClick={() => pick(m)} disabled={picked !== null}>×{multLabel(m)}</button>;
          })}
        </div>
        {picked !== null && (
          <div className="tq-end">
            <p className={'verdict ' + (picked === answer ? 'good' : 'bad')} role="status">
              {picked === answer ? t('quiz.correct') : t('tq.itWas', { x: '×' + multLabel(answer) })}
            </p>
            <button className="btn primary" onClick={next} ref={focusHere}>{t('quiz.next')}</button>
          </div>
        )}
        <p className="small">{t('tq.note')}</p>
      </div>
    </Arena>
  );
}
