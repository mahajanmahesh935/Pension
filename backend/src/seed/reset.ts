/** Wipes all data and reloads the demo data: `npm run seed:reset` */
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { SeedService } from './seed.service';

(async () => {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'log'] });
  await app.get(SeedService).reset();
  await app.close();
})();
