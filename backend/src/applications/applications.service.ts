import { Injectable } from '@nestjs/common';
import { AppError } from '../common/errors';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { requiredDocs } from '../config/scheme';
import {
  Action,
  STAGE_META,
  Stage,
  WORK_STAGES,
  WorkStage,
  allowedActions,
  isWorkStage,
  nextStage,
  prevStage,
} from '../config/workflow';
import { Application } from '../entities/application.entity';
import { ApplicationEvent, EventType } from '../entities/application-event.entity';
import { User } from '../entities/user.entity';
import { AiService } from '../ai/ai.service';
import { AiTask, TASK_STAGE } from '../ai/schemas';
import { ActionDto, AiDto, SaveDataDto } from './dto';
import { ageOn, eligibilityChecks, priority } from './rules';

/** Which data section each stage owns. */
const STAGE_SECTION: Record<WorkStage, keyof SaveDataDto> = {
  SCRUTINY: 'scrutiny',
  FIELD_VERIFICATION: 'fieldReport',
  ELIGIBILITY_REVIEW: 'review',
  SANCTION: 'sanction',
};

@Injectable()
export class ApplicationsService {
  constructor(
    @InjectRepository(Application) private apps: Repository<Application>,
    @InjectRepository(ApplicationEvent) private events: Repository<ApplicationEvent>,
    @InjectRepository(User) private users: Repository<User>,
    @InjectDataSource() private ds: DataSource,
    private ai: AiService,
  ) {}

  async user(id: number) {
    const u = await this.users.findOneBy({ id });
    if (!u) throw new AppError('UNKNOWN_USER');
    return u;
  }

  private summary(app: Application) {
    return {
      id: app.id,
      appNo: app.appNo,
      applicantName: app.applicantName,
      scheme: app.scheme,
      category: app.category,
      village: app.village,
      age: ageOn(app.dob),
      stage: app.stage,
      receivedAt: app.receivedAt,
      stageEnteredAt: app.stageEnteredAt,
      priority: priority(app),
    };
  }

  async dashboard(userId: number) {
    const user = await this.user(userId);
    const all = await this.apps.find();
    const now = new Date();
    const stages = WORK_STAGES.map((s) => {
      const list = all.filter((a) => a.stage === s);
      return {
        stage: s,
        role: STAGE_META[s].role,
        count: list.length,
        overdue: list.filter((a) => priority(a, now).overdueDays > 0).length,
      };
    });
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const decided = all.filter((a) => (a.stage === 'APPROVED' || a.stage === 'REJECTED') && a.stageEnteredAt >= monthStart);
    const mine = all.filter((a) => allowedActions(a.stage, user.role).length > 0);
    const attention = mine
      .map((a) => this.summary(a))
      .sort((a, b) => b.priority.score - a.priority.score)
      .slice(0, 8);
    return {
      user,
      stages,
      returned: all.filter((a) => a.stage === 'RETURNED').length,
      approvedThisMonth: decided.filter((a) => a.stage === 'APPROVED').length,
      rejectedThisMonth: decided.filter((a) => a.stage === 'REJECTED').length,
      myQueue: mine.length,
      myOverdue: mine.filter((a) => priority(a, now).overdueDays > 0).length,
      attention,
      ai: this.ai.status(),
    };
  }

  async list(userId: number, opts: { stage?: string; q?: string; mine?: boolean }) {
    const user = await this.user(userId);
    let all = await this.apps.find();
    if (opts.stage) all = all.filter((a) => a.stage === opts.stage);
    if (opts.mine) all = all.filter((a) => allowedActions(a.stage, user.role).length > 0);
    if (opts.q) {
      const q = opts.q.toLowerCase();
      all = all.filter((a) => [a.appNo, a.applicantName, a.village].some((f) => f.toLowerCase().includes(q)));
    }
    return all.map((a) => this.summary(a)).sort((a, b) => b.priority.score - a.priority.score);
  }

  async get(id: number, userId: number) {
    const user = await this.user(userId);
    const app = await this.apps.findOneBy({ id });
    if (!app) throw new AppError('NOT_FOUND');
    const events = await this.events.find({ where: { applicationId: id }, order: { at: 'ASC', id: 'ASC' } });
    return {
      ...app,
      age: ageOn(app.dob),
      priority: priority(app),
      requiredDocs: requiredDocs(app.category),
      checks: eligibilityChecks(app),
      allowedActions: allowedActions(app.stage, user.role),
      canEdit: isWorkStage(app.stage) && STAGE_META[app.stage].role === user.role,
      events: events.map((e) => ({
        id: e.id,
        type: e.type,
        at: e.at,
        actor: e.actor ? { id: e.actor.id, name: e.actor.name, role: e.actor.role } : null,
        fromStage: e.fromStage,
        toStage: e.toStage,
        remarks: e.remarks,
        payload: e.payload,
      })),
    };
  }

  private async log(
    m: EntityManager,
    app: Application,
    actorId: number | null,
    type: EventType,
    extra: Partial<Pick<ApplicationEvent, 'fromStage' | 'toStage' | 'remarks' | 'payload'>> = {},
  ) {
    await m.getRepository(ApplicationEvent).insert({ applicationId: app.id, actorId, type, ...extra });
  }

