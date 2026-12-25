'use client';
import Link from 'next/link';
import { AppSummary } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

export function AppCard({ a }: { a: AppSummary }) {
  const { tk, t, date, reason } = useI18n();
  const overdue = a.priority.overdueDays > 0;
  return (
    <Link href={`/applications/${a.id}`} className={`app-card ${overdue ? 'is-overdue' : ''}`}>
      <div className="app-card-main">
        <div className="app-card-title">
          <b>{a.applicantName}</b>
          <span className="muted">· {t('common.years', { n: a.age })} · {a.village}</span>
        </div>
        <div className="app-card-sub">
          <span className={`stage-pill s-${a.stage}`}>{tk(`stage.${a.stage}`)}</span>
          <span className="muted">{tk(`category.${a.category}`)}</span>
          <span className="muted mono">{a.appNo}</span>
        </div>
        {a.priority.reasons.length > 0 && (
          <div className="chips">
            {a.priority.reasons.map((r, i) => (
              <span key={i} className={`chip ${r.code === 'OVERDUE' ? 'chip-danger' : r.code === 'DUE_SOON' ? 'chip-warn' : ''}`}>{reason(r)}</span>
            ))}
          </div>
        )}
      </div>
      <div className="app-card-side">
        {a.priority.dueAt && <small className="muted">{t('card.due')}<br />{date(a.priority.dueAt)}</small>}
        <span className="chev">›</span>
      </div>
    </Link>
  );
}
