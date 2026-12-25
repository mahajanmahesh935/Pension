import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Application } from './entities/application.entity';
import { ApplicationEvent } from './entities/application-event.entity';
import { User } from './entities/user.entity';
import { AiService } from './ai/ai.service';
import { ApplicationsController } from './applications/applications.controller';
import { ApplicationsService } from './applications/applications.service';
import { MetaController } from './users/meta.controller';
import { SeedService } from './seed/seed.service';

const entities = [User, Application, ApplicationEvent];

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        type: 'postgres',
        url: process.env.DATABASE_URL || 'postgres://pension:pension@localhost:5432/pension',
        entities,
        // Demo convenience: creates tables on start. Use migrations for a real deployment.
        synchronize: process.env.DB_SYNC !== 'false',
      }),
    }),
    TypeOrmModule.forFeature(entities),
  ],
  controllers: [ApplicationsController, MetaController],
  providers: [AiService, ApplicationsService, SeedService],
})
export class AppModule {}
