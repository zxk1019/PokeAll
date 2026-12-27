// Mi cuenta: entrar (es opcional) y todo lo que se ha ido guardando.
import { useEffect, useState, type FormEvent } from 'react';
import { erase, HAS_ACCOUNTS, leave, loadAccounts, sync, useAccount } from '../lib/account';
import { currentStreak, NO_STATS, type Stats } from '../lib/daily';
import { useDb } from '../lib/data';
import { useI18n, type Key } from '../lib/i18n';
import { Link } from '../lib/router';
import { getStored, useFavorites, useScanned, useTeam } from '../lib/storage';
import { Page } from '../components/Hero';
import { Section, Status } from '../components/ui';

const TOTAL = 1025;
const BESTS: [key: string, title: Key][] = [['quiz-best', 'quiz.title'], ['cry-best', 'cry.title'], ['hl-best', 'hl.title'], ['types-best', 'tq.title']];

/** Los errores de Firebase que puede arreglar quien esta entrando. null = ha cerrado la ventana de Google */
function problem(e: unknown): Key | null {
  const code = String((e as { code?: string })?.code ?? '').replace('auth/', '');
  if (['popup-closed-by-user', 'cancelled-popup-request', 'user-cancelled'].includes(code)) return null;
  if (['invalid-credential', 'wrong-password', 'user-not-found', 'invalid-login-credentials', 'user-mismatch'].includes(code)) return 'account.e.wrong';
  return ({
    'email-already-in-use': 'account.e.used', 'weak-password': 'account.e.weak', 'password-does-not-meet-requirements': 'account.e.weak', 'invalid-email': 'account.e.email',
    'too-many-requests': 'account.e.many', 'popup-blocked': 'account.e.popup', 'network-request-failed': 'account.e.net', unavailable: 'account.e.net',
  } as Record<string, Key>)[code] ?? 'account.e.other';
}

/** Hace algo con la cuenta y guarda el aviso si falla */
function useTask() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Key | null>(null);
  const run = async (task: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try { await task(); return true; } catch (e) { setError(problem(e)); return false; } finally { setBusy(false); }
  };
  return { busy, error, run };
}

function SignIn() {
  const { t, lang } = useI18n();
  const [isNew, setIsNew] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, error, run } = useTask();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => { const f = await loadAccounts(); await (isNew ? f.create : f.enter)(email, password); });
  };
  const forgot = async () => { setSent(false); setSent(await run(async () => { if (!email) throw { code: 'auth/invalid-email' }; await (await loadAccounts()).forgot(email, lang); })); };
  return (
    <Section title={t(isNew ? 'account.create' : 'account.enter')}>
      <p>{t('account.why')}</p>
      <button type="button" className="btn google-btn" disabled={busy} onClick={() => run(async () => (await loadAccounts()).google(lang))}>
        <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden>
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z" />
          <path fill="#4285F4" d="M47 24.600c0-1.600-.2-3.100-.4-4.600H24v9h12.900c-.6 3-2.200 5.500-4.800 7.200l7.700 6C44.400 38 47 31.800 47 24.600z" />
          <path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600l8-6.200z" />
          <path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z" />
        </svg>
        {t('account.google')}
      </button>
      <p className="or">{t('account.or')}</p>
      <form onSubmit={submit} className="account-form">
        <label>{t('account.email')}<input className="input" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label>{t('account.password')}<input className="input" type="password" autoComplete={isNew ? 'new-password' : 'current-password'} minLength={isNew ? 6 : undefined} required value={password} onChange={e => setPassword(e.target.value)} /></label>
        {error && <p className="bad" role="alert">{t(error)}</p>}
        {sent && <p role="status">{t('account.sent')}</p>}
        <button className="btn primary" disabled={busy}>{t(isNew ? 'account.create' : 'account.enter')}</button>
      </form>
      <div className="account-links">
        <button type="button" className="link-btn" onClick={() => setIsNew(!isNew)}>{t(isNew ? 'account.haveOne' : 'account.noneYet')}</button>
        {!isNew && <button type="button" className="link-btn" onClick={forgot} disabled={busy}>{t('account.forgot')}</button>}
      </div>
      <p className="muted small">{t('account.optional')} <Link to="/privacy">{t('privacy.title')}</Link></p>
    </Section>
  );
}

