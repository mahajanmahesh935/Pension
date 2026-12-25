'use client';
import { useState } from 'react';
import { AiResult, AppDetail, DocCheck, FieldReport, Meta, RuleCheck } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { AiButton, AiCard, AiTag, CopyButton, NumField, Segmented } from './ui';
import { DictationButton } from './Dictation';

export type RunAi = (task: string, body?: object) => Promise<AiResult | null>;

interface PanelProps<D> {
  app: AppDetail;
  meta: Meta;
  draft: D;
  setDraft: (d: D) => void;
  runAi: RunAi;
  aiBusy: string | null;
}

const CHECKS: DocCheck[] = ['OK', 'MISMATCH', 'UNCLEAR', 'MISSING'];
const CHECK_TONE: Record<DocCheck, string> = { OK: 'ok', MISMATCH: 'bad', UNCLEAR: 'warn', MISSING: 'bad' };

// ------------------------------------------------------------------ 1. Scrutiny
export type ScrutinyDraft = { checks: Record<string, DocCheck>; remarks: string; letter?: string };

export function ScrutinyPanel({ app, draft, setDraft, runAi, aiBusy }: PanelProps<ScrutinyDraft>) {
  const { t, tk, money, lang } = useI18n();
  const ai = app.ai.scrutiny as AiResult<{ summary: string; docFindings: { docType: string; status: DocCheck; note: string }[]; deficiencyLetter: string }> | undefined;
  const findings = (type: string) => ai?.output.docFindings.filter((f) => f.docType === type) ?? [];
  const options = CHECKS.map((c) => ({ value: c, label: t(`docCheck.${c}`), tone: CHECK_TONE[c] }));

  const applyAi = () => {
    if (!ai) return;
    const checks = { ...draft.checks };
    for (const type of app.requiredDocs) {
      const fs = findings(type);
      if (fs.length) checks[type] = fs.find((f) => f.status !== 'OK')?.status ?? 'OK';
    }
    setDraft({ ...draft, checks, letter: ai.output.deficiencyLetter });
  };

  return (
    <div className="panel-body">
      <p className="muted">{t('scr.intro')}</p>
      <AiButton busy={aiBusy === 'scrutiny'} onClick={() => runAi('scrutiny')}>{t('scr.aiBtn')}</AiButton>
      {ai && (
        <AiCard result={ai} title={t('scr.aiTitle')}>
          <p>{ai.output.summary}</p>
          <button type="button" className="btn btn-sm btn-ghost" onClick={applyAi}>{t('scr.apply')}</button>
        </AiCard>
      )}
      <div className="doc-list">
        {app.requiredDocs.map((type) => {
          const d = app.documents.find((x) => x.type === type);
          return (
            <div key={type} className={`doc ${!d?.provided ? 'doc-missing' : ''}`}>
              <div className="doc-head">
                <b>{tk(`doc.${type}`)}</b>
                {!d?.provided && <span className="chip chip-danger">{t('scr.notAttached')}</span>}
              </div>
              {d?.provided && Object.keys(d.fields).length > 0 && (
                <dl className="kv">
                  {Object.entries(d.fields).map(([k, v]) => (
                    <div key={k}><dt>{tk(`docField.${k}`)}</dt><dd>{k === 'annualIncome' ? money(Number(v)) : String(v)}</dd></div>
                  ))}
                </dl>
              )}
              {findings(type).map((f, i) => (
                <div key={i} className={`ai-inline s-${f.status}`}>✨ {t(`docCheck.${f.status}`)}: {f.note}</div>
              ))}
              <Segmented value={draft.checks[type]} options={options} onChange={(v) => setDraft({ ...draft, checks: { ...draft.checks, [type]: v } })} />
            </div>
          );
        })}
      </div>
      {(draft.letter || ai?.output.deficiencyLetter) && (
        <label className="field">
          <span>{t('scr.letter')} <CopyButton text={draft.letter ?? ''} /></span>
          <textarea rows={4} lang="mr" value={draft.letter ?? ''} onChange={(e) => setDraft({ ...draft, letter: e.target.value })} placeholder={t('scr.letterPh')} />
          <small className="muted">{t('scr.letterNote')}{lang !== 'mr' && ` ${t('ai.marathiDoc')}`}</small>
        </label>
      )}
      <label className="field">
        <span>{t('scr.remarks')}</span>
        <textarea rows={2} value={draft.remarks} onChange={(e) => setDraft({ ...draft, remarks: e.target.value })} />
      </label>
    </div>
  );
}

