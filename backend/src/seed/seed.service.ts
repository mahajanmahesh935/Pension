import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { requiredDocs } from '../config/scheme';
import { STAGE_META, Stage } from '../config/workflow';
import { Application, ScrutinyData } from '../entities/application.entity';
import { ApplicationEvent, EventType } from '../entities/application-event.entity';
import { User } from '../entities/user.entity';
import { APPS, USERS } from './seed-data';

const DAY = 86_400_000;

@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly log = new Logger(SeedService.name);
  constructor(@InjectDataSource() private ds: DataSource) {}

  async onApplicationBootstrap() {
    if ((await this.ds.getRepository(User).count()) === 0) await this.seed();
  }

  async reset() {
    await this.ds.query('TRUNCATE application_events, applications, users RESTART IDENTITY CASCADE');
    await this.seed();
  }

  async seed() {
    await this.ds.transaction(async (m) => {
      const users = await m.getRepository(User).save(USERS.map((u) => m.getRepository(User).create(u)));
      const byRole = Object.fromEntries(users.map((u) => [u.role, u])) as Record<string, User>;
      const now = Date.now();

      for (const [i, s] of APPS.entries()) {
        const last = s.path[s.path.length - 1];
        const passedScrutiny = s.path.some((p) => p.stage !== 'SCRUTINY' && p.stage !== 'RETURNED');
        const scrutiny: ScrutinyData | null = passedScrutiny
          ? { checks: Object.fromEntries(requiredDocs(s.category).map((t) => [t, 'OK'])), remarks: 'सर्व कागदपत्रे तपासली.' }
          : null;
        const app = await m.getRepository(Application).save(
          m.getRepository(Application).create({
            appNo: `MH-PUN-MUL-${new Date(now).getFullYear()}-${String(1041 + i).padStart(5, '0')}`,
            scheme: s.scheme,
            category: s.category,
            applicantName: s.applicantName,
            gender: s.gender,
            dob: s.dob,
            village: s.village,
            taluka: 'मुळशी',
            district: 'पुणे',
            mobile: '98XXXXXX' + String(10 + i),
            declaredAnnualIncome: s.declaredAnnualIncome,
            declaredResidenceYears: s.declaredResidenceYears,
            documents: s.documents,
            stage: last.stage,
            receivedAt: new Date(now - s.receivedDaysAgo * DAY),
            stageEnteredAt: new Date(now - last.daysAgo * DAY),
            returnCount: last.stage === 'RETURNED' ? 1 : 0,
            scrutiny,
            fieldReport: s.path.some((p) => ['ELIGIBILITY_REVIEW', 'SANCTION', 'APPROVED', 'REJECTED'].includes(p.stage)) ? s.fieldReport ?? null : null,
            review: s.reviewRec ? { recommendation: s.reviewRec, remarks: 'निकष पूर्ण.' } : null,
            sanction: last.stage === 'APPROVED' ? { orderText: 'मंजुरी आदेश (प्रत कार्यालयात)' } : null,
            decisionReason: last.stage === 'REJECTED' ? last.remarks ?? null : null,
            ai: {},
          }),
        );

        // Reconstruct a plausible history
        const ev = (type: EventType, daysAgo: number, actor: User | null, from: Stage | null, to: Stage | null, remarks: string | null = null) =>
          m.getRepository(ApplicationEvent).insert({
            applicationId: app.id,
            actorId: actor?.id ?? null,
            type,
            fromStage: from,
            toStage: to,
            remarks,
            at: new Date(now - daysAgo * DAY + 3_600_000),
          });
        await ev('RECEIVED', s.receivedDaysAgo + 0.01, null, null, 'SCRUTINY', 'आपले सरकार पोर्टलवरून अर्ज प्राप्त');
        for (let k = 1; k < s.path.length; k++) {
          const from = s.path[k - 1].stage;
          const to = s.path[k].stage;
          const actor = byRole[STAGE_META[from].role ?? 'CLERK'];
          const type: EventType = to === 'APPROVED' ? 'APPROVE' : to === 'REJECTED' ? 'REJECT' : to === 'RETURNED' ? 'RETURN_TO_APPLICANT' : 'FORWARD';
          await ev(type, s.path[k].daysAgo, actor, from, to, s.path[k].remarks ?? null);
        }
      }
    });
    this.log.log(`Seeded ${USERS.length} users and ${APPS.length} applications`);
  }
}
