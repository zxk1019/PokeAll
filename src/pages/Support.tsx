// Asistencia: un formulario que llega por correo. La web no tiene servidor, asi que lo envia Web3Forms.
import { useState, type FormEvent } from 'react';
import { useI18n, type Key } from '../lib/i18n';
import { Link } from '../lib/router';
import { Page } from '../components/Hero';
import { Section } from '../components/ui';

/** La clave es publica por diseño: solo dice a que buzon va el mensaje, sin enseñar el correo */
const ACCESS_KEY = '08907315-9a8a-4652-bc42-eb65a358da23';
const TOPICS = ['bug', 'data', 'account', 'idea', 'other'] as const;

export function SupportPage() {
  const { t, lang } = useI18n();
  const [topic, setTopic] = useState<(typeof TOPICS)[number]>('bug');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [state, setState] = useState<'writing' | 'sending' | 'sent' | 'error'>('writing');

  const send = async (e: FormEvent) => {
    e.preventDefault();
    setState('sending');
    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        // Sin correo no se puede contestar, pero el mensaje llega igual
        body: JSON.stringify({ access_key: ACCESS_KEY, from_name: 'PokeAll', subject: `PokeAll (${lang}): ${t(`support.${topic}`)}`, message, ...(email && { email }) }),
      });
      if (!res.ok || !(await res.json()).success) throw new Error(String(res.status));
      setMessage('');
      setState('sent');
    } catch { setState('error'); }
  };

  return (
    <Page title={t('support.title')} mon={531} hint={t('support.hint')}>
      <Section title={t('support.write')}>
        {state === 'sent' ? (
          <div role="status">
            <p className="strong">✓ {t('support.sent')}</p>
            <div className="actions"><button className="btn" onClick={() => setState('writing')}>{t('support.again')}</button></div>
          </div>
        ) : (
          <form className="account-form support-form" onSubmit={send}>
            <label>{t('support.topic')}
              <select value={topic} onChange={e => setTopic(e.target.value as typeof topic)}>
                {TOPICS.map(k => <option key={k} value={k}>{t(`support.${k}` as Key)}</option>)}
              </select>
            </label>
            <label>{t('support.message')}<textarea className="input" rows={7} maxLength={3000} required value={message} onChange={e => setMessage(e.target.value)} /></label>
            <label>{t('support.email')}<input className="input" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
            {state === 'error' && <p className="bad" role="alert">{t('support.error')}</p>}
            <button className="btn primary" disabled={state === 'sending'}>{t(state === 'sending' ? 'support.sending' : 'support.send')}</button>
            <p className="muted small">{t('support.privacy')} <Link to="/privacy">{t('privacy.title')}</Link></p>
          </form>
        )}
      </Section>
    </Page>
  );
}
