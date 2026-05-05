import { AgentToolErrorCode, AgentToolResponse } from "./types";

export function ok<TData>(
  action: string,
  data: TData,
  hints: string[] = []
): AgentToolResponse<TData> {
  return {
    ok: true,
    action,
    data,
    error: null,
    hints,
  };
}

export function fail(
  action: string,
  code: AgentToolErrorCode,
  message: string,
  details?: Record<string, unknown>,
  hints: string[] = []
): AgentToolResponse<null> {
  return {
    ok: false,
    action,
    data: null,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
    },
    hints,
  };
}
