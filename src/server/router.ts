// ─── HTTP 路由分发 ────────────────────────────────────────────────────────────

import * as http from "http";
import {
  handleListTools,
  handleCallTool,
  handleRpcRequest,
  listExposedTools,
  sendJson,
} from "./mcpProtocol";
import { ToolRegistry } from "../core/toolRegistry";
import { AuditLogger } from "../core/auditLogger";
import { McpBridgeSettings } from "../settings/defaults";

function countExposedTools(
  registry: ToolRegistry,
  settings: McpBridgeSettings
): number {
  return listExposedTools(registry, settings).length;
}

export function createRouter(
  registry: ToolRegistry,
  auditLogger: AuditLogger,
  getSettings: () => McpBridgeSettings
): http.RequestListener {
  return async (req, res) => {
    try {
      const settings = getSettings();
      const { method, url } = req;

      // ── CORS 预检
      if (method === "OPTIONS") {
        res.writeHead(204, {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Authorization, Content-Type, mcp-protocol-version",
        });
        res.end();
        return;
      }

      // ── 健康检查（不需要鉴权）
      if (url === "/health" && method === "GET") {
        sendJson(res, 200, {
          status: "ok",
          version: "0.1.0",
          tools: countExposedTools(registry, settings),
        });
        return;
      }

      // ── MCP Streamable HTTP / JSON-RPC 端点
      if ((url === "/" || url === "/mcp") && method === "POST") {
        await handleRpcRequest(req, res, registry, auditLogger, settings);
        return;
      }

      if ((url === "/" || url === "/mcp") && method === "GET") {
        sendJson(res, 405, {
          error: {
            code: 405,
            message:
              "GET is not supported on this MCP endpoint. Use POST JSON-RPC requests.",
          },
        });
        return;
      }

      if ((url === "/" || url === "/mcp") && method === "DELETE") {
        sendJson(res, 405, {
          error: {
            code: 405,
            message: "DELETE is not supported by this stateless MCP endpoint.",
          },
        });
        return;
      }

      // ── 兼容旧自定义路由
      if (url === "/mcp/tools" && method === "GET") {
        handleListTools(req, res, registry, settings);
        return;
      }

      if (url === "/mcp/call" && method === "POST") {
        await handleCallTool(req, res, registry, auditLogger, settings);
        return;
      }

      if (url === "/mcp/audit" && method === "GET" && settings.developerMode) {
        sendJson(res, 200, { entries: auditLogger.getEntries(50) });
        return;
      }

      if (url === "/mcp/sources" && method === "GET") {
        sendJson(res, 200, { sources: registry.listBySource() });
        return;
      }

      sendJson(res, 404, { error: { code: 404, message: "Not found" } });
    } catch (error) {
      console.error("[MCPBridge] Unhandled HTTP route error:", error);
      if (!res.headersSent) {
        sendJson(res, 500, {
          error: {
            code: 500,
            message: "Internal server error",
          },
        });
      } else {
        res.end();
      }
    }
  };
}
