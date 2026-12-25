import { RULES, requiredDocs } from '../config/scheme';
import { STAGE_META, isWorkStage } from '../config/workflow';
import { Application } from '../entities/application.entity';

export type CheckStatus = 'PASS' | 'FAIL' | 'CHECK';
/**
 * A rule check is returned as codes + parameters, not sentences, so the frontend can show it
 * in the officer's chosen language. `key` names the rule, `detail.code` the finding.
 */
export interface RuleCheck {
  key: 'ageMin' | 'ageBelow' | 'income' | 'residence' | 'widow' | 'disability' | 'documents' | 'field';
  status: CheckStatus;
  detail: { code: string; [param: string]: string | number | string[] };
}

const DAY = 24 * 60 * 60 * 1000;

export function ageOn(dob: string, on = new Date()): number {
  const d = new Date(dob);
  let age = on.getFullYear() - d.getFullYear();
  const m = on.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && on.getDate() < d.getDate())) age--;
  return age;
}

function docField(app: Application, type: string, field: string) {
  const d = app.documents.find((x) => x.type === type && x.provided);
  return d?.fields?.[field] ?? null;
}

/**
 * Deterministic eligibility checks against the scheme rules. These are the source of truth;
 * AI only explains them and looks for things rules cannot see (name variants, contradictions).
 */
export function eligibilityChecks(app: Application): RuleCheck[] {
  const checks: RuleCheck[] = [];
  const age = ageOn(app.dob);

  if (app.scheme === 'SHRAVANBAL') {
    checks.push({ key: 'ageMin', status: age >= RULES.shravanbalMinAge ? 'PASS' : 'FAIL', detail: { code: 'AGE', age } });
  } else {
    const ok = age < RULES.sgnyMaxAge;
    checks.push({ key: 'ageBelow', status: ok ? 'PASS' : 'CHECK', detail: { code: ok ? 'AGE' : 'AGE_SHIFT', age } });
  }

  // Income: field estimate > certificate > declaration
  const certIncome = docField(app, 'INCOME', 'annualIncome');
  const bpl = docField(app, 'INCOME', 'bpl');
  const fieldIncome = app.fieldReport?.estimatedAnnualIncome ?? null;
  const income = fieldIncome ?? (certIncome != null ? Number(certIncome) : app.declaredAnnualIncome);
  const source = fieldIncome != null ? 'FIELD' : certIncome != null ? 'CERT' : 'DECLARED';
  checks.push({
    key: 'income',
    status: bpl === 'YES' || income <= RULES.incomeLimitAnnual ? 'PASS' : 'FAIL',
    detail: bpl === 'YES' ? { code: 'BPL' } : { code: 'INCOME', amount: income, source },
  });

  const certYears = docField(app, 'RESIDENCE', 'years');
  const years = app.fieldReport?.residenceYearsObserved ?? (certYears != null ? Number(certYears) : app.declaredResidenceYears);
  checks.push({ key: 'residence', status: years >= RULES.minResidenceYears ? 'PASS' : 'FAIL', detail: { code: 'YEARS', years } });

  if (app.category === 'WIDOW') {
    const ok = app.documents.some((d) => d.type === 'DEATH_CERT' && d.provided);
    checks.push({ key: 'widow', status: ok ? 'PASS' : 'FAIL', detail: { code: ok ? 'ATTACHED' : 'NOT_ATTACHED' } });
  }
  if (app.category === 'DISABLED') {
    const pct = Number(docField(app, 'DISABILITY_CERT', 'percent') ?? 0);
    checks.push({
      key: 'disability',
      status: pct >= RULES.minDisabilityPercent ? 'PASS' : 'FAIL',
      detail: pct ? { code: 'PERCENT', pct } : { code: 'NO_CERT' },
    });
  }

  const missing = requiredDocs(app.category).filter((t) => !app.documents.some((d) => d.type === t && d.provided));
  const flagged = Object.entries(app.scrutiny?.checks ?? {}).filter(([, v]) => v !== 'OK').map(([k]) => k);
  checks.push({
    key: 'documents',
    status: missing.length ? 'FAIL' : flagged.length ? 'CHECK' : app.scrutiny ? 'PASS' : 'CHECK',
    detail: missing.length
      ? { code: 'MISSING', docs: missing }
      : flagged.length
        ? { code: 'FLAGGED', docs: flagged }
        : { code: app.scrutiny ? 'ALL_CHECKED' : 'PENDING' },
  });

  if (app.fieldReport) {
    const ok = app.fieldReport.applicantMet && app.fieldReport.livesAtAddress;
    checks.push({ key: 'field', status: ok ? 'PASS' : 'FAIL', detail: { code: ok ? 'FIELD_OK' : 'FIELD_FAIL' } });
  }
  return checks;
}

export type PriorityReason =
  | { code: 'OVERDUE'; n: number }
  | { code: 'DUE_SOON' }
  | { code: 'PENDING_DAYS'; n: number }
  | { code: 'AGE'; n: number }
  | { code: 'CATEGORY'; category: string }
  | { code: 'RETURNED_DAYS'; n: number }
  | { code: 'RESUBMITTED' };

export interface Priority {
  score: number;
  reasons: PriorityReason[];
  dueAt: string | null;
  overdueDays: number;
  daysInStage: number;
}

/** What needs attention first: overdue cases, very old applicants, disability, returning cases. */
export function priority(app: Application, now = new Date()): Priority {
  const reasons: PriorityReason[] = [];
  let score = 0;
  const daysInStage = Math.floor((now.getTime() - new Date(app.stageEnteredAt).getTime()) / DAY);
  let dueAt: string | null = null;
  let overdueDays = 0;

  if (isWorkStage(app.stage)) {
    const sla = STAGE_META[app.stage].slaDays ?? 7;
    const due = new Date(new Date(app.stageEnteredAt).getTime() + sla * DAY);
    dueAt = due.toISOString();
    overdueDays = Math.floor((now.getTime() - due.getTime()) / DAY);
    if (overdueDays > 0) {
      score += 40 + overdueDays * 5;
      reasons.push({ code: 'OVERDUE', n: overdueDays });
    } else if (overdueDays >= -1) {
      score += 20;
      reasons.push({ code: 'DUE_SOON' });
    }
  }
  const totalDays = Math.floor((now.getTime() - new Date(app.receivedAt).getTime()) / DAY);
  score += Math.min(totalDays, 60);
  if (totalDays > 30) reasons.push({ code: 'PENDING_DAYS', n: totalDays });

  const age = ageOn(app.dob);
  if (age >= 80) {
    score += 25;
    reasons.push({ code: 'AGE', n: age });
  }
  if (app.category === 'DISABLED' || app.category === 'WIDOW') {
    score += 15;
    reasons.push({ code: 'CATEGORY', category: app.category });
  }
  if (app.stage === 'RETURNED') {
    reasons.push({ code: 'RETURNED_DAYS', n: daysInStage });
  } else if (app.returnCount > 0) {
    score += 10;
    reasons.push({ code: 'RESUBMITTED' });
  }
  return { score, reasons, dueAt, overdueDays, daysInStage };
}
