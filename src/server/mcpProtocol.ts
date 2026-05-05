// ─── MCP 协议封装 ─────────────────────────────────────────────────────────────
// 实现 MCP 基础协议：tools/list 和 tools/call

import * as http from "http";
import { ToolRegistry } from "../core/toolRegistry";
import { AuditLogger } from "../core/auditLogger";
import { safeSerialize } from "../core/serializer";
import { McpCallRequest, McpCallResponse, RegisteredTool } from "../types/tool";
import { McpBridgeSettings } from "../settings/defaults";
import { isToolVisible } from "../core/toolVisibility";

const MCP_PROTOCOL_VERSION = "2025-03-26";
const SUPPORTED_PROTOCOL_VERSIONS = [MCP_PROTOCOL_VERSION];

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

interface JsonRpcNotification {
  jsonrpc?: string;
  method?: string;
  params?: Record<string, unknown>;
}

interface JsonRpcSuccess {
  jsonrpc: "2.0";
  id: string | number | null;
  result: unknown;
}

interface JsonRpcFailure {
  jsonrpc: "2.0";
  id: string | number | null;
  error: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export function isToolExposed(
  registered: RegisteredTool,
  settings: McpBridgeSettings
): boolean {
  return isToolVisible(registered, settings);
}

export function listExposedTools(
  registry: ToolRegistry,
  settings: McpBridgeSettings
): Array<{
  name: string;
  description: string;
  inputSchema: unknown;
  annotations?: { capabilities?: string[] };
}> {
  return registry
    .listRegistered()
    .filter((tool) => isToolExposed(tool, settings))
    .map((tool) => ({
      name: tool.descriptor.name,
      description: tool.descriptor.description,
      inputSchema: tool.descriptor.inputSchema,
      annotations: tool.descriptor.annotations,
    }));
}

function listExposedSources(
  registry: ToolRegistry,
  settings: McpBridgeSettings
): Record<string, string[]> {
  const visible = new Set(
    registry
      .listRegistered()
      .filter((tool) => isToolExposed(tool, settings))
      .map((tool) => tool.descriptor.name)
  );
  const grouped = registry.listBySource();
  return Object.fromEntries(
    Object.entries(grouped)
      .map(([source, names]) => [
        source,
        names.filter((name) => visible.has(name)),
      ])
      .filter(([, names]) => names.length > 0)
  );
}

function buildToolsListResult(
  tools: Array<{
    name: string;
    description: string;
    inputSchema: unknown;
    annotations?: { capabilities?: string[] };
  }>
): { tools: typeof tools; routing: Record<string, unknown> } {
  const sorted = [...tools].sort((left, right) => left.name.localeCompare(right.name));

  return {
    tools: sorted,
    routing: {},
  };
}

/**
 * 读取请求 body（JSON）。
 */
export async function readJsonBody(
  req: http.IncomingMessage
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk: Buffer) => {
      raw += chunk.toString("utf8");
      // 防止超大 body
      if (raw.length > 1_000_000) {
        reject(new Error("Request body too large"));
      }
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(raw || "{}"));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

/**
 * 发送 JSON 响应。
 */
export function sendJson(
  res: http.ServerResponse,
  status: number,
  data: unknown
): void {
  const body = JSON.stringify(safeSerialize(data));
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(body),
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, mcp-protocol-version",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  });
  res.end(body);
}

function sendEmpty(res: http.ServerResponse, status: number): void {
  res.writeHead(status, {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, mcp-protocol-version",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  });
  res.end();
}

function sendRpcResult(
  res: http.ServerResponse,
  id: string | number | null,
  result: unknown
): void {
  const body: JsonRpcSuccess = {
    jsonrpc: "2.0",
    id,
    result: safeSerialize(result),
  };
  sendJson(res, 200, body);
}

function sendRpcError(
  res: http.ServerResponse,
  id: string | number | null,
  code: number,
  message: string,
  data?: unknown
): void {
  const body: JsonRpcFailure = {
    jsonrpc: "2.0",
    id,
    error: {
      code,
      message,
      data: safeSerialize(data),
    },
  };
  sendJson(res, 200, body);
}

async function executeTool(
  auditLogger: AuditLogger,
  registered: RegisteredTool,
  args: Record<string, unknown>
): Promise<McpCallResponse> {
  const startMs = Date.now();
  let success = false;
  let errorMsg: string | undefined;

  try {
    const result = await registered.handler(args);
    success = true;
    return {
      content: [
        {
          type: "text",
          text:
            result === undefined
              ? ""
              : typeof result === "string"
              ? result
              : JSON.stringify(safeSerialize(result)),
        },
      ],
      ...(result &&
      typeof result === "object" &&
      !Array.isArray(result)
        ? { structuredContent: safeSerialize(result) }
        : {}),
    } as McpCallResponse & { structuredContent?: unknown };
  } catch (error: unknown) {
    errorMsg = error instanceof Error ? error.message : String(error);
    return {
      content: [{ type: "text", text: `Error: ${errorMsg}` }],
      isError: true,
    };
  } finally {
    auditLogger.log({
      ts: Date.now(),
      tool: registered.descriptor.name,
      source: registered.source,
      args,
      success,
      durationMs: Date.now() - startMs,
      error: errorMsg,
    });
  }
}

/**
 * 处理 tools/list 请求。
 */
export function handleListTools(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  registry: ToolRegistry,
  _settings: McpBridgeSettings
): void {
  const result = buildToolsListResult(listExposedTools(registry, _settings));
  sendJson(res, 200, {
    ...result,
    routing: {
      ...result.routing,
      groupedBySource: safeSerialize(listExposedSources(registry, _settings)),
    },
  });
}

/**
 * 处理 tools/call 请求。
 */
export async function handleCallTool(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  registry: ToolRegistry,
  auditLogger: AuditLogger,
  settings: McpBridgeSettings
): Promise<void> {
  let body: McpCallRequest;

  try {
    body = (await readJsonBody(req)) as McpCallRequest;
  } catch (e) {
    sendJson(res, 400, { error: { code: -32700, message: "Parse error" } });
    return;
  }

  const { name, arguments: args = {} } = body;

  if (!name) {
    sendJson(res, 400, {
      error: { code: -32602, message: "Missing tool name" },
    });
    return;
  }

  const registered = registry.resolve(name);
  if (!registered || !isToolExposed(registered, settings)) {
    sendJson(res, 404, {
      error: { code: -32601, message: `Tool not found: "${name}"` },
    });
    return;
  }
  sendJson(
    res,
    200,
    await executeTool(auditLogger, registered, args)
  );
}

export async function handleRpcRequest(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  registry: ToolRegistry,
  auditLogger: AuditLogger,
  settings: McpBridgeSettings
): Promise<void> {
  let body: unknown;

  try {
    body = await readJsonBody(req);
  } catch {
    sendRpcError(res, null, -32700, "Parse error");
    return;
  }

  const messages = Array.isArray(body) ? body : [body];
  if (messages.length === 0) {
    sendRpcError(res, null, -32600, "Invalid Request");
    return;
  }

  const responses: Array<JsonRpcSuccess | JsonRpcFailure> = [];
  let hadRequest = false;

  for (const message of messages) {
    if (!message || typeof message !== "object" || Array.isArray(message)) {
      responses.push({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32600, message: "Invalid Request" },
      });
      hadRequest = true;
      continue;
    }

    const rpc = message as JsonRpcRequest | JsonRpcNotification;
    const id =
      "id" in rpc && (typeof rpc.id === "string" || typeof rpc.id === "number" || rpc.id === null)
        ? rpc.id
        : null;
    const isRequest = "id" in rpc;
    const method = rpc.method;

    if (rpc.jsonrpc !== "2.0" || !method) {
      if (isRequest) {
        responses.push({
          jsonrpc: "2.0",
          id,
          error: { code: -32600, message: "Invalid Request" },
        });
        hadRequest = true;
      }
      continue;
    }

    if (method === "initialize") {
      if (!isRequest) continue;
      hadRequest = true;
      const requestedVersion =
        typeof rpc.params?.["protocolVersion"] === "string"
          ? (rpc.params["protocolVersion"] as string)
          : MCP_PROTOCOL_VERSION;
      const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requestedVersion)
        ? requestedVersion
        : MCP_PROTOCOL_VERSION;
      responses.push({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion,
          capabilities: {
            tools: {},
          },
          serverInfo: {
            name: "mcp-bridge",
            version: "0.1.0",
          },
          instructions:
            "Use tools/list to inspect tools and tools/call to invoke them.",
        },
      });
      continue;
    }

    if (method === "ping") {
      if (!isRequest) continue;
      hadRequest = true;
      responses.push({
        jsonrpc: "2.0",
        id,
        result: {},
      });
      continue;
    }

    if (method === "notifications/initialized") {
      continue;
    }

    if (method.startsWith("notifications/")) {
      continue;
    }

    if (method === "tools/list") {
      if (!isRequest) continue;
      hadRequest = true;
      const result = buildToolsListResult(
        listExposedTools(registry, settings)
      );
      responses.push({
        jsonrpc: "2.0",
        id,
        result: {
          ...result,
          routing: {
            ...result.routing,
            groupedBySource: safeSerialize(listExposedSources(registry, settings)),
          },
        },
      });
      continue;
    }

    if (method === "tools/call") {
      if (!isRequest) continue;
      hadRequest = true;

      const name = rpc.params?.["name"];
      const args =
        (rpc.params?.["arguments"] as Record<string, unknown> | undefined) ?? {};

      if (typeof name !== "string" || !name) {
        responses.push({
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: "Missing tool name" },
        });
        continue;
      }

      const registered = registry.resolve(name);
      if (!registered || !isToolExposed(registered, settings)) {
        responses.push({
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: `Unknown tool: ${name}` },
        });
        continue;
      }

      responses.push({
        jsonrpc: "2.0",
        id,
        result: safeSerialize(await executeTool(auditLogger, registered, args)),
      });
      continue;
    }

    if (isRequest) {
      hadRequest = true;
      responses.push({
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: `Method not found: "${method}"` },
      });
    }
  }

  if (!hadRequest) {
    sendEmpty(res, 202);
    return;
  }

  sendJson(res, 200, Array.isArray(body) ? responses : responses[0]);
}
