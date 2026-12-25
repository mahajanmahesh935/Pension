'use client';
import { AiResult } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

/** Wrapper for every AI suggestion: shows where it came from and that the officer decides. */
export function AiCard({ result, title, children }: { result: AiResult; title: string; children: React.ReactNode }) {
  const { t, tk, dateTime } = useI18n();
  return (
    <div className={`ai-card ${result.source === 'rules' ? 'ai-rules' : ''}`}>
      <div className="ai-head">
        <span className="ai-badge">{result.source === 'claude' ? t('ai.claude') : t('ai.rules')}</span>
        <b>{title}</b>
        <small className="muted">{dateTime(result.generatedAt)}</small>
      </div>
      {result.fallbackReason && <small className="muted">{tk(`fallback.${result.fallbackReason}`)}</small>}
      <div className="ai-body">{children}</div>
      <small className="ai-foot">{t('ai.foot')}</small>
    </div>
  );
}

export function AiButton({ onClick, busy, children }: { onClick: () => void; busy: boolean; children: React.ReactNode }) {
  const { t } = useI18n();
  return (
    <button type="button" className="btn btn-ai" onClick={onClick} disabled={busy}>
      {busy ? t('ai.busy') : <>✨ {children}</>}
    </button>
  );
}

export function AiTag({ children }: { children?: React.ReactNode }) {
  const { t } = useI18n();
  return <em className="ai-tag">{children ?? t('ai.filled')}</em>;
}

export function Segmented<T extends string>({ value, options, onChange, disabled }: {
  value: T | undefined; options: { value: T; label: string; tone?: string }[]; onChange: (v: T) => void; disabled?: boolean;
}) {
  return (
    <div className="seg" role="radiogroup">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} disabled={disabled}
          className={`seg-btn ${value === o.value ? `on ${o.tone ?? ''}` : ''}`} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function NumField({ label, value, onChange, disabled, suffix, aiFilled }: {
  label: string; value: number | null; onChange: (v: number | null) => void; disabled?: boolean; suffix?: string; aiFilled?: boolean;
}) {
  return (
    <label className="field">
      <span>{label} {aiFilled && <AiTag />}</span>
      <div className="input-suffix">
        <input type="number" inputMode="decimal" value={value ?? ''} disabled={disabled}
          onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} />
        {suffix && <small>{suffix}</small>}
      </div>
    </label>
  );
}

export function CopyButton({ text }: { text: string }) {
  const { t } = useI18n();
  return (
    <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard?.writeText(text)}>{t('common.copy')}</button>
  );
}
