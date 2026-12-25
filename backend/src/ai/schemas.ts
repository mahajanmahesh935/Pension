import { z } from 'zod';

export const AI_TASKS = ['scrutiny', 'visit_questions', 'panchnama', 'recommendation', 'order'] as const;
export type AiTask = (typeof AI_TASKS)[number];

/** Stage at which each AI task is offered. */
export const TASK_STAGE: Record<AiTask, string> = {
  scrutiny: 'SCRUTINY',
  visit_questions: 'FIELD_VERIFICATION',
  panchnama: 'FIELD_VERIFICATION',
  recommendation: 'ELIGIBILITY_REVIEW',
  order: 'SANCTION',
};

export const ScrutinySchema = z.object({
  summary: z.string().describe('2-3 short sentences in the officer’s language: overall state of the documents'),
  docFindings: z.array(
    z.object({
      docType: z.string().describe('Document type code, e.g. AADHAAR, AGE_PROOF'),
      status: z.enum(['OK', 'MISMATCH', 'MISSING', 'UNCLEAR']),
      note: z.string().describe('One short sentence in the officer’s language explaining the status'),
    }),
  ),
  deficiencyLetter: z
    .string()
    .describe('If anything is missing or mismatched: a short, polite message to the applicant, always in Marathi (SMS-length, plain words) listing exactly what to bring. Empty string if nothing is needed.'),
});

export const VisitQuestionsSchema = z.object({
  focusPoints: z.array(z.string()).describe('2-4 points, in the officer’s language, the Talathi must confirm on this visit'),
  questions: z.array(
    z.object({
      question: z.string().describe('Simple question to ask the applicant or neighbours, in the officer’s language'),
      why: z.string().describe('Very short reason, in the officer’s language'),
    }),
  ),
});

export const PanchnamaSchema = z.object({
  panchnama: z.string().describe('Formal panchnama (स्थळ पाहणी पंचनामा), always in Marathi, based only on the notes'),
  extracted: z.object({
    applicantMet: z.boolean().nullable(),
    livesAtAddress: z.boolean().nullable(),
    residenceYearsObserved: z.number().nullable(),
    familyMembers: z.number().nullable(),
    earningMembers: z.number().nullable(),
    estimatedAnnualIncome: z.number().nullable(),
    landHoldingHectare: z.number().nullable(),
  }),
  contradictions: z.array(z.string()).describe('In the officer’s language: where the notes contradict the application. Empty if none.'),
  missingInfo: z.array(z.string()).describe('In the officer’s language: facts a panchnama needs that the notes do not state'),
});

export const RecommendationSchema = z.object({
  suggestion: z.enum(['ELIGIBLE', 'NOT_ELIGIBLE', 'NEEDS_CLARIFICATION']),
  summary: z.string().describe('3-4 sentences for the officer, in the officer’s language'),
  reasons: z.array(z.string()),
  risks: z.array(z.string()).describe('In the officer’s language: things to double-check before deciding'),
});

export const OrderSchema = z.object({
  orderText: z.string().describe('Complete order text, always in Marathi, ready for the officer to edit and sign'),
});

export type ScrutinyOut = z.infer<typeof ScrutinySchema>;
export type VisitQuestionsOut = z.infer<typeof VisitQuestionsSchema>;
export type PanchnamaOut = z.infer<typeof PanchnamaSchema>;
export type RecommendationOut = z.infer<typeof RecommendationSchema>;
export type OrderOut = z.infer<typeof OrderSchema>;

export interface AiResult<T = unknown> {
  task: AiTask;
  source: 'claude' | 'rules';
  model?: string;
  generatedAt: string;
  output: T;
  /** Why the rule-based version was used, when it was */
  fallbackReason?: FallbackReason;
}

export type FallbackReason = 'OFF' | 'NO_CREDENTIALS' | 'API_ERROR' | 'UNREACHABLE' | 'REFUSAL' | 'UNPARSEABLE';
