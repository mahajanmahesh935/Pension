'use client';
import { AppEvent } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

const ICON: Record<string, string> = {
  RECEIVED: '📥', DATA_SAVED: '💾', AI_ASSIST: '✨', FORWARD: '➡️', APPROVE: '✅', REJECT: '⛔',
  RETURN_TO_APPLICANT: '↩️', SEND_BACK: '⏪', RESUBMIT: '🔁',
};

export function History({ events }: { events: AppEvent[] }) {
  const { t, tk, dateTime } = useI18n();
  const text = (e: AppEvent) => {
    switch (e.type) {
      case 'RECEIVED':
        return t('hist.RECEIVED');
      case 'DATA_SAVED':
        return t('hist.saved', { stage: e.fromStage ? tk(`stage.${e.fromStage}`) : '' });
      case 'AI_ASSIST':
        return t('hist.ai', { task: tk(`task.${e.payload?.task}`) }) + (e.payload?.source === 'rules' ? t('hist.aiRules') : '');
      default: {
        const label = tk(`action.${e.type}`);
        return e.toStage && !['APPROVE', 'REJECT', 'RETURN_TO_APPLICANT'].includes(e.type) ? `${label} → ${tk(`stage.${e.toStage}`)}` : label;
      }
    }
  };
  return (
    <ol className="timeline">
      {[...events].reverse().map((e) => (
        <li key={e.id} className={`t-${e.type}`}>
          <span className="t-icon">{ICON[e.type] ?? '•'}</span>
          <div>
            <div className="t-title">{text(e)}</div>
            <small className="muted">
              {dateTime(e.at)} · {e.actor ? `${e.actor.name} (${tk(`role.${e.actor.role}`)})` : t('hist.system')}
            </small>
            {e.remarks && <div className="t-remarks">“{e.remarks}”</div>}
          </div>
        </li>
      ))}
    </ol>
  );
}
