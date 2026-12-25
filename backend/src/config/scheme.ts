/**
 * Scheme configuration for the Tahsil-level Special Assistance pension schemes of Maharashtra:
 *  - श्रावणबाळ सेवा राज्य निवृत्तीवेतन योजना (Shravanbal: age 65+)
 *  - संजय गांधी निराधार अनुदान योजना (SGNY: destitute below 65 — widows, persons with disability, etc.)
 *
 * The numbers below follow the commonly published eligibility criteria. They are kept here,
 * in one place, so the office can update them when a new GR (Government Resolution) is issued.
 */

export type SchemeCode = 'SHRAVANBAL' | 'SGNY';
export type Category = 'OLD_AGE' | 'WIDOW' | 'DISABLED' | 'DESTITUTE';

export const RULES = {
  incomeLimitAnnual: 21000, // ₹ per family per year (or BPL family)
  minResidenceYears: 15, // residence in Maharashtra
  shravanbalMinAge: 65,
  sgnyMaxAge: 65, // SGNY is for applicants below 65
  minDisabilityPercent: 40,
  monthlyBenefit: 1500, // ₹ per month, paid by DBT
};

export const SCHEME_LABELS: Record<SchemeCode, string> = {
  SHRAVANBAL: 'श्रावणबाळ सेवा राज्य निवृत्तीवेतन योजना',
  SGNY: 'संजय गांधी निराधार अनुदान योजना',
};

export const CATEGORY_LABELS: Record<Category, string> = {
  OLD_AGE: 'वृद्ध (६५+)',
  WIDOW: 'विधवा',
  DISABLED: 'दिव्यांग',
  DESTITUTE: 'निराधार',
};

export type DocType =
  | 'AADHAAR'
  | 'AGE_PROOF'
  | 'RESIDENCE'
  | 'INCOME'
  | 'BANK'
  | 'PHOTO'
  | 'DEATH_CERT'
  | 'DISABILITY_CERT';

export const DOC_LABELS: Record<DocType, string> = {
  AADHAAR: 'आधार कार्ड',
  AGE_PROOF: 'वयाचा पुरावा (जन्म दाखला / शाळा सोडल्याचा दाखला / वैद्यकीय दाखला)',
  RESIDENCE: 'रहिवासी दाखला (१५ वर्षे)',
  INCOME: 'उत्पन्नाचा दाखला / दारिद्र्यरेषेखालील (BPL) दाखला',
  BANK: 'बँक / पोस्ट खाते पासबुक',
  PHOTO: 'पासपोर्ट फोटो',
  DEATH_CERT: 'पतीचा मृत्यू दाखला',
  DISABILITY_CERT: 'दिव्यांग प्रमाणपत्र (UDID, ४०% किंवा अधिक)',
};

export function requiredDocs(category: Category): DocType[] {
  const base: DocType[] = ['AADHAAR', 'AGE_PROOF', 'RESIDENCE', 'INCOME', 'BANK', 'PHOTO'];
  if (category === 'WIDOW') base.push('DEATH_CERT');
  if (category === 'DISABLED') base.push('DISABILITY_CERT');
  return base;
}
