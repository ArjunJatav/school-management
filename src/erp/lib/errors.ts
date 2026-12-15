/**
 * Standardized Domain & Transport Error Hierarchy
 * -----------------------------------------------
 * Provides predictable, typed error codes across service, store, and UI layers
 * so error boundaries, toast notifications, and future HTTP interceptors handle
 * failures consistently without string-matching error messages.
 */

export type ErpErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'CONFLICT'
  | 'STORAGE_ERROR'
  | 'NETWORK_ERROR'
  | 'UNKNOWN_ERROR';

export interface ErpErrorMetadata {
  readonly code: ErpErrorCode;
  readonly status: number;
  readonly field?: string;
  readonly details?: Record<string, unknown>;
  readonly cause?: unknown;
}

export class ErpError extends Error {
  public readonly code: ErpErrorCode;
  public readonly status: number;
  public readonly field?: string;
  public readonly details?: Record<string, unknown>;
  public readonly timestamp: string;

  constructor(message: string, meta: ErpErrorMetadata) {
    super(message, meta.cause ? { cause: meta.cause } : undefined);
    this.name = 'ErpError';
    this.code = meta.code;
    this.status = meta.status;
    this.field = meta.field;
    this.details = meta.details;
    this.timestamp = new Date().toISOString();
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export function isErpError(value: unknown): value is ErpError {
  return value instanceof ErpError;
}

export function normalizeError(error: unknown, fallbackMessage = 'An unexpected error occurred.'): ErpError {
  if (isErpError(error)) {
    return error;
  }
  if (error instanceof Error) {
    return new ErpError(error.message || fallbackMessage, {
      code: 'UNKNOWN_ERROR',
      status: 500,
      cause: error,
    });
  }
  return new ErpError(typeof error === 'string' && error.trim() ? error : fallbackMessage, {
    code: 'UNKNOWN_ERROR',
    status: 500,
    cause: error,
  });
}

export function createForbiddenError(action: string): ErpError {
  return new ErpError(`You do not have permission to perform this action (${action}).`, {
    code: 'FORBIDDEN',
    status: 403,
    details: { action },
  });
}

export function createValidationError(message: string, field?: string): ErpError {
  return new ErpError(message, {
    code: 'VALIDATION_ERROR',
    status: 400,
    field,
  });
}

export function createNotFoundError(entity: string, id: string): ErpError {
  return new ErpError(`${entity} (${id}) could not be found.`, {
    code: 'NOT_FOUND',
    status: 404,
    details: { entity, id },
  });
}
