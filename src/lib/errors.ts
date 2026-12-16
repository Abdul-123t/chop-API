export interface ErrorDetail {
  path: string;
  message: string;
}

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: ErrorDetail[]
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: ErrorDetail[]) {
    super(400, 'validation_error', message, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Please sign in again.') {
    super(401, 'unauthorized', message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'This item no longer exists.') {
    super(404, 'not_found', message);
  }
}

export class RateLimitError extends AppError {
  constructor(message = 'Too many attempts. Please wait a few minutes and try again.') {
    super(429, 'rate_limited', message);
  }
}

export class PayloadTooLargeError extends AppError {
  constructor() {
    super(413, 'payload_too_large', 'That is too large to send. Try something smaller.');
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(message = 'Something went wrong on our side. Please try again in a moment.') {
    super(503, 'service_unavailable', message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You cannot do that.') {
    super(403, 'forbidden', message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, 'conflict', message);
  }
}
