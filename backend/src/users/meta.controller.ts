import { Controller, Get } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../entities/user.entity';
import { RULES } from '../config/scheme';
import { STAGE_META, WORK_STAGES } from '../config/workflow';
import { AiService } from '../ai/ai.service';

@Controller()
export class MetaController {
  constructor(@InjectRepository(User) private users: Repository<User>, private ai: AiService) {}

  @Get('users')
  list() {
    return this.users.find({ order: { id: 'ASC' } });
  }

  /**
   * Workflow structure and scheme limits. Display text is not sent: the frontend translates
   * the codes into the officer's chosen language.
   */
  @Get('meta')
  meta() {
    const stages = Object.fromEntries(
      Object.entries(STAGE_META).map(([k, v]) => [k, { role: v.role ?? null, slaDays: v.slaDays ?? null }]),
    );
    return { workStages: WORK_STAGES, stages, rules: RULES, ai: this.ai.status() };
  }
}
