'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActionBar } from '@/components/ActionBar';
import { History } from '@/components/History';
import { useSession } from '@/components/Session';
import {
  ChecksTable, FieldPanel, ReviewDraft, ReviewPanel, SanctionDraft, SanctionPanel, ScrutinyDraft, ScrutinyPanel,
} from '@/components/StagePanels';
import { Action, AiResult, AppDetail, FieldReport, Stage } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

const SECTION: Partial<Record<Stage, 'scrutiny' | 'fieldReport' | 'review' | 'sanction'>> = {
  SCRUTINY: 'scrutiny', FIELD_VERIFICATION: 'fieldReport', ELIGIBILITY_REVIEW: 'review', SANCTION: 'sanction',
};

function initialDraft(app: AppDetail): any {
  switch (app.stage) {
    case 'SCRUTINY': return { checks: {}, remarks: '', ...(app.scrutiny ?? {}) } as ScrutinyDraft;
    case 'FIELD_VERIFICATION': return {
      visitDate: new Date().toISOString().slice(0, 10), applicantMet: true, livesAtAddress: true,
      residenceYearsObserved: null, familyMembers: null, earningMembers: null, estimatedAnnualIncome: null,
      landHoldingHectare: null, witnesses: '', notes: '', panchnama: '', ...(app.fieldReport ?? {}),
    } as FieldReport;
    case 'ELIGIBILITY_REVIEW': return { recommendation: '', remarks: '', ...(app.review ?? {}) } as ReviewDraft;
    case 'SANCTION': return { orderText: '', ...(app.sanction ?? {}) } as SanctionDraft;
    default: return null;
  }
}

