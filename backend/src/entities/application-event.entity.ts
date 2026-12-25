import { Column, CreateDateColumn, Entity, Index, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Application } from './application.entity';
import { User } from './user.entity';

export type EventType =
  | 'RECEIVED'
  | 'DATA_SAVED'
  | 'AI_ASSIST'
  | 'FORWARD'
  | 'APPROVE'
  | 'REJECT'
  | 'RETURN_TO_APPLICANT'
  | 'SEND_BACK'
  | 'RESUBMIT';

/** Append-only audit trail. Rows are never updated or deleted. */
@Entity('application_events')
export class ApplicationEvent {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column()
  applicationId: number;

  @ManyToOne(() => Application, (a) => a.events, { onDelete: 'CASCADE' })
  application: Application;

  @Column({ type: 'int', nullable: true })
  actorId: number | null;

  @ManyToOne(() => User, { nullable: true, eager: true })
  actor: User | null;

  @Column({ type: 'varchar' })
  type: EventType;

  @Column({ type: 'varchar', nullable: true })
  fromStage: string | null;

  @Column({ type: 'varchar', nullable: true })
  toStage: string | null;

  @Column({ type: 'text', nullable: true })
  remarks: string | null;

  @Column({ type: 'jsonb', nullable: true })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  payload: Record<string, any> | null;

  @CreateDateColumn({ type: 'timestamptz' })
  at: Date;
}
