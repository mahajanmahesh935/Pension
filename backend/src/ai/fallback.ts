/**
 * Rule-based versions of every AI task. Used when Claude is not configured, unreachable,
 * or declines. They are deliberately conservative: anything rules cannot judge is marked
 * UNCLEAR for the worker to check by hand.
 */
import { DOC_LABELS, RULES, SCHEME_LABELS, requiredDocs } from '../config/scheme';
import { Lang, describeCheck, tr } from './lang';
import { Application } from '../entities/application.entity';
import { ageOn, eligibilityChecks } from '../applications/rules';
import { OrderOut, PanchnamaOut, RecommendationOut, ScrutinyOut, VisitQuestionsOut } from './schemas';

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/(श्रीमती|श्री\.?|बाई|smt\.?|shri\.?|mr\.?|mrs\.?)/g, '')
    .replace(/[^\p{L}\p{N}]/gu, '');
const isDevanagari = (s: string) => /[\u0900-\u097F]/.test(s);
const today = () => new Date().toLocaleDateString('en-IN');

export function scrutinyFallback(app: Application, lang: Lang): ScrutinyOut {
  const findings: ScrutinyOut['docFindings'] = [];
  const need: string[] = [];
  for (const t of requiredDocs(app.category)) {
    const d = app.documents.find((x) => x.type === t);
    if (!d || !d.provided) {
      findings.push({ docType: t, status: 'MISSING', note: tr(lang, 'NOT_ATTACHED') });
      need.push(DOC_LABELS[t]);
      continue;
    }
    const name = d.fields?.name as string | undefined;
    if (!name) {
      findings.push({ docType: t, status: 'OK', note: tr(lang, 'ATTACHED') });
    } else if (isDevanagari(name) !== isDevanagari(app.applicantName)) {
      findings.push({ docType: t, status: 'UNCLEAR', note: tr(lang, 'NAME_SCRIPT', { name }) });
    } else if (norm(name) === norm(app.applicantName)) {
      findings.push({ docType: t, status: 'OK', note: tr(lang, 'NAME_MATCH') });
    } else {
      findings.push({ docType: t, status: 'MISMATCH', note: tr(lang, 'NAME_MISMATCH', { name }) });
    }
    const dob = d.fields?.dob as string | undefined;
    if (dob && dob !== app.dob) {
      findings.push({ docType: t, status: 'MISMATCH', note: tr(lang, 'DOB_MISMATCH', { dob, appDob: app.dob }) });
    }
  }
  const bad = findings.filter((f) => f.status !== 'OK').length;
  return {
    summary: bad ? tr(lang, 'SCRUTINY_ATTENTION', { n: bad }) : tr(lang, 'SCRUTINY_OK'),
    // The message to the applicant stays in Marathi.
    docFindings: findings,
    deficiencyLetter: need.length
      ? `नमस्कार ${app.applicantName}, आपल्या ${SCHEME_LABELS[app.scheme]} अर्ज क्र. ${app.appNo} साठी पुढील कागदपत्रे तहसील कार्यालय/सेतू केंद्रात सादर करावीत: ${need.join(', ')}. — तहसील कार्यालय, ${app.taluka}`
      : '',
  };
}

export function visitQuestionsFallback(app: Application, lang: Lang): VisitQuestionsOut {
  const q: VisitQuestionsOut['questions'] = [
    { question: tr(lang, 'Q_RES'), why: tr(lang, 'W_RES', { years: RULES.minResidenceYears }) },
    { question: tr(lang, 'Q_FAMILY'), why: tr(lang, 'W_FAMILY') },
    { question: tr(lang, 'Q_LAND'), why: tr(lang, 'W_LAND', { limit: '₹' + RULES.incomeLimitAnnual.toLocaleString('en-IN') }) },
  ];
  if (app.category === 'WIDOW') q.push({ question: tr(lang, 'Q_WIDOW'), why: tr(lang, 'W_WIDOW') });
  if (app.category === 'DISABLED') q.push({ question: tr(lang, 'Q_DISABLED'), why: tr(lang, 'W_DISABLED') });
  return {
    focusPoints: [tr(lang, 'FOCUS_MET'), tr(lang, 'FOCUS_RES'), tr(lang, 'FOCUS_INCOME')],
    questions: q,
  };
}

