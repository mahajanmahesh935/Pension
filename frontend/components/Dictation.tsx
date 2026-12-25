'use client';
import { useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n';

const SPEECH_LOCALE = { mr: 'mr-IN', en: 'en-IN', hi: 'hi-IN' } as const;

/**
 * Voice typing for field notes in the selected language, using the browser's speech recognition
 * (Chrome on Android supports mr-IN, hi-IN and en-IN). Talathis can speak notes at the site instead of typing on a phone.
 */
export function DictationButton({ onText }: { onText: (t: string) => void }) {
  const { lang, t } = useI18n();
  const [on, setOn] = useState(false);
  const rec = useRef<any>(null);
  const SR = typeof window !== 'undefined' ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition : null;
  if (!SR) return null;

  const toggle = () => {
    if (on) {
      rec.current?.stop();
      return;
    }
    const r = new SR();
    r.lang = SPEECH_LOCALE[lang];
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e: any) => {
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) onText(e.results[i][0].transcript);
    };
    r.onend = () => setOn(false);
    r.onerror = () => setOn(false);
    rec.current = r;
    r.start();
    setOn(true);
  };

  return (
    <button type="button" className={`btn btn-sm ${on ? 'btn-danger' : 'btn-ghost'}`} onClick={toggle}>
      {on ? t('dictate.stop') : t('dictate.start')}
    </button>
  );
}