// ------------------------------------------------------------------ 2. Field verification
export function FieldPanel({ app, draft, setDraft, runAi, aiBusy }: PanelProps<FieldReport>) {
  const { t, lang } = useI18n();
  const q = app.ai.visit_questions as AiResult<{ focusPoints: string[]; questions: { question: string; why: string }[] }> | undefined;
  const p = app.ai.panchnama as AiResult<{ panchnama: string; extracted: Partial<FieldReport>; contradictions: string[]; missingInfo: string[] }> | undefined;
  const [aiFilled, setAiFilled] = useState<Set<string>>(new Set());
  const set = <K extends keyof FieldReport>(k: K, v: FieldReport[K]) => {
    setDraft({ ...draft, [k]: v });
    setAiFilled((s) => { const n = new Set(s); n.delete(k); return n; });
  };
  const yesNo = [{ value: 'Y' as const, label: t('common.yes'), tone: 'ok' }, { value: 'N' as const, label: t('common.no'), tone: 'bad' }];

  const makePanchnama = async () => {
    const r = (await runAi('panchnama', { notes: draft.notes })) as typeof p | null;
    if (!r) return;
    const next = { ...draft, panchnama: r.output.panchnama };
    const filled = new Set<string>();
    for (const [k, v] of Object.entries(r.output.extracted)) {
      if (v !== null && v !== undefined) { (next as any)[k] = v; filled.add(k); }
    }
    setDraft(next);
    setAiFilled(filled);
  };

  return (
    <div className="panel-body">
      <div className="step-block">
        <h4>{t('field.before')}</h4>
        <AiButton busy={aiBusy === 'visit_questions'} onClick={() => runAi('visit_questions')}>{t('field.qBtn')}</AiButton>
        {q && (
          <AiCard result={q} title={t('field.qTitle')}>
            <ul className="focus">{q.output.focusPoints.map((f) => <li key={f}>{f}</li>)}</ul>
            <ol className="questions">
              {q.output.questions.map((x) => <li key={x.question}><b>{x.question}</b><small className="muted"> — {x.why}</small></li>)}
            </ol>
          </AiCard>
        )}
      </div>

      <div className="step-block">
        <h4>{t('field.during')}</h4>
        <label className="field">
          <span>{t('field.notes')} <DictationButton onText={(s) => setDraft({ ...draft, notes: (draft.notes ? draft.notes + ' ' : '') + s })} /></span>
          <textarea rows={4} value={draft.notes} onChange={(e) => set('notes', e.target.value)} placeholder={t('field.notesPh')} />
        </label>
        <AiButton busy={aiBusy === 'panchnama'} onClick={makePanchnama}>{t('field.pBtn')}</AiButton>
        {p && (p.output.contradictions.length > 0 || p.output.missingInfo.length > 0) && (
          <AiCard result={p} title={t('field.attention')}>
            {p.output.contradictions.length > 0 && <><b className="text-danger">{t('field.contradictions')}</b><ul>{p.output.contradictions.map((c) => <li key={c}>{c}</li>)}</ul></>}
            {p.output.missingInfo.length > 0 && <><b>{t('field.missing')}</b><ul>{p.output.missingInfo.map((c) => <li key={c}>{c}</li>)}</ul></>}
          </AiCard>
        )}
      </div>

      <div className="step-block">
        <h4>{t('field.report')}</h4>
        <div className="grid2">
          <label className="field"><span>{t('field.visitDate')}</span><input type="date" value={draft.visitDate} onChange={(e) => set('visitDate', e.target.value)} /></label>
          <label className="field"><span>{t('field.witnesses')}</span><input value={draft.witnesses} onChange={(e) => set('witnesses', e.target.value)} /></label>
        </div>
        <div className="field">
          <span>{t('field.met')} {aiFilled.has('applicantMet') && <AiTag />}</span>
          <Segmented value={draft.applicantMet ? 'Y' : 'N'} options={yesNo} onChange={(v) => set('applicantMet', v === 'Y')} />
        </div>
        <div className="field">
          <span>{t('field.lives')} {aiFilled.has('livesAtAddress') && <AiTag />}</span>
          <Segmented value={draft.livesAtAddress ? 'Y' : 'N'} options={yesNo} onChange={(v) => set('livesAtAddress', v === 'Y')} />
        </div>
        <div className="grid2">
          <NumField label={t('field.resYears')} value={draft.residenceYearsObserved} onChange={(v) => set('residenceYearsObserved', v)} aiFilled={aiFilled.has('residenceYearsObserved')} />
          <NumField label={t('field.family')} value={draft.familyMembers} onChange={(v) => set('familyMembers', v)} aiFilled={aiFilled.has('familyMembers')} />
          <NumField label={t('field.earning')} value={draft.earningMembers} onChange={(v) => set('earningMembers', v)} aiFilled={aiFilled.has('earningMembers')} />
          <NumField label={t('field.income')} suffix="₹" value={draft.estimatedAnnualIncome} onChange={(v) => set('estimatedAnnualIncome', v)} aiFilled={aiFilled.has('estimatedAnnualIncome')} />
          <NumField label={t('field.land')} suffix={t('field.hectare')} value={draft.landHoldingHectare} onChange={(v) => set('landHoldingHectare', v)} aiFilled={aiFilled.has('landHoldingHectare')} />
        </div>
        <label className="field">
          <span>{t('field.panchnama')} {p && draft.panchnama === p.output.panchnama && <AiTag>{t('field.panchAi')}</AiTag>}</span>
          <textarea rows={8} lang="mr" value={draft.panchnama} onChange={(e) => set('panchnama', e.target.value)} />
          {lang !== 'mr' && <small className="muted">{t('ai.marathiDoc')}</small>}
        </label>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ 3. Eligibility review
export type ReviewDraft = { recommendation: 'ELIGIBLE' | 'NOT_ELIGIBLE' | ''; remarks: string };

export function ChecksTable({ checks, rules }: { checks: RuleCheck[]; rules: Meta['rules'] }) {
  const { checkLabel, checkDetail } = useI18n();
  const icon = { PASS: '✅', FAIL: '❌', CHECK: '⚠️' };
  return (
    <table className="checks">
      <tbody>
        {checks.map((c) => (
          <tr key={c.key} className={`c-${c.status}`}><td>{icon[c.status]}</td><td><b>{checkLabel(c, rules)}</b><br /><small>{checkDetail(c)}</small></td></tr>
        ))}
      </tbody>
    </table>
  );
}

export function ReviewPanel({ app, meta, draft, setDraft, runAi, aiBusy }: PanelProps<ReviewDraft>) {
  const { t, tk } = useI18n();
  const r = app.ai.recommendation as AiResult<{ suggestion: string; summary: string; reasons: string[]; risks: string[] }> | undefined;
  return (
    <div className="panel-body">
      <h4>{t('review.criteria')}</h4>
      <ChecksTable checks={app.checks} rules={meta.rules} />
      {app.fieldReport?.panchnama && (
        <details className="details"><summary>{t('review.readPanch')}</summary><p className="pre" lang="mr">{app.fieldReport.panchnama}</p></details>
      )}
      <AiButton busy={aiBusy === 'recommendation'} onClick={() => runAi('recommendation')}>{t('review.aiBtn')}</AiButton>
      {r && (
        <AiCard result={r} title={t('review.suggestion', { s: tk(`sugg.${r.output.suggestion}`) })}>
          <p>{r.output.summary}</p>
          {r.output.reasons.length > 0 && <><b>{t('review.reasons')}</b><ul>{r.output.reasons.map((x) => <li key={x}>{x}</li>)}</ul></>}
          {r.output.risks.length > 0 && <><b className="text-danger">{t('review.recheck')}</b><ul>{r.output.risks.map((x) => <li key={x}>{x}</li>)}</ul></>}
        </AiCard>
      )}
      <div className="field">
        <span>{t('review.yours')}</span>
        <Segmented value={draft.recommendation || undefined}
          options={[{ value: 'ELIGIBLE', label: t('review.eligible'), tone: 'ok' }, { value: 'NOT_ELIGIBLE', label: t('review.notEligible'), tone: 'bad' }]}
          onChange={(v) => setDraft({ ...draft, recommendation: v })} />
      </div>
      <label className="field"><span>{t('common.remarks')}</span><textarea rows={3} value={draft.remarks} onChange={(e) => setDraft({ ...draft, remarks: e.target.value })} /></label>
    </div>
  );
}

// ------------------------------------------------------------------ 4. Sanction
export type SanctionDraft = { orderText: string };

export function SanctionPanel({ app, meta, draft, setDraft, runAi, aiBusy }: PanelProps<SanctionDraft>) {
  const { t, lang } = useI18n();
  const [reason, setReason] = useState('');
  const o = app.ai.order as AiResult<{ orderText: string }> | undefined;
  const draftOrder = async (decision: 'APPROVE' | 'REJECT') => {
    const r = await runAi('order', { decision, reason: decision === 'REJECT' ? reason : undefined });
    if (r) setDraft({ orderText: (r.output as { orderText: string }).orderText });
  };
  return (
    <div className="panel-body">
      <h4>{t('detail.criteria')}</h4>
      <ChecksTable checks={app.checks} rules={meta.rules} />
      {app.review && (
        <div className={`alert ${app.review.recommendation === 'ELIGIBLE' ? 'ok' : 'danger'}`}>
          {t('sanction.naibRec')} <b>{app.review.recommendation === 'ELIGIBLE' ? t('review.eligible') : t('review.notEligible')}</b>{app.review.remarks && ` — ${app.review.remarks}`}
        </div>
      )}
      <h4>{t('sanction.draft')}</h4>
      <div className="row-wrap">
        <AiButton busy={aiBusy === 'order'} onClick={() => draftOrder('APPROVE')}>{t('sanction.approveDraft')}</AiButton>
      </div>
      <div className="row-wrap">
        <input className="grow" placeholder={t('sanction.reasonPh')} value={reason} onChange={(e) => setReason(e.target.value)} />
        <button type="button" className="btn btn-ghost" disabled={aiBusy === 'order' || !reason.trim()} onClick={() => draftOrder('REJECT')}>{t('sanction.rejectDraft')}</button>
      </div>
      {o && (
        <small className="muted">
          {o.source === 'claude' ? t('sanction.aiDraft') : t('sanction.ruleDraft')} — {t('sanction.draftNote')}
          {lang !== 'mr' && ` ${t('ai.marathiDoc')}`}
        </small>
      )}
      <label className="field">
        <span>{t('sanction.orderText')}</span>
        <textarea rows={14} className="order" lang="mr" value={draft.orderText} onChange={(e) => setDraft({ orderText: e.target.value })} />
      </label>
    </div>
  );
}