function Signed({ email, google }: { email: string; google: boolean }) {
  const { t } = useI18n();
  const { status } = useAccount();
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState('');
  const { busy, error, run } = useTask();
  return (
    <Section title={email}>
      <p role="status">{t(`account.${status}`)} {status === 'error' && <button className="link-btn" onClick={() => sync().catch(() => {})}>{t('retry')}</button>}</p>
      <div className="actions"><button className="btn" disabled={busy} onClick={() => run(leave)}>{t('account.leave')}</button></div>
      <p className="muted small">{t('account.leaveHint')}</p>
      {deleting ? (
        <form className="account-form" onSubmit={e => { e.preventDefault(); run(() => erase(password)); }}>
          <p className="strong">{t('account.deleteSure')}</p>
          {!google && <label>{t('account.password')}<input className="input" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>}
          <div className="actions">
            <button className="btn danger" disabled={busy}>{t('account.deleteYes')}</button>
            <button type="button" className="btn" onClick={() => setDeleting(false)}>{t('cancel')}</button>
          </div>
        </form>
      ) : <button className="link-btn" onClick={() => setDeleting(true)}>{t('account.delete')}</button>}
      {error && <p className="bad" role="alert">{t(error)}</p>}
    </Section>
  );
}

export function AccountPage() {
  const { t } = useI18n();
  const { data: db } = useDb();
  const { user } = useAccount();
  const { favs } = useFavorites();
  const { scanned } = useScanned();
  const { teams } = useTeam();
  const cards = new Set(getStored<number[] | null>('album', null) ?? []).size;
  // Se descarga ya, porque la ventana de Google tiene que abrirse justo al pulsar el boton
  useEffect(() => { if (HAS_ACCOUNTS) loadAccounts().catch(() => {}); }, []);

  const mine: [to: string, title: Key, value: number, total?: number][] = [
    ['/pokedex?scanned=1', 'account.scanned', scanned.length, TOTAL],
    ['/album', 'account.cards', cards, TOTAL],
    ['/favorites', 'nav.favorites', favs.length],
    ['/team', 'account.teams', teams.filter(x => x.ids.length).length],
    ['/daily', 'account.dailyStreak', currentStreak(getStored<Stats>('daily-stats', NO_STATS))],
    ['/grid', 'account.gridStreak', currentStreak(getStored<Stats>('grid-stats', NO_STATS))],
  ];
  const bests = BESTS.map(([key, title]) => [title, getStored(key, 0)] as const).filter(([, v]) => v > 0);

  return (
    <Page title={t('account.title')} mon={favs.find(id => db?.pokemon.has(id)) ?? 446}>
      <div className={'account' + (HAS_ACCOUNTS ? '' : ' alone')}>
        {HAS_ACCOUNTS && (user === undefined ? <Status /> : user ? <Signed {...user} /> : <SignIn />)}
        <div className="mine">
          {mine.map(([to, title, value, total]) => (
            <Link key={to} to={to} className="mine-tile">
              <strong>{value}{total && <small> / {total}</small>}</strong>
              <span>{t(title)}</span>
              {total && <span className="mine-bar" aria-hidden><span style={{ width: `${(value / total) * 100}%` }} /></span>}
            </Link>
          ))}
          {bests.length > 0 && (
            <dl className="mine-bests">
              <dt className="strong">{t('account.bests')}</dt>
              {bests.map(([title, v]) => <div key={title}><dt>{t(title)}</dt><dd>{v}</dd></div>)}
            </dl>
          )}
        </div>
      </div>
      {!user && <p className="muted small">{t('backup.hint')} <Link to="/backup">{t('backup.make')}</Link></p>}
    </Page>
  );
}
