import { useState } from 'react';
import { useDb, type Pokemon } from '../lib/data';
import { useI18n } from '../lib/i18n';
import { href, Link, navigate, useLocation } from '../lib/router';
import { TEAM_SIZE, useTeam } from '../lib/storage';
import { effectiveness, multLabel, toneStyle } from '../lib/pokemon';
import { speciesName, toShowdown, useCalc } from '../lib/calc';
import { Page } from '../components/Hero';
import { BackupHint, CopyNamesButton, Name, Section, Sprite, Status, Thumb, TypeBadge, Types } from '../components/ui';
import { SearchBox } from '../components/SearchBox';
import { SetEditor } from '../components/SetEditor';

/** Configuración de combate de cada miembro. Cerrada al principio: así la calculadora (que pesa) solo se descarga si se abre. */
function TeamSets({ members }: { members: Pokemon[] }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <Section title={t('set.title')} aside={<button className="btn" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? t('set.close') : t('set.open')}</button>}>
      <p className="muted small">{t('set.hint')}</p>
      {open && <TeamSetsBody members={members} />}
    </Section>
  );
}

function TeamSetsBody({ members }: { members: Pokemon[] }) {
  const { data: db, error: dbError } = useDb();
  const { data: calc, error } = useCalc();
  const { t, n } = useI18n();
  const { sets, setSet } = useTeam();
  const [sel, setSel] = useState(0);
  const [copied, setCopied] = useState(false);
  if (!db?.items.size || !calc) return <Status error={error ?? dbError} />;
  const slot = Math.min(sel, members.length - 1);
  const p = members[slot];
  const exportText = async () => {
    try { await navigator.clipboard.writeText(toShowdown(calc, db, members, sets)); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* sin portapapeles */ }
  };
  return (
    <>
      <div className="chips" role="tablist">
        {members.map((m, i) => (
          <button key={i} role="tab" aria-selected={i === slot} className={'chip set-tab' + (i === slot ? ' active' : '')} onClick={() => setSel(i)}>
            <Sprite id={m.id} size={32} /> <span><Name text={n(m.n)} /></span>
          </button>
        ))}
      </div>
      {speciesName(calc, db, p) === null && <p className="note">{t('set.unsupported')}</p>}
      <SetEditor key={slot} calc={calc} p={p} value={sets[slot]} onChange={s => setSet(slot, s)} />
      <div className="actions">
        <button className="btn primary" onClick={exportText}>⇩ {copied ? t('tr.copied') : t('set.export')}</button>
        <Link to="/calc" className="btn">⚔ {t('calc.title')}</Link>
      </div>
      <p className="muted small">{t('set.exportHint')}</p>
    </>
  );
}

