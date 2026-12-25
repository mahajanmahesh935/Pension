import { IsIn, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
import type { Action } from '../config/workflow';
import type { Lang } from '../ai/lang';

export class ActionDto {
  @IsIn(['FORWARD', 'APPROVE', 'REJECT', 'RETURN_TO_APPLICANT', 'SEND_BACK', 'RESUBMIT'])
  action: Action;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  remarks?: string;
}

export class SaveDataDto {
  @IsOptional() @IsObject() scrutiny?: Record<string, unknown>;
  @IsOptional() @IsObject() fieldReport?: Record<string, unknown>;
  @IsOptional() @IsObject() review?: Record<string, unknown>;
  @IsOptional() @IsObject() sanction?: Record<string, unknown>;
}

export class AiDto {
  @IsOptional() @IsString() @MaxLength(8000) notes?: string;
  @IsOptional() @IsIn(['APPROVE', 'REJECT']) decision?: 'APPROVE' | 'REJECT';
  @IsOptional() @IsString() @MaxLength(2000) reason?: string;
  /** Language for officer-facing AI text */
  @IsOptional() @IsIn(['mr', 'en', 'hi']) lang?: Lang;
}