  /** Loads the application under a row lock so two officers cannot move it at the same time. */
  private async lock(m: EntityManager, id: number) {
    const app = await m.getRepository(Application).findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!app) throw new AppError('NOT_FOUND');
    return app;
  }

  async saveData(id: number, userId: number, dto: SaveDataDto) {
    const user = await this.user(userId);
    await this.ds.transaction(async (m) => {
      const app = await this.lock(m, id);
      if (!isWorkStage(app.stage) || STAGE_META[app.stage].role !== user.role) {
        throw new AppError('NOT_YOUR_STAGE');
      }
      const section = STAGE_SECTION[app.stage];
      const data = dto[section];
      if (!data) throw new AppError('WRONG_SECTION', { section });
      (app as unknown as Record<string, unknown>)[section] = data;
      await m.getRepository(Application).save(app);
      await this.log(m, app, user.id, 'DATA_SAVED', { fromStage: app.stage, payload: { section } });
    });
    return this.get(id, userId);
  }

  async runAi(id: number, userId: number, task: AiTask, dto: AiDto) {
    const user = await this.user(userId);
    const app = await this.apps.findOneBy({ id });
    if (!app) throw new AppError('NOT_FOUND');
    if (app.stage !== TASK_STAGE[task] || STAGE_META[app.stage].role !== user.role) {
      throw new AppError('AI_NOT_THIS_STAGE');
    }
    const lang = dto.lang ?? 'mr';
    let result;
    switch (task) {
      case 'scrutiny':
        result = await this.ai.scrutiny(app, lang);
        break;
      case 'visit_questions':
        result = await this.ai.visitQuestions(app, lang);
        break;
      case 'panchnama':
        if (!dto.notes?.trim()) throw new AppError('NOTES_REQUIRED');
        result = await this.ai.panchnama(app, dto.notes, lang);
        break;
      case 'recommendation':
        result = await this.ai.recommendation(app, lang);
        break;
      case 'order':
        result = await this.ai.order(app, dto.decision ?? 'APPROVE', dto.reason, lang);
        break;
    }
    await this.ds.transaction(async (m) => {
      await m.getRepository(Application).update(app.id, { ai: { ...(app.ai ?? {}), [task]: result } });
      await this.log(m, app, user.id, 'AI_ASSIST', {
        fromStage: app.stage,
        payload: { task, source: result.source, model: result.model ?? null, fallbackReason: result.fallbackReason ?? null },
      });
    });
    return result;
  }

  async act(id: number, userId: number, dto: ActionDto) {
    const user = await this.user(userId);
    const remarks = dto.remarks?.trim() || null;
    await this.ds.transaction(async (m) => {
      const app = await this.lock(m, id);
      const from = app.stage;
      if (!allowedActions(from, user.role).includes(dto.action)) {
        throw new AppError('ACTION_NOT_ALLOWED', { stage: from, action: dto.action });
      }
      if (['REJECT', 'RETURN_TO_APPLICANT', 'SEND_BACK'].includes(dto.action) && !remarks) {
        throw new AppError('REMARKS_REQUIRED');
      }
      const to = this.target(app, dto.action);
      app.stage = to;
      app.stageEnteredAt = new Date();
      if (dto.action === 'RETURN_TO_APPLICANT') app.returnCount += 1;
      if (dto.action === 'REJECT') app.decisionReason = remarks;
      if (dto.action === 'APPROVE') app.decisionReason = null;
      await m.getRepository(Application).save(app);
      await this.log(m, app, user.id, dto.action as EventType, { fromStage: from, toStage: to, remarks });
    });
    return this.get(id, userId);
  }

  /** Validates that the stage's work is done and returns the stage the application moves to. */
  private target(app: Application, action: Action): Stage {
    const stage = app.stage;
    switch (action) {
      case 'RESUBMIT':
        return 'SCRUTINY';
      case 'REJECT':
        return 'REJECTED';
      case 'RETURN_TO_APPLICANT':
        return 'RETURNED';
      case 'SEND_BACK':
        return prevStage(stage as WorkStage)!;
      case 'APPROVE':
        if (!app.sanction?.orderText?.trim()) throw new AppError('ORDER_REQUIRED');
        return 'APPROVED';
      case 'FORWARD': {
        if (stage === 'SCRUTINY') {
          const missing = requiredDocs(app.category).filter((t) => !app.scrutiny?.checks?.[t]);
          if (missing.length) {
            throw new AppError('SCRUTINY_INCOMPLETE', { docs: missing });
          }
        }
        if (stage === 'FIELD_VERIFICATION' && !app.fieldReport?.panchnama?.trim()) {
          throw new AppError('FIELD_REPORT_REQUIRED');
        }
        if (stage === 'ELIGIBILITY_REVIEW' && !app.review?.recommendation) {
          throw new AppError('RECOMMENDATION_REQUIRED');
        }
        return nextStage(stage as WorkStage)!;
      }
    }
    throw new AppError('INVALID_ACTION', { action });
  }
}
