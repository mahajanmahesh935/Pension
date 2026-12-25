'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ApiError, Priority, RuleCheck } from '../api';
import { en } from './en';
import { hi } from './hi';
import { Dict, DictKey, mr } from './mr';

export const LANGS = { mr, en, hi } as const;
export type Lang = keyof typeof LANGS;
const LOCALE: Record<Lang, string> = { mr: 'mr-IN', en: 'en-IN', hi: 'hi-IN' };
type Vars = Record<string, string | number>;

interface Rules { incomeLimitAnnual: number; minResidenceYears: number; shravanbalMinAge?: number; sgnyMaxAge?: number; minDisabilityPercent?: number }

export interface I18n {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: DictKey, vars?: Vars) => string;
  /** Translate a key built at runtime (e.g. `stage.${code}`); falls back to the code. */
  tk: (key: string, vars?: Vars) => string;
  date: (d: string) => string;
  dateTime: (d: string) => string;
  money: (n: number) => string;
  reason: (r: Priority['reasons'][number]) => string;
  checkLabel: (c: RuleCheck, rules: Rules) => string;
  checkDetail: (c: RuleCheck) => string;
  error: (e: unknown) => string;
}

const Ctx = createContext<I18n>(null as unknown as I18n);
export const useI18n = () => useContext(Ctx);

function fill(s: string, vars: Vars = {}) {
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('mr');

  useEffect(() => {
    const saved = localStorage.getItem('lang') as Lang | null;
    if (saved && saved in LANGS) setLangState(saved);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    localStorage.setItem('lang', l);
  }, []);

  const value = useMemo<I18n>(() => {
    const dict: Dict = LANGS[lang];
    const tk = (key: string, vars?: Vars) => fill((dict as Record<string, string>)[key] ?? (mr as Record<string, string>)[key] ?? key.split('.').pop()!, vars);
    const t = (key: DictKey, vars?: Vars) => tk(key, vars);
    const dFmt = new Intl.DateTimeFormat(LOCALE[lang], { day: 'numeric', month: 'short', year: 'numeric' });
    const dtFmt = new Intl.DateTimeFormat(LOCALE[lang], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    const money = (n: number) => '₹' + Number(n).toLocaleString('en-IN');
    const docs = (list: unknown) => (Array.isArray(list) ? list.map((d) => tk(`doc.${d}`)).join(', ') : '');
    return {
      lang,
      setLang,
      t,
      tk,
      date: (d) => dFmt.format(new Date(d)),
      dateTime: (d) => dtFmt.format(new Date(d)),
      money,
      reason: (r) => (r.code === 'CATEGORY' ? tk(`category.${r.category}`) : tk(`reason.${r.code}`, 'n' in r ? { n: r.n } : {})),
      checkLabel: (c, rules) =>
        tk(`check.${c.key}`, {
          min: c.key === 'ageMin' ? rules.shravanbalMinAge ?? 65 : c.key === 'residence' ? rules.minResidenceYears : rules.minDisabilityPercent ?? 40,
          max: rules.sgnyMaxAge ?? 65,
          limit: money(rules.incomeLimitAnnual),
        }),
      checkDetail: (c) => {
        const d = c.detail;
        return tk(`cd.${d.code}`, {
          age: String(d.age ?? ''),
          years: String(d.years ?? ''),
          pct: String(d.pct ?? ''),
          amount: d.amount != null ? money(Number(d.amount)) : '',
          source: d.source ? tk(`cd.src.${d.source}`) : '',
          docs: docs(d.docs),
        });
      },
      error: (e) => {
        if (e instanceof ApiError) {
          if (e.code) {
            const p = e.params ?? {};
            return tk(`err.${e.code}`, { docs: docs(p.docs), stage: p.stage ? tk(`stage.${p.stage}`) : '' });
          }
          if (e.status) return e.message || tk('err.generic', { status: e.status });
        }
        return e instanceof Error && e.message ? e.message : tk('common.serverDown');
      },
    };
  }, [lang, setLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Compact language picker; each language is written in its own script. */
export function LanguageSwitcher({ className = '' }: { className?: string }) {
  const { lang, setLang, t } = useI18n();
  return (
    <label className={`lang-switch ${className}`} title={t('lang.label')}>
      <span aria-hidden>🌐</span>
      <span className="sr-only">{t('lang.label')}</span>
      <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} aria-label={t('lang.label')}>
        {(Object.keys(LANGS) as Lang[]).map((l) => (
          <option key={l} value={l} lang={l}>{LANGS[l]['lang.name']}</option>
        ))}
      </select>
    </label>
  );
}
