/** One field error from a 422 problem response. */
export interface FieldError {
  field: string;
  message: string;
}

/** RFC 9457 problem details, as the API returns them. */
export interface Problem {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  errors?: FieldError[];
}

/** A failed API call. `problem` is the server's problem+json, or one made up for network errors (status 0). */
export class ApiError extends Error {
  override name = 'ApiError';
  readonly problem: Problem;
  /** The server's X-Request-ID, to quote in bug reports and match against the API's logs. */
  readonly requestId: string | undefined;

  constructor(problem: Problem, requestId?: string) {
    super(problem.detail ?? problem.title);
    this.problem = problem;
    this.requestId = requestId;
  }

  get status(): number {
    return this.problem.status;
  }

  /** True for failures worth retrying: no connection, rate limiting or a server error. */
  get isRetryable(): boolean {
    return this.status === 0 || this.status === 429 || this.status >= 500;
  }

  /** Field errors from a 422 response, keyed by field name (first message per field). */
  get fieldErrors(): Partial<Record<string, string>> {
    const out: Partial<Record<string, string>> = {};
    for (const e of this.problem.errors ?? []) out[e.field] ??= e.message;
    return out;
  }
}
