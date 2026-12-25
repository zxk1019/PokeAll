// Pokedex que habla: usa la voz del propio dispositivo (Web Speech API), sin descargar nada.
import { useEffect, useRef, useState } from 'react';
import type { Lang } from './data';

export interface Speech { text: string; lang: Lang }
const TAG: Record<Lang, string> = { zh: 'zh-CN', en: 'en-US', es: 'es-ES' };
export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Voces del dispositivo. Chrome tarda un poco en darlas la primera vez. */
const voices = () => new Promise<SpeechSynthesisVoice[]>(done => {
  const now = speechSynthesis.getVoices();
  if (now.length) return done(now);
  const end = () => done(speechSynthesis.getVoices());
  speechSynthesis.addEventListener('voiceschanged', end, { once: true });
  setTimeout(end, 1000);
});
const voiceFor = (list: SpeechSynthesisVoice[], lang: Lang) => {
  const tag = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-').toLowerCase();
  // En chino solo mandarin: zh-HK es cantones
  return list.find(v => tag(v) === TAG[lang].toLowerCase()) ?? list.find(v => tag(v).startsWith(lang) && !tag(v).includes('hk'));
};

/** say() lee los textos seguidos. missing = idioma del que el dispositivo no tiene voz. */
export function useSpeech() {
  const [speaking, setSpeaking] = useState(false);
  const [missing, setMissing] = useState<Lang | null>(null);
  const turn = useRef(0); // para no hacer caso a los avisos de una lectura ya cancelada
  const stop = () => { turn.current++; if (canSpeak) speechSynthesis.cancel(); setSpeaking(false); };
  useEffect(() => () => { turn.current++; if (canSpeak) speechSynthesis.cancel(); }, []);

  const say = async (parts: Speech[]) => {
    if (!canSpeak) return;
    const mine = ++turn.current;
    speechSynthesis.cancel();
    setSpeaking(true);
    const list = await voices();
    if (mine !== turn.current) return;
    const no = parts.find(p => !voiceFor(list, p.lang));
    setMissing(no?.lang ?? null);
    const ok = parts.filter(p => voiceFor(list, p.lang));
    // Frase a frase: Chrome se corta solo con los textos largos
    const lines = ok.flatMap(p => (p.text.match(/[^.!?。！？]+[.!?。！？]*/g) ?? []).map(text => ({ text, lang: p.lang })));
    if (!lines.length) return setSpeaking(false);
    lines.forEach((l, i) => {
      const u = new SpeechSynthesisUtterance(l.text);
      u.lang = TAG[l.lang];
      u.voice = voiceFor(list, l.lang)!;
      const end = () => { if (mine === turn.current) setSpeaking(false); };
      if (i === lines.length - 1) u.onend = end;
      u.onerror = end;
      speechSynthesis.speak(u);
    });
  };
  return { say, stop, speaking, missing };
}
