import { Column, CreateDateColumn, Entity, Index, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import type { Category, DocType, SchemeCode } from '../config/scheme';
import type { Stage } from '../config/workflow';
import { ApplicationEvent } from './application-event.entity';

/** A document as received from the Aaple Sarkar / Setu portal, with the fields read off the scan. */
export interface ApplicationDocument {
  type: DocType;
  provided: boolean;
  /** Fields as printed on the document (from portal data entry / OCR). */
  fields: Record<string, string | number | null>;
}

export type DocCheck = 'OK' | 'MISMATCH' | 'MISSING' | 'UNCLEAR';

export interface ScrutinyData {
  checks: Partial<Record<DocType, DocCheck>>;
  remarks?: string;
}

export interface FieldReport {
  visitDate: string;
  applicantMet: boolean;
  livesAtAddress: boolean;
  residenceYearsObserved: number | null;
  familyMembers: number | null;
  earningMembers: number | null;
  estimatedAnnualIncome: number | null;
  landHoldingHectare: number | null;
  witnesses: string;
  notes: string;
  /** Structured panchnama text, written or AI-drafted and edited by the Talathi */
  panchnama: string;
}

export interface ReviewData {
  recommendation: 'ELIGIBLE' | 'NOT_ELIGIBLE' | '';
  remarks: string;
}

export interface SanctionData {
  orderText: string;
}

@Entity('applications')
export class Application {
  @PrimaryGeneratedColumn()
  id: number;

  @Index({ unique: true })
  @Column()
  appNo: string;

  @Column({ type: 'varchar' })
  scheme: SchemeCode;

  @Column({ type: 'varchar' })
  category: Category;

  // ---- applicant ----
  @Column()
  applicantName: string;

  @Column({ type: 'varchar' })
  gender: 'F' | 'M' | 'O';

  @Column({ type: 'date' })
  dob: string;

  @Column()
  village: string;

  @Column()
  taluka: string;

  @Column()
  district: string;

  @Column({ type: 'varchar', nullable: true })
  mobile: string | null;

  @Column({ type: 'int' })
  declaredAnnualIncome: number;

  @Column({ type: 'int' })
  declaredResidenceYears: number;

  @Column({ type: 'jsonb', default: [] })
  documents: ApplicationDocument[];

  // ---- workflow ----
  @Index()
  @Column({ type: 'varchar' })
  stage: Stage;

  @Column({ type: 'timestamptz' })
  receivedAt: Date;

  @Column({ type: 'timestamptz' })
  stageEnteredAt: Date;

  @Column({ type: 'int', default: 0 })
  returnCount: number;

  @Column({ type: 'jsonb', nullable: true })
  scrutiny: ScrutinyData | null;

  @Column({ type: 'jsonb', nullable: true })
  fieldReport: FieldReport | null;

  @Column({ type: 'jsonb', nullable: true })
  review: ReviewData | null;

  @Column({ type: 'jsonb', nullable: true })
  sanction: SanctionData | null;

  /** Latest AI output per task, so a worker who reopens the file sees it again. */
  @Column({ type: 'jsonb', default: {} })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ai: Record<string, any>;

  @Column({ type: 'varchar', nullable: true })
  decisionReason: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => ApplicationEvent, (e) => e.application)
  events: ApplicationEvent[];
}
