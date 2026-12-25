/* Fictional demo data: Mulshi taluka, Pune district. All names and numbers are invented. */
import type { ApplicationDocument, FieldReport } from '../entities/application.entity';
import type { Category, SchemeCode } from '../config/scheme';
import type { Role, Stage } from '../config/workflow';

export const USERS: { name: string; role: Role; charge: string | null }[] = [
  { name: 'सुनीता जाधव', role: 'CLERK', charge: 'संजय गांधी योजना शाखा' },
  { name: 'राजेंद्र पाटील', role: 'TALATHI', charge: 'सजा पौड' },
  { name: 'अमोल देशमुख', role: 'NAIB_TAHSILDAR', charge: 'संजय गांधी योजना' },
  { name: 'प्रिया कुलकर्णी', role: 'TAHSILDAR', charge: 'मुळशी' },
];

interface DocOpts {
  aadhaarName?: string;
  ageProofName?: string;
  ageProofDob?: string;
  bankName?: string;
  income?: number;
  bpl?: boolean;
  years?: number;
  missing?: string[];
  deathCert?: boolean;
  disabilityPercent?: number;
}

export function docs(name: string, dob: string, o: DocOpts = {}): ApplicationDocument[] {
  const m = new Set(o.missing ?? []);
  const list: ApplicationDocument[] = [
    { type: 'AADHAAR', provided: !m.has('AADHAAR'), fields: { name: o.aadhaarName ?? name, dob, aadhaarLast4: 'XXXX' } },
    { type: 'AGE_PROOF', provided: !m.has('AGE_PROOF'), fields: { name: o.ageProofName ?? name, dob: o.ageProofDob ?? dob, kind: 'शाळा सोडल्याचा दाखला' } },
    { type: 'RESIDENCE', provided: !m.has('RESIDENCE'), fields: { name, years: o.years ?? 30, issuedBy: 'ग्रामपंचायत' } },
    { type: 'INCOME', provided: !m.has('INCOME'), fields: { name, annualIncome: o.income ?? 15000, bpl: o.bpl ? 'YES' : 'NO', issuedBy: 'तहसीलदार मुळशी' } },
    { type: 'BANK', provided: !m.has('BANK'), fields: { name: o.bankName ?? name, bank: 'बँक ऑफ महाराष्ट्र, पौड', ifsc: 'MAHB000XXXX' } },
    { type: 'PHOTO', provided: !m.has('PHOTO'), fields: {} },
  ];
  if (o.deathCert !== undefined) list.push({ type: 'DEATH_CERT', provided: o.deathCert, fields: o.deathCert ? { deceased: 'पती', date: '2021-03-14' } : {} });
  if (o.disabilityPercent !== undefined) list.push({ type: 'DISABILITY_CERT', provided: true, fields: { name, percent: o.disabilityPercent, udid: 'MH25XXXXXXXX' } });
  return list;
}

export interface SeedApp {
  scheme: SchemeCode;
  category: Category;
  applicantName: string;
  gender: 'F' | 'M';
  dob: string;
  village: string;
  declaredAnnualIncome: number;
  declaredResidenceYears: number;
  documents: ApplicationDocument[];
  receivedDaysAgo: number;
  /** stage path with days-ago at which each stage was entered (after SCRUTINY) */
  path: { stage: Stage; daysAgo: number; remarks?: string }[];
  fieldReport?: FieldReport;
  reviewRec?: 'ELIGIBLE' | 'NOT_ELIGIBLE';
}

const fr = (o: Partial<FieldReport>): FieldReport => ({
  visitDate: new Date().toISOString().slice(0, 10),
  applicantMet: true,
  livesAtAddress: true,
  residenceYearsObserved: 30,
  familyMembers: 2,
  earningMembers: 0,
  estimatedAnnualIncome: 12000,
  landHoldingHectare: 0,
  witnesses: 'सरपंच व शेजारी',
  notes: '',
  panchnama: '',
  ...o,
});

