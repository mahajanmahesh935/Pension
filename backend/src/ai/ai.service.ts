import { Injectable, Logger } from '@nestjs/common';
import { existsSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import type { z } from 'zod';
import { CATEGORY_LABELS, DOC_LABELS, RULES, SCHEME_LABELS } from '../config/scheme';
import { Application } from '../entities/application.entity';
import { ageOn, eligibilityChecks } from '../applications/rules';
import * as fb from './fallback';
import { LANG_NAMES, Lang } from './lang';
import {
  AiResult,
  AiTask,
  FallbackReason,
  OrderSchema,
  PanchnamaSchema,
  RecommendationSchema,
  ScrutinySchema,
  VisitQuestionsSchema,
} from './schemas';

const SYSTEM = `You assist officers of a Tahsil (sub-district revenue) office in Maharashtra, India, who process applications for two state pension schemes: श्रावणबाळ सेवा राज्य निवृत्तीवेतन योजना (age ${RULES.shravanbalMinAge}+) and संजय गांधी निराधार अनुदान योजना (destitute persons below ${RULES.sgnyMaxAge}: widows, persons with ${RULES.minDisabilityPercent}%+ disability, others).
Key rules: annual family income up to ₹${RULES.incomeLimitAnnual} (or BPL), at least ${RULES.minResidenceYears} years residence in Maharashtra, benefit ₹${RULES.monthlyBenefit}/month by DBT.

How to help:
- Write officer-facing text (summaries, notes, questions, reasons) in the language the request names, in simple words a village-level worker reads easily. Keep it short.
- Official documents — the panchnama, sanction/rejection orders, and the message to the applicant — are always in formal Marathi (Devanagari), whatever the officer's language.
- You give suggestions; the officer decides. Never state that something is approved or rejected.
- Use only facts in the case data or notes. If something is not stated, say it is not stated; do not guess.
- Names on Indian documents often differ in script (Marathi vs English), honorifics (श्रीमती, बाई), spelling, or by including the father's/husband's name. Treat these as the same person when they plausibly are, and say so; flag real mismatches (different person, different surname, different date of birth).
- Codes in enums (OK, MISMATCH, ELIGIBLE, ...) stay in English exactly as specified.`;

type Schema = z.ZodType;

/** Credentials the SDK resolves on its own: env key/token, or a profile from `ant auth login`. */
function hasCredentials() {
  if (process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN || process.env.ANTHROPIC_PROFILE) return true;
  if (process.env.ANTHROPIC_FEDERATION_RULE_ID) return true;
  const dir = process.env.ANTHROPIC_CONFIG_DIR || join(homedir(), '.config', 'anthropic');
  return existsSync(dir);
}

@Injectable()
export class AiService {
  private readonly log = new Logger(AiService.name);
  private client: Anthropic | null = null;
  private disabledUntil = 0;
  private lastError: FallbackReason | null = null;
  readonly model = process.env.AI_MODEL || 'claude-opus-5-5';
  private readonly effort = (process.env.AI_EFFORT || 'low') as 'low' | 'medium' | 'high';

  constructor() {
    if ((process.env.AI_MODE || 'auto') === 'off') {
      this.lastError = 'OFF';
      return;
    }
    if (!hasCredentials()) {
      this.lastError = 'NO_CREDENTIALS';
      this.log.warn('No Claude credentials found (ANTHROPIC_API_KEY or `ant auth login`); AI assist runs in rule-based mode');
      return;
    }
    try {
      this.client = new Anthropic();
    } catch (e) {
      this.lastError = 'NO_CREDENTIALS';
      this.log.warn(`Claude not configured, AI assist runs in rule-based mode: ${(e as Error).message}`);
    }
  }

  status() {
    return {
      mode: this.client && Date.now() > this.disabledUntil ? 'claude' : 'rules',
      model: this.model,
      lastError: this.lastError,
    };
  }

  /** Case data sent to the model. Mobile number and Aadhaar number are never sent. */
  private caseData(app: Application) {
    return {
      appNo: app.appNo,
      scheme: SCHEME_LABELS[app.scheme],
      category: CATEGORY_LABELS[app.category],
      applicantName: app.applicantName,
      gender: app.gender,
      dob: app.dob,
      ageToday: ageOn(app.dob),
      village: app.village,
      taluka: app.taluka,
      district: app.district,
      declaredAnnualIncome: app.declaredAnnualIncome,
      declaredResidenceYears: app.declaredResidenceYears,
      documents: app.documents.map((d) => ({
        type: d.type,
        label: DOC_LABELS[d.type],
        provided: d.provided,
        fields: Object.fromEntries(Object.entries(d.fields ?? {}).filter(([k]) => !/aadhaar|account|mobile/i.test(k))),
      })),
      clerkScrutiny: app.scrutiny,
      fieldReport: app.fieldReport,
      reviewerNote: app.review,
    };
  }

  private async ask<S extends Schema>(task: AiTask, schema: S, prompt: string): Promise<{ ok: true; value: z.infer<S> } | { ok: false; error: FallbackReason }> {
    if (!this.client || Date.now() < this.disabledUntil) return { ok: false, error: this.lastError ?? 'NO_CREDENTIALS' };
    try {
      const res = await this.client.beta.messages.parse({
        model: this.model,
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: this.effort, format: betaZodOutputFormat(schema) },
        system: SYSTEM,
        messages: [{ role: 'user', content: prompt }],
      });
      if (res.stop_reason === 'refusal') return { ok: false, error: 'REFUSAL' };
      if (!res.parsed_output) return { ok: false, error: 'UNPARSEABLE' };
      this.lastError = null;
      return { ok: true, value: res.parsed_output as z.infer<S> };
    } catch (e) {
      const raw = (e as Error).message ?? '';
      const msg: FallbackReason =
        e instanceof Anthropic.APIError ? 'API_ERROR' : /authentication method|api.?key/i.test(raw) ? 'NO_CREDENTIALS' : 'UNREACHABLE';
      this.lastError = msg;
      // Credentials/permission problems will not fix themselves; stop trying for a while.
      if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError || !(e instanceof Anthropic.APIError)) {
        this.disabledUntil = Date.now() + 5 * 60 * 1000;
      }
      this.log.warn(`AI task ${task} failed (${msg}), using rules: ${raw}`);
      return { ok: false, error: msg };
    }
  }

  private async run<T>(task: AiTask, schema: Schema, prompt: string, fallback: () => T, lang: Lang): Promise<AiResult<T>> {
    const out = await this.ask(task, schema, `Officer's language: ${LANG_NAMES[lang]}.\n\n${prompt}`);
    const generatedAt = new Date().toISOString();
    if (!out.ok) {
      return { task, source: 'rules', fallbackReason: out.error, generatedAt, output: fallback() };
    }
    return { task, source: 'claude', model: this.model, generatedAt, output: out.value as T };
  }

  scrutiny(app: Application, lang: Lang = 'mr') {
    return this.run(
      'scrutiny',
      ScrutinySchema,
      `Stage: document scrutiny by the clerk.
Check each required document in the case: is it provided; does the name match the applicant (allowing script/honorific/spelling variants); does the date of birth or age agree with the application; do income and residence figures agree with the declaration. Give one finding per required document (use the document type codes). If anything must be brought by the applicant, write the deficiency message.

Case data:
${JSON.stringify(this.caseData(app), null, 2)}`,
      () => fb.scrutinyFallback(app, lang),
      lang,
    );
  }

  visitQuestions(app: Application, lang: Lang = 'mr') {
    return this.run(
      'visit_questions',
      VisitQuestionsSchema,
      `Stage: the Talathi is about to visit the applicant's home for field verification.
Based on this specific case (category, declared income and residence, anything doubtful in the clerk's scrutiny), list what this visit must confirm and 4-7 simple questions to ask the applicant or neighbours. Focus on what could make the case ineligible or what the documents left unclear.

Case data:
${JSON.stringify(this.caseData(app), null, 2)}`,
      () => fb.visitQuestionsFallback(app, lang),
      lang,
    );
  }

  panchnama(app: Application, notes: string, lang: Lang = 'mr') {
    return this.run(
      'panchnama',
      PanchnamaSchema,
      `Stage: field verification. The Talathi dictated or typed rough notes during the home visit (may mix Marathi and English, may be informal).
1. Write a formal Marathi स्थळ पाहणी पंचनामा using only what the notes say (village, date ${new Date().toLocaleDateString('en-IN')}, who was met, residence, family, income sources, land, witnesses).
2. Fill the structured fields from the notes; use null where the notes do not say. Income: convert to an annual rupee figure only if the notes give enough to do so.
3. List contradictions with the application data and facts the panchnama still needs.

Field notes:
"""${notes}"""

Case data:
${JSON.stringify(this.caseData(app), null, 2)}`,
      () => fb.panchnamaFallback(app, notes, lang),
      lang,
    );
  }

  recommendation(app: Application, lang: Lang = 'mr') {
    return this.run(
      'recommendation',
      RecommendationSchema,
      `Stage: eligibility review by the Naib Tahsildar.
The rule checks below were computed by the system from the scheme rules and are authoritative for numbers. Read them together with the clerk's scrutiny and the Talathi's field report, and suggest ELIGIBLE, NOT_ELIGIBLE or NEEDS_CLARIFICATION. Explain in a few lines, and list anything the officer should double-check (e.g. field report contradicting a certificate).

Rule checks:
${JSON.stringify(eligibilityChecks(app), null, 2)}

Case data:
${JSON.stringify(this.caseData(app), null, 2)}`,
      () => fb.recommendationFallback(app, lang),
      lang,
    );
  }

  order(app: Application, decision: 'APPROVE' | 'REJECT', reason?: string, lang: Lang = 'mr') {
    return this.run(
      'order',
      OrderSchema,
      `Stage: final decision by the Tahsildar (member-secretary of the taluka Sanjay Gandhi Yojana committee).
Draft a formal Marathi ${decision === 'APPROVE' ? 'sanction order (मंजुरी आदेश) granting ₹' + RULES.monthlyBenefit + ' per month by DBT' : 'rejection order (नामंजुरी आदेश) stating the reasons and that the applicant may appeal to the Sub-Divisional Officer within 30 days'}.
Include office header (Tahsildar, ${app.taluka}, ${app.district}), reference number संगायो/${app.appNo}, today's date ${new Date().toLocaleDateString('en-IN')}, subject, references (application, Talathi panchnama), the order, and the signature block. Do not invent facts beyond the case data.
${reason ? `Officer's reason: ${reason}` : ''}

Case data:
${JSON.stringify(this.caseData(app), null, 2)}`,
      () => fb.orderFallback(app, decision, reason),
      lang,
    );
  }
}
