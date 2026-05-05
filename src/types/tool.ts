// ─── MCP 工具核心类型定义 ─────────────────────────────────────────────────────

/** MCP tool 的 JSON Schema 参数描述 */
export interface McpToolInputSchema {
  type: "object";
  properties: Record<string, SchemaProperty>;
  required?: string[];
}

export interface SchemaProperty {
  type: "string" | "number" | "integer" | "boolean" | "array" | "object";
  description?: string;
  default?: unknown;
  items?: SchemaProperty;
  enum?: unknown[];
  properties?: Record<string, SchemaProperty>;
}

/** 单个 MCP 工具描述符 */
export interface McpToolDescriptor {
  name: string;
  description: string;
  inputSchema: McpToolInputSchema;
  annotations?: {
    capabilities?: string[];
  };
}

export type McpToolDescriptorFactory = () => McpToolDescriptor;

/** 工具执行器函数签名 */
export type McpToolHandler = (args: Record<string, unknown>) => Promise<unknown>;

/** 已注册工具的完整条目 */
export interface RegisteredTool {
  descriptor: McpToolDescriptor;
  handler: McpToolHandler;
  /** 来源标识，用于审计和日志 */
  source: string;
}

/** MCP 调用请求体 */
export interface McpCallRequest {
  name: string;
  arguments?: Record<string, unknown>;
}

/** MCP 调用响应体 */
export interface McpCallResponse {
  content: McpContent[];
  isError?: boolean;
}

export interface McpContent {
  type: "text";
  text: string;
}

/** MCP 协议错误 */
export interface McpError {
  code: number;
  message: string;
  data?: unknown;
}
