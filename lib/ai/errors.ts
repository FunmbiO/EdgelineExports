export type AiErrorCode =
  | "not_configured"
  | "invalid_input"
  | "rate_limited"
  | "provider_unavailable"
  | "timeout"
  | "refused"
  | "invalid_response"
  | "unknown";

const STATUS: Record<AiErrorCode, number> = {
  not_configured: 503,
  invalid_input: 400,
  rate_limited: 429,
  provider_unavailable: 502,
  timeout: 504,
  refused: 422,
  invalid_response: 502,
  unknown: 500,
};

/** Errors whose message is safe and useful to show an admin. */
export class AiError extends Error {
  readonly code: AiErrorCode;
  readonly status: number;

  constructor(code: AiErrorCode, message: string) {
    super(message);
    this.name = "AiError";
    this.code = code;
    this.status = STATUS[code];
  }
}
