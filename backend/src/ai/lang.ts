/**
 * Languages for officer-facing AI text. Official documents (panchnama, orders, the message to the
 * applicant) are always in Marathi, the administrative language of Maharashtra.
 */
import { RULES } from '../config/scheme';
import type { RuleCheck } from '../applications/rules';

export type Lang = 'mr' | 'en' | 'hi';
export const LANG_NAMES: Record<Lang, string> = { mr: 'Marathi (Devanagari)', en: 'simple English', hi: 'Hindi (Devanagari)' };

type Vars = Record<string, string | number>;
type Dict = Record<string, string>;

const inr = (n: number) => '₹' + Number(n).toLocaleString('en-IN');

const mr: Dict = {
  NOT_ATTACHED: 'कागदपत्र जोडलेले नाही.',
  ATTACHED: 'जोडले आहे.',
  NAME_MATCH: 'नाव जुळते.',
  NAME_SCRIPT: 'नाव "{name}" वेगळ्या लिपीत आहे — हाताने जुळवून पहा.',
  NAME_MISMATCH: 'नाव "{name}" अर्जातील नावाशी जुळत नाही.',
  DOB_MISMATCH: 'जन्मतारीख {dob} अर्जातील {appDob} शी जुळत नाही.',
  SCRUTINY_ATTENTION: '{n} बाबींवर लक्ष देणे आवश्यक आहे. नावे वेगळ्या लिपीत असल्यास नियम-आधारित तपासणी निर्णय देऊ शकत नाही.',
  SCRUTINY_OK: 'सर्व आवश्यक कागदपत्रे जोडलेली आहेत व नावे जुळतात.',
  FOCUS_MET: 'अर्जदार प्रत्यक्ष भेटणे',
  FOCUS_RES: 'पत्त्यावर राहणे व रहिवास कालावधी',
  FOCUS_INCOME: 'कुटुंबाचे खरे उत्पन्न',
  Q_RES: 'आपण या गावात किती वर्षांपासून राहता?',
  W_RES: '{years} वर्षे रहिवास',
  Q_FAMILY: 'घरात किती माणसे राहतात? कोण कमावते?',
  W_FAMILY: 'कौटुंबिक उत्पन्न',
  Q_LAND: 'शेती आहे का? किती? मजुरी/पेन्शन मिळते का?',
  W_LAND: 'उत्पन्न {limit} मर्यादा',
  Q_WIDOW: 'पतीचे निधन कधी झाले? पुनर्विवाह केला आहे का?',
  W_WIDOW: 'विधवा पात्रता',
  Q_DISABLED: 'दिव्यांगत्व प्रत्यक्ष दिसते का? UDID कार्ड आहे का?',
  W_DISABLED: 'दिव्यांग पात्रता',
  PANCH_MISSING: 'नियम-आधारित पद्धत नोंदी पूर्ण समजू शकत नाही — सर्व रकाने हाताने भरा.',
  REC_SUMMARY: '{name}, वय {age}. {total} पैकी {pass} निकष पूर्ण.',
  'C.ageMin': 'वय {min}+ : {age} वर्षे',
  'C.ageBelow': 'वय {max} पेक्षा कमी: {age} वर्षे',
  'C.income': 'उत्पन्न मर्यादा {limit}: {value}',
  'C.residence': 'रहिवास {min}+ वर्षे: {years} वर्षे',
  'C.widow': 'पतीचा मृत्यू दाखला: {value}',
  'C.disability': 'दिव्यांगत्व {min}%+: {value}',
  'C.documents': 'आवश्यक कागदपत्रे: {value}',
  'C.field': 'स्थळ पडताळणी: {value}',
  PASS: 'पूर्ण',
  FAIL: 'अपूर्ण',
  CHECK: 'तपासा',
  BPL: 'BPL कुटुंब',
};

const en: Dict = {
  NOT_ATTACHED: 'Document not attached.',
  ATTACHED: 'Attached.',
  NAME_MATCH: 'Name matches.',
  NAME_SCRIPT: 'Name "{name}" is in a different script — compare by hand.',
  NAME_MISMATCH: 'Name "{name}" does not match the application.',
  DOB_MISMATCH: 'Date of birth {dob} does not match {appDob} in the application.',
  SCRUTINY_ATTENTION: '{n} items need attention. Rules cannot compare names written in different scripts.',
  SCRUTINY_OK: 'All required documents are attached and names match.',
  FOCUS_MET: 'Meet the applicant in person',
  FOCUS_RES: 'Lives at the address, and for how long',
  FOCUS_INCOME: 'Actual family income',
  Q_RES: 'How many years have you lived in this village?',
  W_RES: '{years} years residence',
  Q_FAMILY: 'How many people live in the house? Who earns?',
  W_FAMILY: 'Family income',
  Q_LAND: 'Do you own farm land? How much? Any wages or pension?',
  W_LAND: 'Income limit {limit}',
  Q_WIDOW: 'When did your husband pass away? Have you remarried?',
  W_WIDOW: 'Widow eligibility',
  Q_DISABLED: 'Is the disability visible? Do you have a UDID card?',
  W_DISABLED: 'Disability eligibility',
  PANCH_MISSING: 'Rule-based mode cannot read the notes fully — fill every field by hand.',
  REC_SUMMARY: '{name}, age {age}. {pass} of {total} criteria met.',
  'C.ageMin': 'Age {min}+: {age} years',
  'C.ageBelow': 'Age below {max}: {age} years',
  'C.income': 'Income limit {limit}: {value}',
  'C.residence': 'Residence {min}+ years: {years} years',
  'C.widow': 'Husband’s death certificate: {value}',
  'C.disability': 'Disability {min}%+: {value}',
  'C.documents': 'Required documents: {value}',
  'C.field': 'Field verification: {value}',
  PASS: 'met',
  FAIL: 'not met',
  CHECK: 'check',
  BPL: 'BPL family',
};