export function TeamPage() {
  const { data: db, error } = useDb();
  const { t, n } = useI18n();
  const { query } = useLocation();
  const { teams, now, select, addTeam, renameTeam, deleteTeam, team, setTeam, add, remove } = useTeam();
  const [copied, setCopied] = useState(false);
  if (!db) return <Status error={error} />;

  // Un equipo compartido llega como #/team?ids=1,4,7
  const sharedIds = (query.get('ids') ?? '').split(',').map(Number).filter(id => db.pokemon.has(id)).slice(0, TEAM_SIZE);
  const viewingShared = sharedIds.length > 0 && sharedIds.join(',') !== team.join(',');
  const ids = viewingShared ? sharedIds : team.filter(id => db.pokemon.has(id));
  const members = ids.map(id => db.pokemon.get(id)!);

  const share = async () => {
    const url = location.origin + href(`/team?ids=${team.join(',')}`);
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* sin portapapeles */ }
  };

  const nameOf = (i: number) => teams[i].name || t('team.n', { n: i + 1 });

  const rows = db.meta.types.map(ty => {
    const mults = members.map(p => effectiveness(db.meta, ty.id, p.t));
    const weak = mults.filter(m => m > 1).length;
    const resist = mults.filter(m => m < 1).length;
    return { ty, mults, weak, resist, danger: weak - resist >= 2 || (weak >= 2 && resist === 0) };
  });
  const stabTypes = [...new Set(members.flatMap(p => p.t))];
  const covered = db.meta.types.filter(d => stabTypes.some(a => effectiveness(db.meta, a, [d.id]) > 1));
  const uncovered = db.meta.types.filter(d => !covered.includes(d));

  return (
    <Page title={t('team.title')} mon={members[0]?.id ?? 149} hint={t('team.hint')} head={!viewingShared && team.length < TEAM_SIZE && (
      <div className="picker"><SearchBox kinds={['p']} placeholder={t('team.add')} onPick={e => add(e.id)} /></div>
    )}>
      {viewingShared && (
        <div className="note card">
          {t('team.shared')}{' '}
          <button className="btn primary" onClick={() => { if (team.length) addTeam(sharedIds); else setTeam(sharedIds); navigate('/team', true); }}>{t('team.load')}</button>
        </div>
      )}

      {!viewingShared && (
        <div className="team-tabs">
          <div className="chips" role="group" aria-label={t('team.title')}>
            {teams.map((_, i) => <button key={i} className={'chip' + (i === now ? ' active' : '')} aria-pressed={i === now} onClick={() => select(i)}>{nameOf(i)}</button>)}
            <button className="chip" onClick={() => addTeam()}>+ {t('team.new')}</button>
          </div>
          {teams.length > 1 && <input className="input" value={teams[now].name} maxLength={24} placeholder={t('team.name')} aria-label={t('team.name')} onChange={e => renameTeam(e.target.value)} />}
        </div>
      )}

      <div className="team-slots">
        {Array.from({ length: TEAM_SIZE }, (_, i) => {
          const p = members[i];
          // Un hueco vacío lleva al buscador de arriba
          if (!p) return viewingShared
            ? <div key={i} className="slab empty" aria-hidden>+</div>
            : <button key={i} type="button" className="slab empty" aria-label={t('team.add')} onClick={() => document.querySelector<HTMLInputElement>('.picker input')?.focus()}>+</button>;
          return (
            <div key={i} className="slab" style={toneStyle(p)}>
              {!viewingShared && <button className="slot-remove" onClick={() => remove(i)} aria-label={`✕ ${n(p.n)}`}>✕</button>}
              <Link to={`/pokemon/${p.id}`} className="slab-mon">
                <Thumb id={p.id} size={190} />
                <strong><Name text={n(p.n)} /></strong>
              </Link>
              <Types ids={p.t} small />
            </div>
          );
        })}
      </div>

      {members.length === 0 ? <div className="empty"><p>{t('team.empty')}</p>{teams.length > 1 && <button className="btn" onClick={deleteTeam}>{t('team.delete')}</button>}</div> : (
        <>
          {!viewingShared && (
            <div className="actions">
              <button className="btn" onClick={share}>🔗 {copied ? t('tr.copied') : t('team.share')}</button>
              <CopyNamesButton list={members} />
              <Link to="/speed" className="btn">⚡ {t('speed.title')}</Link>
              {teams.length > 1
                ? <button className="btn" onClick={() => { if (confirm(t('team.deleteSure', { x: nameOf(now) }))) deleteTeam(); }}>{t('team.delete')}</button>
                : <button className="btn" onClick={() => setTeam([])}>{t('team.clear')}</button>}
            </div>
          )}

          {!viewingShared && <TeamSets members={members} />}

          <Section title={t('team.defense')}>
            <p className="muted small">{t('team.defenseHint')}</p>
            <div className="table-wrap">
              <table className="table team-table">
                <thead>
                  <tr>
                    <th />
                    {members.map((p, i) => <th key={i} title={n(p.n)}><Thumb id={p.id} size={52} /></th>)}
                    <th className="num">{t('team.weak')}</th>
                    <th className="num">{t('team.resist')}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(r => (
                    <tr key={r.ty.id} className={r.danger ? 'danger' : ''}>
                      <th><TypeBadge id={r.ty.id} small /></th>
                      {r.mults.map((m, i) => <td key={i} className={`mult-cell f${String(m).replace('.', '')}`}>{m === 1 ? '' : '×' + multLabel(m)}</td>)}
                      <td className="num strong">{r.weak || ''}</td>
                      <td className="num">{r.resist || ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section title={t('team.offense')}>
            <p className="muted small">{t('team.offenseHint')}</p>
            <div className="weak-groups">
            <div className="weak-col m05"><span className="mult">{covered.length}/18</span><span className="weak-label">{t('team.covered')}</span><span className="types">{covered.map(ty => <TypeBadge key={ty.id} id={ty.id} />)}</span></div>
            {uncovered.length > 0 && <div className="weak-col m2"><span className="mult">{uncovered.length}</span><span className="weak-label">{t('team.uncovered')}</span><span className="types">{uncovered.map(ty => <TypeBadge key={ty.id} id={ty.id} />)}</span></div>}
            </div>
          </Section>
          {!viewingShared && <BackupHint />}
        </>
      )}
    </Page>
  );
}
