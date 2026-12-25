'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AppCard } from '@/components/AppCard';
import { useSession } from '@/components/Session';
import { AppSummary, Role, Stage } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

interface Dashboard {
  stages: { stage: Stage; role: Role; count: number; overdue: number }[];
  returned: number;
  approvedThisMonth: number;
  rejectedThisMonth: number;
  myQueue: number;
  myOverdue: number;
  attention: AppSummary[];
  ai: { mode: 'claude' | 'rules'; model: string; lastError: string | null };
}

export default function Home() {
  const { user, call } = useSession();
  const { t, tk, error } = useI18n();
  const [d, setD] = useState<Dashboard | null>(null);
  const [err, setErr] = useState<unknown>(null);

  useEffect(() => {
    call<Dashboard>('/dashboard').then(setD).catch(setErr);
  }, [call]);

  if (err) return <div className="alert danger">{error(err)}</div>;
  if (!d || !user) return <div className="muted">{t('common.loading')}</div>;

  return (
    <>
      <section className="hero">
        <div>
          <h1>{t('dash.queue', { n: d.myQueue })}</h1>
          <p>{d.myOverdue > 0 ? <span className="text-danger">{t('dash.overdue', { n: d.myOverdue })}</span> : t('dash.onTime')}</p>
        </div>
        <Link href="/applications?mine=1" className="btn btn-primary">{t('dash.myAll')}</Link>
      </section>

      <h2 className="section-title">{t('dash.attention')}</h2>
      {d.attention.length === 0 ? (
        <div className="empty">{t('dash.none')}</div>
      ) : (
        <div className="list">{d.attention.map((a) => <AppCard key={a.id} a={a} />)}</div>
      )}

      <h2 className="section-title">{t('dash.office')}</h2>
      <div className="pipeline">
        {d.stages.map((s, i) => (
          <Link key={s.stage} href={`/applications?stage=${s.stage}`} className={`pipe ${s.role === user.role ? 'pipe-mine' : ''}`}>
            <span className="pipe-step">{i + 1}</span>
            <span className="pipe-label">{tk(`stage.${s.stage}`)}</span>
            <b className="pipe-count">{s.count}</b>
            <small className="muted">{tk(`role.${s.role}`)}</small>
            {s.overdue > 0 && <span className="chip chip-danger">{t('dash.overdueN', { n: s.overdue })}</span>}
          </Link>
        ))}
      </div>
      <div className="stats">
        <Link href="/applications?stage=RETURNED" className="stat"><b>{d.returned}</b><span>{t('dash.returned')}</span></Link>
        <Link href="/applications?stage=APPROVED" className="stat ok"><b>{d.approvedThisMonth}</b><span>{t('dash.approvedMonth')}</span></Link>
        <Link href="/applications?stage=REJECTED" className="stat bad"><b>{d.rejectedThisMonth}</b><span>{t('dash.rejectedMonth')}</span></Link>
      </div>
      <p className="hint">
        {d.ai.mode === 'claude' ? t('dash.aiClaude', { model: d.ai.model }) : t('dash.aiRules')} · {t('dash.aiNote')}
      </p>
    </>
  );
}