const hi: Dict = {
  NOT_ATTACHED: 'दस्तावेज़ संलग्न नहीं है।',
  ATTACHED: 'संलग्न है।',
  NAME_MATCH: 'नाम मेल खाता है।',
  NAME_SCRIPT: 'नाम "{name}" अलग लिपि में है — हाथ से मिलाएँ।',
  NAME_MISMATCH: 'नाम "{name}" आवेदन से मेल नहीं खाता।',
  DOB_MISMATCH: 'जन्मतिथि {dob} आवेदन की {appDob} से मेल नहीं खाती।',
  SCRUTINY_ATTENTION: '{n} बातों पर ध्यान देना ज़रूरी है। अलग लिपि के नाम नियम-आधारित जाँच नहीं मिला सकती।',
  SCRUTINY_OK: 'सभी ज़रूरी दस्तावेज़ संलग्न हैं और नाम मेल खाते हैं।',
  FOCUS_MET: 'आवेदक से प्रत्यक्ष मिलना',
  FOCUS_RES: 'पते पर निवास और अवधि',
  FOCUS_INCOME: 'परिवार की वास्तविक आय',
  Q_RES: 'आप इस गाँव में कितने वर्षों से रहते हैं?',
  W_RES: '{years} वर्ष निवास',
  Q_FAMILY: 'घर में कितने लोग रहते हैं? कौन कमाता है?',
  W_FAMILY: 'पारिवारिक आय',
  Q_LAND: 'खेती है क्या? कितनी? मज़दूरी/पेंशन मिलती है?',
  W_LAND: 'आय सीमा {limit}',
  Q_WIDOW: 'पति का निधन कब हुआ? क्या पुनर्विवाह किया है?',
  W_WIDOW: 'विधवा पात्रता',
  Q_DISABLED: 'क्या दिव्यांगता प्रत्यक्ष दिखती है? UDID कार्ड है?',
  W_DISABLED: 'दिव्यांग पात्रता',
  PANCH_MISSING: 'नियम-आधारित पद्धति नोट्स पूरी तरह नहीं समझ सकती — सभी खाने हाथ से भरें।',
  REC_SUMMARY: '{name}, आयु {age}। {total} में से {pass} मानदंड पूरे।',
  'C.ageMin': 'आयु {min}+: {age} वर्ष',
  'C.ageBelow': 'आयु {max} से कम: {age} वर्ष',
  'C.income': 'आय सीमा {limit}: {value}',
  'C.residence': 'निवास {min}+ वर्ष: {years} वर्ष',
  'C.widow': 'पति का मृत्यु प्रमाणपत्र: {value}',
  'C.disability': 'दिव्यांगता {min}%+: {value}',
  'C.documents': 'ज़रूरी दस्तावेज़: {value}',
  'C.field': 'स्थल सत्यापन: {value}',
  PASS: 'पूरा',
  FAIL: 'अपूरा',
  CHECK: 'जाँचें',
  BPL: 'BPL परिवार',
};

const DICTS: Record<Lang, Dict> = { mr, en, hi };

export function tr(lang: Lang, key: string, vars: Vars = {}): string {
  const s = DICTS[lang]?.[key] ?? mr[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
}

/** One-line description of a rule check, for the rule-based recommendation. */
export function describeCheck(lang: Lang, c: RuleCheck): string {
  const d = c.detail;
  const status = tr(lang, c.status);
  const value =
    d.code === 'BPL' ? tr(lang, 'BPL') : d.code === 'INCOME' ? inr(Number(d.amount)) : d.code === 'PERCENT' ? `${d.pct}%` : status;
  return tr(lang, `C.${c.key}`, {
    min: c.key === 'ageMin' ? RULES.shravanbalMinAge : c.key === 'residence' ? RULES.minResidenceYears : RULES.minDisabilityPercent,
    max: RULES.sgnyMaxAge,
    limit: inr(RULES.incomeLimitAnnual),
    age: Number(d.age ?? 0),
    years: Number(d.years ?? 0),
    value,
  });
}
