import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { AppError } from '../common/errors';
import { UserId } from '../common/current-user';
import { AI_TASKS, AiTask } from '../ai/schemas';
import { ApplicationsService } from './applications.service';
import { ActionDto, AiDto, SaveDataDto } from './dto';

@Controller()
export class ApplicationsController {
  constructor(private svc: ApplicationsService) {}

  @Get('dashboard')
  dashboard(@UserId() userId: number) {
    return this.svc.dashboard(userId);
  }

  @Get('applications')
  list(@UserId() userId: number, @Query('stage') stage?: string, @Query('q') q?: string, @Query('mine') mine?: string) {
    return this.svc.list(userId, { stage, q, mine: mine === '1' || mine === 'true' });
  }

  @Get('applications/:id')
  get(@Param('id', ParseIntPipe) id: number, @UserId() userId: number) {
    return this.svc.get(id, userId);
  }

  @Patch('applications/:id/data')
  save(@Param('id', ParseIntPipe) id: number, @UserId() userId: number, @Body() dto: SaveDataDto) {
    return this.svc.saveData(id, userId, dto);
  }

  @Post('applications/:id/ai/:task')
  ai(@Param('id', ParseIntPipe) id: number, @Param('task') task: string, @UserId() userId: number, @Body() dto: AiDto) {
    if (!(AI_TASKS as readonly string[]).includes(task)) throw new AppError('UNKNOWN_AI_TASK');
    return this.svc.runAi(id, userId, task as AiTask, dto);
  }

  @Post('applications/:id/actions')
  act(@Param('id', ParseIntPipe) id: number, @UserId() userId: number, @Body() dto: ActionDto) {
    return this.svc.act(id, userId, dto);
  }
}
