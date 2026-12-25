import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * Errors carry a stable code (and parameters) so the frontend can show them in the officer's
 * language. `message` is an English fallback for API clients and logs.
 */
export const ERRORS = {
  NO_USER: [HttpStatus.UNAUTHORIZED, 'Select a user'],
  UNKNOWN_USER: [HttpStatus.FORBIDDEN, 'Unknown user'],
  NOT_FOUND: [HttpStatus.NOT_FOUND, 'Application not found'],
  NOT_YOUR_STAGE: [HttpStatus.FORBIDDEN, 'This application is not at your stage'],
  WRONG_SECTION: [HttpStatus.BAD_REQUEST, 'Only this stage’s section can be saved'],
  AI_NOT_THIS_STAGE: [HttpStatus.FORBIDDEN, 'This AI help is not for the current stage'],
  UNKNOWN_AI_TASK: [HttpStatus.BAD_REQUEST, 'Unknown AI task'],
  NOTES_REQUIRED: [HttpStatus.BAD_REQUEST, 'Write or dictate the visit notes'],
  ACTION_NOT_ALLOWED: [HttpStatus.FORBIDDEN, 'You cannot take this action at this stage'],
  REMARKS_REQUIRED: [HttpStatus.BAD_REQUEST, 'A reason / remark is required'],
  ORDER_REQUIRED: [HttpStatus.BAD_REQUEST, 'Save the order text first'],
  SCRUTINY_INCOMPLETE: [HttpStatus.BAD_REQUEST, 'Document scrutiny is incomplete'],
  FIELD_REPORT_REQUIRED: [HttpStatus.BAD_REQUEST, 'Save the field report / panchnama first'],
  RECOMMENDATION_REQUIRED: [HttpStatus.BAD_REQUEST, 'Record your recommendation first'],
  INVALID_ACTION: [HttpStatus.BAD_REQUEST, 'Invalid action'],
} as const;

export type ErrorCode = keyof typeof ERRORS;

export class AppError extends HttpException {
  constructor(code: ErrorCode, params: Record<string, unknown> = {}) {
    const [status, message] = ERRORS[code];
    super({ statusCode: status, code, params, message }, status);
  }
}
