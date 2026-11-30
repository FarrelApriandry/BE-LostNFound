export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
  details?: any;
}

export function apiSuccess<T>(data: T, message?: string): ApiResponse<T> {
  return {
    success: true,
    ...(message ? { message } : {}),
    data,
  };
}

export function apiError(error: string, details?: any): ApiResponse {
  return {
    success: false,
    error,
    ...(details ? { details } : {}),
  };
}
