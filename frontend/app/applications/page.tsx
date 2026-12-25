'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { AppCard } from '@/components/AppCard';
import { useSession } from '@/components/Session';
import { AppSummary, Stage } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

const FILTERS: (Stage | '')[] = ['', 'SCRUTINY', 'FIELD_VERIFICATION', 'ELIGIBILITY_REVIEW', 'SANCTION', 'RETURNED', 'APPROVED', 'REJECTED'];

function ListInner() {
  const { call } = useSession();
  const { t, tk } = useI18n();
  const params = useSearchParams();
  const router = useRouter();
  const stage = params.get('stage') ?? '';
  const mine = params.get('mine') === '1';
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<AppSummary[] | null>(null);

  useEffect(() => {
    const qs = new URLSearchParams();
    if (stage) qs.set('stage', stage);
    if (mine) qs.set('mine', '1');
    if (q) qs.set('q', q);
    const t = setTimeout(() => call<AppSummary[]>(`/applications?${qs}`).then(setRows), 200);
    return () => clearTimeout(t);
  }, [stage, mine, q, call]);

  const go = (s: string, m = mine) => {
    const qs = new URLSearchParams();
    if (s) qs.set('stage', s);
    if (m) qs.set('mine', '1');
    router.replace(`/applications?${qs}`);
  };

  return (
    <>
      <Link href="/" className="back">{t('list.home')}</Link>
      <h1>{t('list.title')}</h1>
      <input className="search" placeholder={t('list.search')} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="filters">
        <button className={`filter ${mine ? 'active' : ''}`} onClick={() => go(stage, !mine)}>{t('list.mine')}</button>
        {FILTERS.map((s) => (
          <button key={s} className={`filter ${stage === s ? 'active' : ''}`} onClick={() => go(s)}>
            {s ? tk(`stage.${s}`) : t('list.all')}
          </button>
        ))}
      </div>
      {!rows ? <div className="muted">{t('common.loading')}</div> : rows.length === 0 ? <div className="empty">{t('list.none')}</div> : (
        <div className="list">
          <small className="muted">{t('list.count', { n: rows.length })}</small>
          {rows.map((a) => <AppCard key={a.id} a={a} />)}
        </div>
      )}
    </>
  );
}

export default function ApplicationsPage() {
  return <Suspense><ListInner /></Suspense>;
}
