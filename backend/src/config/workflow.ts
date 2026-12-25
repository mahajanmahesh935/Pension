/**
 * The workflow: four working stages at the Tahsil office, plus three end states.
 *
 *  SCRUTINY            कागदपत्र छाननी       — अव्वल कारकून (clerk, Sanjay Gandhi Yojana branch)
 *  FIELD_VERIFICATION  स्थळ पडताळणी          — तलाठी (village revenue officer)
 *  ELIGIBILITY_REVIEW  पात्रता तपासणी        — नायब तहसीलदार
 *  SANCTION            मंजुरी / अंतिम निर्णय — तहसीलदार (member-secretary of the taluka committee)
 *
 *  APPROVED / REJECTED                       — final
 *  RETURNED                                  — sent back to the applicant for missing documents;
 *                                              re-enters SCRUTINY when the applicant complies.
 */

export type Role = 'CLERK' | 'TALATHI' | 'NAIB_TAHSILDAR' | 'TAHSILDAR';
export type WorkStage = 'SCRUTINY' | 'FIELD_VERIFICATION' | 'ELIGIBILITY_REVIEW' | 'SANCTION';
export type Stage = WorkStage | 'APPROVED' | 'REJECTED' | 'RETURNED';

export const WORK_STAGES: WorkStage[] = ['SCRUTINY', 'FIELD_VERIFICATION', 'ELIGIBILITY_REVIEW', 'SANCTION'];

export const STAGE_META: Record<Stage, { label: string; role?: Role; slaDays?: number }> = {
  SCRUTINY: { label: 'कागदपत्र छाननी', role: 'CLERK', slaDays: 3 },
  FIELD_VERIFICATION: { label: 'स्थळ पडताळणी', role: 'TALATHI', slaDays: 7 },
  ELIGIBILITY_REVIEW: { label: 'पात्रता तपासणी', role: 'NAIB_TAHSILDAR', slaDays: 3 },
  SANCTION: { label: 'मंजुरी आदेश', role: 'TAHSILDAR', slaDays: 7 },
  APPROVED: { label: 'मंजूर' },
  REJECTED: { label: 'नामंजूर' },
  RETURNED: { label: 'अर्जदाराकडे परत' },
};

export const ROLE_LABELS: Record<Role, string> = {
  CLERK: 'अव्वल कारकून',
  TALATHI: 'तलाठी',
  NAIB_TAHSILDAR: 'नायब तहसीलदार',
  TAHSILDAR: 'तहसीलदार',
};

export type Action = 'FORWARD' | 'APPROVE' | 'REJECT' | 'RETURN_TO_APPLICANT' | 'SEND_BACK' | 'RESUBMIT';

export const ACTION_LABELS: Record<Action, string> = {
  FORWARD: 'पुढे पाठवले',
  APPROVE: 'मंजूर केले',
  REJECT: 'नामंजूर केले',
  RETURN_TO_APPLICANT: 'अर्जदाराकडे परत पाठवले',
  SEND_BACK: 'मागील टप्प्यावर परत पाठवले',
  RESUBMIT: 'अर्जदाराने पूर्तता केली — पुन्हा छाननीसाठी',
};

export function nextStage(s: WorkStage): WorkStage | null {
  const i = WORK_STAGES.indexOf(s);
  return i >= 0 && i < WORK_STAGES.length - 1 ? WORK_STAGES[i + 1] : null;
}

export function prevStage(s: WorkStage): WorkStage | null {
  const i = WORK_STAGES.indexOf(s);
  return i > 0 ? WORK_STAGES[i - 1] : null;
}

export function isWorkStage(s: Stage): s is WorkStage {
  return (WORK_STAGES as string[]).includes(s);
}

/** Which actions a role may take on an application currently at `stage`. */
export function allowedActions(stage: Stage, role: Role): Action[] {
  if (stage === 'RETURNED') return role === 'CLERK' ? ['RESUBMIT'] : [];
  if (!isWorkStage(stage) || STAGE_META[stage].role !== role) return [];
  const actions: Action[] = [];
  actions.push(stage === 'SANCTION' ? 'APPROVE' : 'FORWARD');
  actions.push('REJECT');
  if (stage === 'SCRUTINY' || stage === 'FIELD_VERIFICATION') actions.push('RETURN_TO_APPLICANT');
  if (prevStage(stage)) actions.push('SEND_BACK');
  return actions;
}
