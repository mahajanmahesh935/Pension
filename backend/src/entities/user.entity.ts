import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import type { Role } from '../config/workflow';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ type: 'varchar' })
  role: Role;

  /** Saja / village charge, for Talathis */
  @Column({ type: 'varchar', nullable: true })
  charge: string | null;
}
