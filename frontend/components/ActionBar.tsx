'use client';
import { useState } from 'react';
import { Action, AppDetail } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

const STYLE: Record<Action, { cls: string; needsRemark: boolean }> = {
  FORWARD: { cls: 'btn-primary', needsRemark: false },
  APPROVE: { cls: 'btn-success', needsRemark: false },
  REJECT: { cls: 'btn-danger-ghost', needsRemark: true },
  RETURN_TO_APPLICANT: { cls: 'btn-ghost', needsRemark: true },
  SEND_BACK: { cls: 'btn-ghost', needsRemark: true },
  RESUBMIT: { cls: 'btn-primary', needsRemark: false },
};

export function ActionBar({ app, onAct, busy, defaultRemarks }: {
  app: AppDetail; busy: boolean; defaultRemarks: Partial<Record<Action, string>>;
  onAct: (a: Action, remarks: string) => Promise<boolean>;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState<Action | null>(null);
  const [remarks, setRemarks] = useState('');
  if (app.allowedActions.length === 0) return null;

  const start = (a: Action) => { setRemarks(defaultRemarks[a] ?? ''); setOpen(a); };
  const confirm = async () => {
    if (!open) return;
    if (await onAct(open, remarks)) setOpen(null);
  };

  // Primary action last so it sits under the thumb on phones
  const isPrimary = (a: Action) => Number(STYLE[a].cls === 'btn-primary' || a === 'APPROVE');
  const ordered = [...app.allowedActions].sort((a, b) => isPrimary(a) - isPrimary(b));

  return (
    <>
      <div className="action-bar">
        <span className="action-note">{t('bar.note')}</span>
        {ordered.map((a) => (
          <button key={a} className={`btn ${STYLE[a].cls}`} disabled={busy} onClick={() => start(a)}>{t(`btn.${a}`)}</button>
        ))}
      </div>
      {open && (
        <div className="modal-bg" onClick={() => setOpen(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h3>{t(`btn.${open}`)}</h3>
            <p>{t(`prompt.${open}`)}</p>
            <textarea rows={4} autoFocus value={remarks} onChange={(e) => setRemarks(e.target.value)}
              placeholder={STYLE[open].needsRemark ? t('bar.required') : t('bar.optional')} />
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setOpen(null)}>{t('bar.cancel')}</button>
              <button className={`btn ${open === 'REJECT' ? 'btn-danger' : 'btn-primary'}`} disabled={busy || (STYLE[open].needsRemark && !remarks.trim())} onClick={confirm}>
                {busy ? t('bar.doing') : t('bar.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