export const APPS: SeedApp[] = [
  // ---------- SCRUTINY ----------
  {
    scheme: 'SHRAVANBAL', category: 'OLD_AGE', applicantName: 'शांताबाई रामचंद्र मोरे', gender: 'F', dob: '1951-06-12', village: 'पौड',
    declaredAnnualIncome: 14000, declaredResidenceYears: 50,
    documents: docs('शांताबाई रामचंद्र मोरे', '1951-06-12', { aadhaarName: 'Shantabai Ramchandra More', bankName: 'SHANTABAI R MORE', years: 50, income: 14000 }),
    receivedDaysAgo: 6, path: [{ stage: 'SCRUTINY', daysAgo: 6 }],
  },
  {
    scheme: 'SGNY', category: 'WIDOW', applicantName: 'गंगुबाई विठ्ठल शिंदे', gender: 'F', dob: '1974-02-03', village: 'घोटावडे',
    declaredAnnualIncome: 18000, declaredResidenceYears: 32,
    documents: docs('गंगुबाई विठ्ठल शिंदे', '1974-02-03', { deathCert: false, income: 18000, years: 32 }),
    receivedDaysAgo: 2, path: [{ stage: 'SCRUTINY', daysAgo: 2 }],
  },
  {
    scheme: 'SHRAVANBAL', category: 'OLD_AGE', applicantName: 'बाबुराव दगडू कदम', gender: 'M', dob: '1958-09-20', village: 'कोळवण',
    declaredAnnualIncome: 16000, declaredResidenceYears: 66,
    documents: docs('बाबुराव दगडू कदम', '1958-09-20', { ageProofDob: '1962-09-20', income: 16000, years: 66 }),
    receivedDaysAgo: 3, path: [{ stage: 'SCRUTINY', daysAgo: 3 }],
  },
  {
    scheme: 'SGNY', category: 'DISABLED', applicantName: 'संतोष मारुती गायकवाड', gender: 'M', dob: '1990-11-08', village: 'माले',
    declaredAnnualIncome: 10000, declaredResidenceYears: 34,
    documents: docs('संतोष मारुती गायकवाड', '1990-11-08', { disabilityPercent: 60, bpl: true, income: 10000, years: 34, bankName: 'SANTOSH M GAIKWAD' }),
    receivedDaysAgo: 1, path: [{ stage: 'SCRUTINY', daysAgo: 1 }],
  },
  {
    scheme: 'SHRAVANBAL', category: 'OLD_AGE', applicantName: 'यमुनाबाई हरिभाऊ ढमाले', gender: 'F', dob: '1940-01-15', village: 'भूगाव',
    declaredAnnualIncome: 9000, declaredResidenceYears: 60,
    documents: docs('यमुनाबाई हरिभाऊ ढमाले', '1940-01-15', { income: 9000, years: 60, bpl: true }),
    receivedDaysAgo: 4, path: [{ stage: 'SCRUTINY', daysAgo: 4 }],
  },
  // ---------- FIELD VERIFICATION ----------
  {
    scheme: 'SHRAVANBAL', category: 'OLD_AGE', applicantName: 'लक्ष्मण सखाराम वाघ', gender: 'M', dob: '1955-04-01', village: 'पौड',
    declaredAnnualIncome: 20000, declaredResidenceYears: 45,
    documents: docs('लक्ष्मण सखाराम वाघ', '1955-04-01', { income: 20000, years: 45, aadhaarName: 'Laxman Sakharam Wagh' }),
    receivedDaysAgo: 14, path: [{ stage: 'SCRUTINY', daysAgo: 14 }, { stage: 'FIELD_VERIFICATION', daysAgo: 10 }],
  },
  {
    scheme: 'SGNY', category: 'WIDOW', applicantName: 'सविता अशोक भोसले', gender: 'F', dob: '1980-07-22', village: 'मुठा',
    declaredAnnualIncome: 15000, declaredResidenceYears: 20,
    documents: docs('सविता अशोक भोसले', '1980-07-22', { deathCert: true, income: 15000, years: 20 }),
    receivedDaysAgo: 8, path: [{ stage: 'SCRUTINY', daysAgo: 8 }, { stage: 'FIELD_VERIFICATION', daysAgo: 5 }],
  },
  {
    scheme: 'SHRAVANBAL', category: 'OLD_AGE', applicantName: 'सखुबाई नामदेव केदारी', gender: 'F', dob: '1943-12-10', village: 'लवळे',
    declaredAnnualIncome: 8000, declaredResidenceYears: 70,
    documents: docs('सखुबाई नामदेव केदारी', '1943-12-10', { income: 8000, years: 70, bpl: true }),
    receivedDaysAgo: 5, path: [{ stage: 'SCRUTINY', daysAgo: 5 }, { stage: 'FIELD_VERIFICATION', daysAgo: 2 }],
  },
  // ---------- ELIGIBILITY REVIEW ----------
  {
    scheme: 'SHRAVANBAL', category: 'OLD_AGE', applicantName: 'दत्तात्रय भिकाजी साठे', gender: 'M', dob: '1953-03-05', village: 'घोटावडे',
    declaredAnnualIncome: 19000, declaredResidenceYears: 55,
    documents: docs('दत्तात्रय भिकाजी साठे', '1953-03-05', { income: 19000, years: 55 }),
    receivedDaysAgo: 20, path: [{ stage: 'SCRUTINY', daysAgo: 20 }, { stage: 'FIELD_VERIFICATION', daysAgo: 17 }, { stage: 'ELIGIBILITY_REVIEW', daysAgo: 5 }],
    fieldReport: fr({
      residenceYearsObserved: 55, familyMembers: 4, earningMembers: 1, estimatedAnnualIncome: 48000, landHoldingHectare: 1.2,
      notes: 'मुलगा MIDC मध्ये कंत्राटी कामगार, महिना अंदाजे ४००० पगार. १.२ हेक्टर शेती, भात.',
      panchnama: 'मौजे घोटावडे येथे अर्जदार श्री. दत्तात्रय भिकाजी साठे यांच्या घरी भेट दिली. अर्जदार प्रत्यक्ष भेटले. कुटुंबात ४ सदस्य असून मुलगा MIDC मध्ये कंत्राटी कामगार आहे (अंदाजे ₹४,००० प्रतिमाह). १.२ हेक्टर भात शेती आहे. पंच: सरपंच व शेजारी.',
    }),
  },
  {
    scheme: 'SGNY', category: 'DISABLED', applicantName: 'पूजा राजू ओव्हाळ', gender: 'F', dob: '1995-05-30', village: 'माले',
    declaredAnnualIncome: 12000, declaredResidenceYears: 29,
    documents: docs('पूजा राजू ओव्हाळ', '1995-05-30', { disabilityPercent: 75, income: 12000, years: 29 }),
    receivedDaysAgo: 12, path: [{ stage: 'SCRUTINY', daysAgo: 12 }, { stage: 'FIELD_VERIFICATION', daysAgo: 10 }, { stage: 'ELIGIBILITY_REVIEW', daysAgo: 1 }],
    fieldReport: fr({
      residenceYearsObserved: 29, familyMembers: 3, earningMembers: 1, estimatedAnnualIncome: 12000,
      notes: 'अर्जदार व्हीलचेअरवर. वडील शेतमजूर.',
      panchnama: 'मौजे माले येथे अर्जदार कु. पूजा राजू ओव्हाळ यांच्या घरी भेट दिली. अर्जदार व्हीलचेअरचा वापर करतात. वडील शेतमजूर असून कौटुंबिक उत्पन्न अंदाजे ₹१२,००० वार्षिक आहे. कुटुंब गेली २९ वर्षे गावात राहते. पंच: पोलीस पाटील व शेजारी.',
    }),
  },
  // ---------- SANCTION ----------
  {
    scheme: 'SHRAVANBAL', category: 'OLD_AGE', applicantName: 'रखमाबाई गणपत जगताप', gender: 'F', dob: '1946-08-18', village: 'पौड',
    declaredAnnualIncome: 10000, declaredResidenceYears: 60,
    documents: docs('रखमाबाई गणपत जगताप', '1946-08-18', { income: 10000, years: 60, bpl: true }),
    receivedDaysAgo: 25, path: [{ stage: 'SCRUTINY', daysAgo: 25 }, { stage: 'FIELD_VERIFICATION', daysAgo: 22 }, { stage: 'ELIGIBILITY_REVIEW', daysAgo: 15 }, { stage: 'SANCTION', daysAgo: 12 }],
    fieldReport: fr({ residenceYearsObserved: 60, familyMembers: 1, notes: 'एकट्या राहतात.', panchnama: 'मौजे पौड येथे अर्जदार श्रीमती रखमाबाई गणपत जगताप यांच्या घरी भेट दिली. त्या एकट्या राहतात, उत्पन्नाचे साधन नाही. पंच: सरपंच व शेजारी.' }),
    reviewRec: 'ELIGIBLE',
  },
  {
    scheme: 'SGNY', category: 'WIDOW', applicantName: 'मंगल सुरेश कांबळे', gender: 'F', dob: '1978-10-02', village: 'भूगाव',
    declaredAnnualIncome: 16000, declaredResidenceYears: 25,
    documents: docs('मंगल सुरेश कांबळे', '1978-10-02', { deathCert: true, income: 16000, years: 25 }),
    receivedDaysAgo: 16, path: [{ stage: 'SCRUTINY', daysAgo: 16 }, { stage: 'FIELD_VERIFICATION', daysAgo: 14 }, { stage: 'ELIGIBILITY_REVIEW', daysAgo: 6 }, { stage: 'SANCTION', daysAgo: 3 }],
    fieldReport: fr({ residenceYearsObserved: 25, familyMembers: 3, earningMembers: 1, estimatedAnnualIncome: 16000, notes: 'शिवणकाम करतात.', panchnama: 'मौजे भूगाव येथे अर्जदार श्रीमती मंगल सुरेश कांबळे यांच्या घरी भेट दिली. पतीचे निधन २०२१ मध्ये झाले. शिवणकामातून अंदाजे ₹१६,००० वार्षिक उत्पन्न. दोन शाळकरी मुले. पंच: सरपंच व शेजारी.' }),
    reviewRec: 'ELIGIBLE',
  },
  // ---------- CLOSED / RETURNED ----------
  {
    scheme: 'SHRAVANBAL', category: 'OLD_AGE', applicantName: 'विठाबाई तुकाराम घुले', gender: 'F', dob: '1948-02-11', village: 'कोळवण',
    declaredAnnualIncome: 12000, declaredResidenceYears: 55,
    documents: docs('विठाबाई तुकाराम घुले', '1948-02-11', { income: 12000, years: 55 }),
    receivedDaysAgo: 30, path: [{ stage: 'SCRUTINY', daysAgo: 30 }, { stage: 'FIELD_VERIFICATION', daysAgo: 27 }, { stage: 'ELIGIBILITY_REVIEW', daysAgo: 20 }, { stage: 'SANCTION', daysAgo: 18 }, { stage: 'APPROVED', daysAgo: 4, remarks: 'समिती बैठक मंजुरी' }],
    fieldReport: fr({ panchnama: 'स्थळ पाहणी केली, अर्जदार पात्र.' }), reviewRec: 'ELIGIBLE',
  },
  {
    scheme: 'SHRAVANBAL', category: 'OLD_AGE', applicantName: 'हनुमंत बाळू मरगळे', gender: 'M', dob: '1957-07-07', village: 'मुठा',
    declaredAnnualIncome: 20000, declaredResidenceYears: 40,
    documents: docs('हनुमंत बाळू मरगळे', '1957-07-07', { income: 20000, years: 40 }),
    receivedDaysAgo: 28, path: [{ stage: 'SCRUTINY', daysAgo: 28 }, { stage: 'FIELD_VERIFICATION', daysAgo: 25 }, { stage: 'ELIGIBILITY_REVIEW', daysAgo: 15 }, { stage: 'REJECTED', daysAgo: 3, remarks: 'मुलगा शासकीय सेवेत; कौटुंबिक उत्पन्न मर्यादेपेक्षा जास्त' }],
    fieldReport: fr({ earningMembers: 1, estimatedAnnualIncome: 360000, panchnama: 'मुलगा जिल्हा परिषद शिक्षक, अर्जदार त्याच्यासोबत राहतात.' }),
  },
  {
    scheme: 'SGNY', category: 'WIDOW', applicantName: 'सुरेखा दिलीप पवार', gender: 'F', dob: '1983-04-19', village: 'लवळे',
    declaredAnnualIncome: 14000, declaredResidenceYears: 18,
    documents: docs('सुरेखा दिलीप पवार', '1983-04-19', { deathCert: false, income: 14000, years: 18 }),
    receivedDaysAgo: 10, path: [{ stage: 'SCRUTINY', daysAgo: 10 }, { stage: 'RETURNED', daysAgo: 8, remarks: 'पतीचा मृत्यू दाखला जोडलेला नाही. सेतू केंद्रातून सादर करावा.' }],
  },
];