/** Very small keyword reader for field notes; real understanding needs Claude. */
export function panchnamaFallback(app: Application, notes: string, lang: Lang): PanchnamaOut {
  const num = (re: RegExp) => {
    const m = notes.match(re);
    return m ? Number(m[1].replace(/,/g, '')) : null;
  };
  const yearsObs = num(/(\d+)\s*(?:वर्ष|years?)/i);
  const income = num(/(?:₹|रु\.?|rs\.?)\s*([\d,]+)/i);
  return {
    panchnama:
      `स्थळ पाहणी पंचनामा\n\nआज दिनांक ${today()} रोजी मौजे ${app.village}, ता. ${app.taluka}, जि. ${app.district} येथे ` +
      `${SCHEME_LABELS[app.scheme]} अंतर्गत अर्जदार ${app.applicantName} यांच्या अर्जाच्या अनुषंगाने स्थळ पाहणी केली.\n\n` +
      `पाहणीतील नोंदी:\n${notes.trim()}\n\nवरील पंचनामा समक्ष पंचांसमोर करण्यात आला.\n\nतलाठी, सजा ${app.village}`,
    extracted: {
      applicantMet: null,
      livesAtAddress: null,
      residenceYearsObserved: yearsObs,
      familyMembers: null,
      earningMembers: null,
      estimatedAnnualIncome: income,
      landHoldingHectare: null,
    },
    contradictions: [],
    missingInfo: [tr(lang, 'PANCH_MISSING')],
  };
}

export function recommendationFallback(app: Application, lang: Lang): RecommendationOut {
  const checks = eligibilityChecks(app);
  const fails = checks.filter((c) => c.status === 'FAIL');
  const unsure = checks.filter((c) => c.status === 'CHECK');
  return {
    suggestion: fails.length ? 'NOT_ELIGIBLE' : unsure.length ? 'NEEDS_CLARIFICATION' : 'ELIGIBLE',
    summary: tr(lang, 'REC_SUMMARY', {
      name: app.applicantName,
      age: ageOn(app.dob),
      total: checks.length,
      pass: checks.filter((c) => c.status === 'PASS').length,
    }),
    reasons: checks.map((c) => describeCheck(lang, c)),
    risks: [...fails, ...unsure].map((c) => describeCheck(lang, c)),
  };
}

export function orderFallback(app: Application, decision: 'APPROVE' | 'REJECT', reason?: string): OrderOut {
  const head =
    `कार्यालय तहसीलदार, ${app.taluka}, जि. ${app.district}\n` +
    `क्र. संगायो/${app.appNo}\t\tदिनांक: ${today()}\n\n` +
    `विषय: ${SCHEME_LABELS[app.scheme]} अंतर्गत अर्जावर निर्णय.\n` +
    `संदर्भ: अर्ज क्र. ${app.appNo}, तलाठी सजा ${app.village} यांचा स्थळ पाहणी अहवाल.\n\n`;
  if (decision === 'APPROVE') {
    return {
      orderText:
        head +
        `आदेश\n\nउपरोक्त संदर्भान्वये श्री./श्रीमती ${app.applicantName}, रा. ${app.village}, ता. ${app.taluka} ` +
        `यांचा अर्ज पात्र ठरल्याने त्यांना ${SCHEME_LABELS[app.scheme]} अंतर्गत दरमहा ₹${RULES.monthlyBenefit} ` +
        `इतके अर्थसहाय्य मंजूर करण्यात येत आहे. अनुदान थेट लाभ हस्तांतरणाद्वारे (DBT) लाभार्थ्याच्या बँक खात्यात जमा होईल.\n\n` +
        `तहसीलदार तथा सदस्य सचिव\nसंजय गांधी योजना समिती, ${app.taluka}`,
    };
  }
  return {
    orderText:
      head +
      `आदेश\n\nउपरोक्त संदर्भान्वये श्री./श्रीमती ${app.applicantName}, रा. ${app.village} यांचा अर्ज पुढील कारणास्तव नामंजूर करण्यात येत आहे:\n` +
      `${reason || '[कारण लिहा]'}\n\n` +
      `या निर्णयाविरुद्ध अर्जदार ३० दिवसांच्या आत उपविभागीय अधिकारी यांच्याकडे अपील करू शकतात.\n\n` +
      `तहसीलदार तथा सदस्य सचिव\nसंजय गांधी योजना समिती, ${app.taluka}`,
  };
}
