export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
  meta?: PaginationMeta;
  error?: string;
  details?: unknown;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/**
 * Standard HTTP application error for predictable controller responses.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(statusCode: number, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function apiSuccess<T>(data: T, message?: string): ApiResponse<T> {
  return {
    success: true,
    ...(message ? { message } : {}),
    data,
  };
}

export function apiPaginated<T>(
  data: T[],
  meta: PaginationMeta,
  message?: string
): ApiResponse<T[]> {
  return {
    success: true,
    ...(message ? { message } : {}),
    data,
    meta,
  };
}

export function apiError(error: string, details?: unknown): ApiResponse {
  return {
    success: false,
    error,
    ...(details !== undefined ? { details } : {}),
  };
}