export default function ApplicationPage() {
  const { id } = useParams<{ id: string }>();
  const { meta, call } = useSession();
  const { t, tk, lang, date, money, reason, error } = useI18n();
  const [app, setApp] = useState<AppDetail | null>(null);
  const [draft, setDraft] = useState<any>(null);
  const [saved, setSaved] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState<string | null>(null);
  // Messages are kept as codes and translated when shown, so they follow a language switch.
  type Msg = { kind: 'danger'; err: unknown } | { kind: 'ok'; key: 'detail.savedToast' } | { kind: 'ok'; key: 'detail.actedToast'; action: Action; stage: Stage };
  const [msg, setMsg] = useState<Msg | null>(null);
  const fail = (e: unknown) => setMsg({ kind: 'danger', err: e });
  const msgText = (m: Msg) =>
    m.kind === 'danger' ? error(m.err)
    : m.key === 'detail.actedToast' ? t(m.key, { action: tk(`action.${m.action}`), stage: tk(`stage.${m.stage}`) })
    : t(m.key);

  const load = useCallback(async (resetDraft: boolean) => {
    const a = await call<AppDetail>(`/applications/${id}`);
    setApp(a);
    if (resetDraft) {
      const d = initialDraft(a);
      setDraft(d);
      setSaved(JSON.stringify(d));
    }
    return a;
  }, [call, id]);

  useEffect(() => { load(true).catch(fail); }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = useMemo(() => draft && JSON.stringify(draft) !== saved, [draft, saved]);
  const section = app ? SECTION[app.stage] : undefined;

  const save = async (quiet = false) => {
    if (!app || !section) return true;
    try {
      setBusy(true);
      const a = await call<AppDetail>(`/applications/${app.id}/data`, { method: 'PATCH', body: JSON.stringify({ [section]: draft }) });
      setApp(a);
      setSaved(JSON.stringify(draft));
      if (!quiet) setMsg({ kind: 'ok', key: 'detail.savedToast' });
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const runAi = async (task: string, body: object = {}): Promise<AiResult | null> => {
    if (!app) return null;
    setAiBusy(task);
    setMsg(null);
    try {
      const r = await call<AiResult>(`/applications/${app.id}/ai/${task}`, { method: 'POST', body: JSON.stringify({ ...body, lang }) });
      setApp((prev) => (prev ? { ...prev, ai: { ...prev.ai, [task]: r } } : prev));
      load(false).catch(() => {}); // refresh history, keep the draft
      return r;
    } catch (e) {
      fail(e);
      return null;
    } finally {
      setAiBusy(null);
    }
  };

  const act = async (action: Action, remarks: string) => {
    if (!app) return false;
    // Save the worker's form first so the decision uses what is on screen.
    if (app.canEdit && dirty && ['FORWARD', 'APPROVE'].includes(action) && !(await save(true))) return false;
    try {
      setBusy(true);
      const a = await call<AppDetail>(`/applications/${app.id}/actions`, { method: 'POST', body: JSON.stringify({ action, remarks }) });
      setApp(a);
      const d = initialDraft(a);
      setDraft(d);
      setSaved(JSON.stringify(d));
      setMsg({ kind: 'ok', key: 'detail.actedToast', action, stage: a.stage });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      setBusy(false);
    }
  };

  if (!app || !meta) return msg ? <div className={`alert ${msg.kind}`}>{msgText(msg)}</div> : <div className="muted">{t('common.loading')}</div>;

  const panelProps = { app, meta, draft, setDraft, runAi, aiBusy };
  const stepIdx = meta.workStages.indexOf(app.stage);
  const closed = ['APPROVED', 'REJECTED'].includes(app.stage);

  return (
    <div className="detail">
      <Link href="/" className="back">{t('detail.back')}</Link>

      <section className="card head-card">
        <div className="head-top">
          <div>
            <h1>{app.applicantName}</h1>
            <div className="muted">{t('common.years', { n: app.age })} · {app.gender === 'F' ? t('detail.female') : t('detail.male')} · {t('detail.place', { village: app.village, taluka: app.taluka })}</div>
          </div>
          <span className={`stage-pill big s-${app.stage}`}>{tk(`stage.${app.stage}`)}</span>
        </div>
        <div className="chips">
          <span className="chip">{tk(`scheme.${app.scheme}`)}</span>
          <span className="chip">{tk(`category.${app.category}`)}</span>
          <span className="chip mono">{app.appNo}</span>
          {app.priority.reasons.map((r, i) => <span key={i} className={`chip ${r.code === 'OVERDUE' || r.code === 'DUE_SOON' ? 'chip-danger' : 'chip-warn'}`}>{reason(r)}</span>)}
        </div>
        <ol className="stepper">
          {meta.workStages.map((s, i) => (
            <li key={s} className={closed || i < stepIdx ? 'done' : i === stepIdx ? 'current' : ''}>
              <span>{i + 1}</span><small>{tk(`stage.${s}`)}</small>
            </li>
          ))}
          <li className={closed ? (app.stage === 'APPROVED' ? 'done' : 'rejected') : ''}><span>{app.stage === 'REJECTED' ? '✕' : '✓'}</span><small>{t('detail.decision')}</small></li>
        </ol>
        {app.stage === 'RETURNED' && <div className="alert warn">{t('detail.returnedNote')}</div>}
        {app.stage === 'REJECTED' && app.decisionReason && <div className="alert danger">{t('detail.rejectedReason', { reason: app.decisionReason })}</div>}
        {app.stage === 'APPROVED' && <div className="alert ok">{t('detail.approvedNote', { amount: money(meta.rules.monthlyBenefit) })}</div>}
      </section>

      {msg && <div className={`alert ${msg.kind} sticky-msg`} onClick={() => setMsg(null)}>{msgText(msg)}</div>}

      {app.canEdit && draft && (
        <section className="card work-card">
          <div className="card-title">
            <h2>{t('detail.yourWork', { stage: tk(`stage.${app.stage}`) })}</h2>
            <small className="muted">{t('detail.due', { date: app.priority.dueAt ? date(app.priority.dueAt) : '-' })}</small>
          </div>
          {app.stage === 'SCRUTINY' && <ScrutinyPanel {...panelProps} />}
          {app.stage === 'FIELD_VERIFICATION' && <FieldPanel {...panelProps} />}
          {app.stage === 'ELIGIBILITY_REVIEW' && <ReviewPanel {...panelProps} />}
          {app.stage === 'SANCTION' && <SanctionPanel {...panelProps} />}
          <div className="save-row">
            <button className="btn btn-ghost" disabled={busy || !dirty} onClick={() => save()}>{dirty ? t('detail.save') : t('detail.saved')}</button>
          </div>
        </section>
      )}

      {!app.canEdit && !closed && app.stage !== 'RETURNED' && (
        <div className="alert info">{t('detail.viewOnly', { role: tk(`role.${meta.stages[app.stage].role}`) })}</div>
      )}

      <section className="card">
        <h2>{t('detail.applicant')}</h2>
        <dl className="kv two">
          <div><dt>{t('detail.dob')}</dt><dd>{date(app.dob)}</dd></div>
          <div><dt>{t('detail.mobile')}</dt><dd>{app.mobile ?? '-'}</dd></div>
          <div><dt>{t('detail.declIncome')}</dt><dd>{money(app.declaredAnnualIncome)}</dd></div>
          <div><dt>{t('detail.declRes')}</dt><dd>{t('common.years', { n: app.declaredResidenceYears })}</dd></div>
          <div><dt>{t('detail.received')}</dt><dd>{date(app.receivedAt)}</dd></div>
          <div><dt>{t('detail.district')}</dt><dd>{app.district}</dd></div>
        </dl>
        {!app.canEdit && <><h3>{t('detail.criteria')}</h3><ChecksTable checks={app.checks} rules={meta.rules} /></>}
        {!app.canEdit && app.fieldReport?.panchnama && (
          <details className="details"><summary>{t('detail.panchnama')}</summary><p className="pre" lang="mr">{app.fieldReport.panchnama}</p></details>
        )}
        {app.sanction?.orderText && app.stage === 'APPROVED' && (
          <details className="details"><summary>{t('detail.order')}</summary><p className="pre" lang="mr">{app.sanction.orderText}</p></details>
        )}
      </section>

      <section className="card">
        <h2>{t('detail.history')}</h2>
        <History events={app.events} />
      </section>

      <ActionBar app={app} onAct={act} busy={busy}
        defaultRemarks={{ RETURN_TO_APPLICANT: draft?.letter ?? '', REJECT: app.stage === 'ELIGIBILITY_REVIEW' ? draft?.remarks ?? '' : '' }} />
    </div>
  );
}
