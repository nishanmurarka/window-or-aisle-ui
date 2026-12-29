export class ApiError extends Error {
  public readonly status: number;
  public readonly code?: string;
  public readonly retryAfterSeconds?: number;
  public readonly conversationId?: string;

  constructor(
    status: number,
    message: string,
    code?: string,
    options?: {
      retryAfterSeconds?: number;
      conversationId?: string;
    },
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = options?.retryAfterSeconds;
    this.conversationId = options?.conversationId;
  }
}

export function isUnauthorized(error: unknown): error is ApiError {
  return error instanceof ApiError && error.status === 401;
}
