// ─── 本地 HTTP Server ─────────────────────────────────────────────────────────

import * as http from "http";
import { ToolRegistry } from "../core/toolRegistry";
import { AuditLogger } from "../core/auditLogger";
import { McpBridgeSettings } from "../settings/defaults";
import { createRouter } from "./router";

export class McpHttpServer {
  private server: http.Server | null = null;
  private registry: ToolRegistry;
  private auditLogger: AuditLogger;
  private getSettings: () => McpBridgeSettings;

  constructor(
    registry: ToolRegistry,
    auditLogger: AuditLogger,
    getSettings: () => McpBridgeSettings
  ) {
    this.registry = registry;
    this.auditLogger = auditLogger;
    this.getSettings = getSettings;
  }

  /** 启动服务，绑定到 127.0.0.1 */
  start(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.server) {
        resolve();
        return;
      }

      const router = createRouter(
        this.registry,
        this.auditLogger,
        this.getSettings
      );
      this.server = http.createServer(router);

      const { port } = this.getSettings();

      this.server.listen(port, "127.0.0.1", () => {
        console.log(`[MCPBridge] HTTP server started on 127.0.0.1:${port}`);
        resolve();
      });

      this.server.on("error", (err) => {
        console.error("[MCPBridge] HTTP server error:", err);
        reject(err);
      });
    });
  }

  /** 停止服务 */
  stop(): Promise<void> {
    return new Promise((resolve) => {
      if (!this.server) {
        resolve();
        return;
      }
      this.server.close(() => {
        console.log("[MCPBridge] HTTP server stopped.");
        this.server = null;
        resolve();
      });
    });
  }

  /** 重启服务（端口变更时调用） */
  async restart(): Promise<void> {
    await this.stop();
    await this.start();
  }

  isRunning(): boolean {
    return this.server !== null && this.server.listening;
  }
}