// Guardar en un archivo lo que hay en el navegador (favoritos, equipos, cartas, records) y recuperarlo.
import { useState } from 'react';
import { useAccount } from '../lib/account';
import { useDb } from '../lib/data';
import { useI18n } from '../lib/i18n';
import { useAlbum } from '../lib/pack';
import { makeBackup, readBackup, restoreBackup, useFavorites, useScanned, useTeam, type Backup, type Team } from '../lib/storage';
import { Page } from '../components/Hero';
import { Section } from '../components/ui';

export function BackupPage() {
  const { data: db } = useDb();
  const { t, lang } = useI18n();
  const { user } = useAccount();
  const { favs } = useFavorites();
  const { scanned } = useScanned();
  const { teams } = useTeam();
  const { album } = useAlbum(db);
  const [found, setFound] = useState<Backup | null>(null);
  const [message, setMessage] = useState<'backup.done' | 'backup.bad' | null>(null);

  const has = (s: number[], f: number[], e: Team[], c: number[]) => t('backup.has', { s: s.length, f: f.length, e: e.filter(x => x.ids.length).length, c: new Set(c).size });
  const list = <T,>(key: string) => (found?.data[key] ?? []) as T[];

  const save = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(makeBackup())], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: `pokeall-${new Date().toISOString().slice(0, 10)}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const pick = async (file: File | undefined) => {
    if (!file) return;
    const b = readBackup(await file.text());
    setFound(b);
    setMessage(b ? null : 'backup.bad');
  };

  return (
    <Page title={t('backup.title')} mon={233} back="/tools" hint={t(user ? 'account.hint' : 'backup.why')}>
      <div className="backup">
        <Section title={t('backup.save')}>
          <p>{t('backup.now', { x: has(scanned, favs, teams, album) })}</p>
          <p className="muted">{t('backup.saveHint')}</p>
          <button className="btn primary" onClick={save}>{t('backup.save')}</button>
        </Section>
        <Section title={t('backup.load')}>
          {found ? (
            <>
              <p>{t('backup.found', { d: new Date(found.date).toLocaleDateString(lang), x: has(list('scanned'), list('favorites'), found.data.teams ? list('teams') : [{ name: '', ids: list('team'), sets: [] }], list('album')) })}</p>
              <p className="strong">{t('backup.replace')}</p>
              <div className="actions">
                <button className="btn primary" onClick={() => { restoreBackup(found); setFound(null); setMessage('backup.done'); }}>{t('backup.ok')}</button>
                <button className="btn" onClick={() => setFound(null)}>{t('cancel')}</button>
              </div>
            </>
          ) : (
            <>
              <p className="muted">{t('backup.loadHint')}</p>
              <label className="btn file-btn">{t('backup.pick')}<input type="file" accept=".json,application/json" className="sr-only" onChange={e => { pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
              {message && <p role="status" className="strong">{t(message)}</p>}
            </>
          )}
        </Section>
      </div>
    </Page>
  );
}
