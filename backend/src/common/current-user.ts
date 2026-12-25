import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AppError } from './errors';

/**
 * Demo identity: the frontend sends the selected officer's id in `x-user-id`.
 * In production replace this with the department's SSO / login and read the id from the session.
 */
export const UserId = createParamDecorator((_: unknown, ctx: ExecutionContext): number => {
  const req = ctx.switchToHttp().getRequest();
  const id = Number(req.headers['x-user-id']);
  if (!id) throw new AppError('NO_USER');
  return id;
});
