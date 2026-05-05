// ─── 插件入口 ─────────────────────────────────────────────────────────────────

import { Plugin, TAbstractFile, TFile } from "obsidian";
import { McpBridgeSettings, DEFAULT_SETTINGS } from "./settings/defaults";
import { McpBridgeSettingsTab } from "./settings/settingsTab";
import { ToolRegistry } from "./core/toolRegistry";
import { AuditLogger } from "./core/auditLogger";
import { McpHttpServer } from "./server/httpServer";
import { GraphService } from "./obsidian/graphService";
import { createVaultTools } from "./obsidian/vaultTools";
import { createGraphTools } from "./obsidian/graphTools";
import { createWorkspaceTools } from "./obsidian/workspaceTools";
import { createCommandTools } from "./obsidian/commandTools";
import { createSandboxTools } from "./obsidian/sandboxTools";
import { createProcessTools } from "./obsidian/processTools";
import { cleanupProcessTempDir } from "./obsidian/processTools";
import { createDateTools } from "./obsidian/dateTools";
import { createAgentSafeTools } from "./agentSafe/agentVaultTools";
import { registerAdapters } from "./adapters/adapterRegistry";
import { InjectionBridge } from "./inject/injectionBridge";
import { createRemoteRagTools } from "./remoteRag/remoteRagTools";
import { createExportTools } from "./obsidian/exportTools";
import { createPipelineTools } from "./core/pipeline";

export default class McpBridgePlugin extends Plugin {
  settings!: McpBridgeSettings;
  httpServer?: McpHttpServer;

  private toolRegistry!: ToolRegistry;
  private auditLogger!: AuditLogger;
  private graphService!: GraphService;
  private injectionBridge!: InjectionBridge;

  async onload(): Promise<void> {
    // ── 1. 加载设置
    await this.loadSettings();

    // ── 2. 初始化核心组件
    this.toolRegistry = new ToolRegistry();
    this.auditLogger = new AuditLogger(this.settings.enableAuditLog);
    this.graphService = new GraphService(this.app);
    this.httpServer = new McpHttpServer(
      this.toolRegistry,
      this.auditLogger,
      () => this.settings
    );

    // ── 3. 挂载注入接口到 window（供其他插件使用）
    this.injectionBridge = new InjectionBridge(
      this.manifest.version,
      this.toolRegistry
    );
    (window as unknown as Record<string, unknown>)["__mcpBridge__"] =
      this.injectionBridge;

    // ── 4. 注册内置 Obsidian 工具
    this.toolRegistry.registerMany(
      createVaultTools(this.app, () => this.settings),
      "obsidian/vault"
    );
    this.toolRegistry.registerMany(
      createGraphTools(this.app, this.graphService),
      "obsidian/graph"
    );
    this.toolRegistry.registerMany(
      createWorkspaceTools(this.app),
      "obsidian/workspace"
    );
    this.toolRegistry.registerMany(
      createCommandTools(this.app, () => this.settings),
      "obsidian/commands"
    );
    this.toolRegistry.registerMany(createSandboxTools(), "obsidian/sandbox");
    this.toolRegistry.registerMany(createDateTools(), "obsidian/date");
    this.toolRegistry.registerMany(
      createAgentSafeTools(this.app, () => this.settings, this.graphService),
      "obsidian/agent-safe"
    );
    this.toolRegistry.registerMany(
      createProcessTools(this.app, () => this.settings),
      "obsidian/process"
    );
    this.toolRegistry.registerMany(
      createRemoteRagTools(() => this.settings),
      "remote-rag/search"
    );
    this.toolRegistry.registerMany(
      createExportTools(this.app),
      "obsidian/export"
    );
    this.toolRegistry.registerMany(
      createPipelineTools(this.toolRegistry),
      "core/pipeline"
    );

    // ── 5. 注册第三方插件适配器（等待 layout-ready 后，确保插件已全部加载）
    this.app.workspace.onLayoutReady(() => {
      void this.initializeRuntime();
    });

    // ── 9. 设置面板
    this.addSettingTab(new McpBridgeSettingsTab(this.app, this));

    console.log("[MCPBridge] Plugin loaded.");
  }

  async onunload(): Promise<void> {
    // 停止 HTTP 服务
    await this.httpServer?.stop();

    // 清理 window 注入
    delete (window as unknown as Record<string, unknown>)["__mcpBridge__"];

    console.log("[MCPBridge] Plugin unloaded.");
  }

  async loadSettings(): Promise<void> {
    this.settings = Object.assign(
      {},
      DEFAULT_SETTINGS,
      await this.loadData()
    );
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  private async initializeRuntime(): Promise<void> {
    await cleanupProcessTempDir(this.app).catch((error) => {
      console.error("[MCPBridge] Failed to clean process temp directory:", error);
    });
    registerAdapters(this.app, this.toolRegistry);
    await this.graphService.buildIndex();
    this.registerGraphEvents();
    await this.httpServer?.start();
  }

  private registerGraphEvents(): void {
    this.registerEvent(
      this.app.metadataCache.on("resolve", (file) => {
        if (file.extension === "md") {
          void this.graphService.indexFile(file).catch((error) => {
            console.error("[MCPBridge] Failed to index resolved file:", error);
          });
        }
      })
    );

    this.registerEvent(
      this.app.vault.on("delete", (file: TAbstractFile) => {
        this.graphService.removeFile(file.path);
      })
    );

    this.registerEvent(
      this.app.vault.on("rename", (file: TAbstractFile, oldPath: string) => {
        this.graphService.removeFile(oldPath);
        if (file instanceof TFile && file.extension === "md") {
          void this.graphService.indexFile(file).catch((error) => {
            console.error("[MCPBridge] Failed to index renamed file:", error);
          });
        }
      })
    );
  }
}
