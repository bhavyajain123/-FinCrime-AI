export interface ApiResponseBody<T> {
  success: boolean;
  message: string;
  data?: T;
  errors?: unknown;
}

export const successResponse = <T>(
  data: T,
  message = "Request successful"
): ApiResponseBody<T> => ({
  success: true,
  message,
  data,
});

export const errorResponse = (
  message: string,
  errors?: unknown
): ApiResponseBody<never> => ({
  success: false,
  message,
  ...(errors !== undefined ? { errors } : {}),
});