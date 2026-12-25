export const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

export type Stage = 'SCRUTINY' | 'FIELD_VERIFICATION' | 'ELIGIBILITY_REVIEW' | 'SANCTION' | 'APPROVED' | 'REJECTED' | 'RETURNED';
export type Role = 'CLERK' | 'TALATHI' | 'NAIB_TAHSILDAR' | 'TAHSILDAR';
export type Action = 'FORWARD' | 'APPROVE' | 'REJECT' | 'RETURN_TO_APPLICANT' | 'SEND_BACK' | 'RESUBMIT';
export type DocCheck = 'OK' | 'MISMATCH' | 'MISSING' | 'UNCLEAR';

export interface User { id: number; name: string; role: Role; charge: string | null }

export interface Meta {
  stages: Record<Stage, { role: Role | null; slaDays: number | null }>;
  workStages: Stage[];
  rules: {
    incomeLimitAnnual: number; minResidenceYears: number; monthlyBenefit: number;
    shravanbalMinAge: number; sgnyMaxAge: number; minDisabilityPercent: number;
  };
  ai: { mode: 'claude' | 'rules'; model: string; lastError: string | null };
}

export type PriorityReason =
  | { code: 'OVERDUE' | 'PENDING_DAYS' | 'AGE' | 'RETURNED_DAYS'; n: number }
  | { code: 'DUE_SOON' | 'RESUBMITTED' }
  | { code: 'CATEGORY'; category: string };

export interface Priority { score: number; reasons: PriorityReason[]; dueAt: string | null; overdueDays: number; daysInStage: number }

export interface AppSummary {
  id: number; appNo: string; applicantName: string; scheme: string; category: string; village: string;
  age: number; stage: Stage; receivedAt: string; stageEnteredAt: string; priority: Priority;
}

export interface Doc { type: string; provided: boolean; fields: Record<string, string | number | null> }
export interface RuleCheck {
  key: string; status: 'PASS' | 'FAIL' | 'CHECK';
  detail: { code: string; [param: string]: string | number | string[] };
}

export interface FieldReport {
  visitDate: string; applicantMet: boolean; livesAtAddress: boolean;
  residenceYearsObserved: number | null; familyMembers: number | null; earningMembers: number | null;
  estimatedAnnualIncome: number | null; landHoldingHectare: number | null;
  witnesses: string; notes: string; panchnama: string;
}

export interface AppEvent {
  id: number; type: string; at: string; actor: { id: number; name: string; role: Role } | null;
  fromStage: Stage | null; toStage: Stage | null; remarks: string | null;
  payload: { task?: string; source?: string; model?: string; fallbackReason?: string; section?: string } | null;
}

export interface AiResult<T = any> { task: string; source: 'claude' | 'rules'; model?: string; fallbackReason?: string; generatedAt: string; output: T }

export interface AppDetail {
  id: number; appNo: string; scheme: string; category: string; applicantName: string; gender: string; dob: string; age: number;
  village: string; taluka: string; district: string; mobile: string | null;
  declaredAnnualIncome: number; declaredResidenceYears: number; documents: Doc[]; requiredDocs: string[];
  stage: Stage; receivedAt: string; stageEnteredAt: string; returnCount: number;
  scrutiny: { checks: Record<string, DocCheck>; remarks?: string } | null;
  fieldReport: FieldReport | null;
  review: { recommendation: 'ELIGIBLE' | 'NOT_ELIGIBLE' | ''; remarks: string } | null;
  sanction: { orderText: string } | null;
  ai: Record<string, AiResult>;
  decisionReason: string | null;
  priority: Priority; checks: RuleCheck[]; allowedActions: Action[]; canEdit: boolean; events: AppEvent[];
}

/** API error; `code`/`params` let the UI show the message in the officer's language. */
export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string, public params?: Record<string, unknown>) {
    super(message);
  }
}

export async function api<T>(path: string, userId: number | null, init: RequestInit = {}): Promise<T> {
  const res = await fetch(API + path, {
    ...init,
    headers: { 'content-type': 'application/json', ...(userId ? { 'x-user-id': String(userId) } : {}), ...(init.headers || {}) },
    cache: 'no-store',
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = Array.isArray(body.message) ? body.message.join(', ') : body.message;
    throw new ApiError(msg ?? '', res.status, body.code, body.params);
  }
  return body as T;
}
