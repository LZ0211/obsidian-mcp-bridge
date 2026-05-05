export type AgentToolErrorCode =
  | "INVALID_ACTION"
  | "MISSING_ARGUMENT"
  | "NOT_FOUND"
  | "AMBIGUOUS_PATH"
  | "WRITE_NOT_ALLOWED"
  | "HIGH_RISK_REQUIRES_EXACT_MATCH"
  | "INTERNAL_ERROR";

export interface AgentToolError {
  code: AgentToolErrorCode;
  message: string;
  details?: Record<string, unknown>;
}

export interface AgentToolResponse<TData = unknown> {
  ok: boolean;
  action: string;
  data: TData | null;
  error: AgentToolError | null;
  hints: string[];
}

export interface PathCandidate {
  path: string;
  basename: string;
  reason: "exact-with-extension" | "basename" | "path-contains";
}
