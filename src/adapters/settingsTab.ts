// ─── 插件设置面板 ─────────────────────────────────────────────────────────────

import { App, Modal, Notice, PluginSettingTab, Setting } from "obsidian";
import type McpBridgePlugin from "../main";
import { splitDatasetIdList } from "../remoteRag/providerConfig";
import type { RemoteRagProviderConfig } from "../remoteRag/types";

const joinIdList = (value?: string[]): string => (value ?? []).join("\n");

const parseOptionalNumber = (value: string): number | undefined => {
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const createDefaultRemoteRagProvider = (
  index: number
): RemoteRagProviderConfig => ({
  id: `ragflow-${index + 1}`,
  type: "ragflow",
  enabled: true,
  baseUrl: "",
  apiKey: "",
  datasetIds: [],
});

const buildRemoteRagProviderId = (
  baseUrl: string,
  fallbackIndex: number,
  currentId?: string
): string => {
  if (currentId?.trim()) {
    return currentId.trim();
  }

  try {
    const url = new URL(baseUrl.trim());
    const hostname = url.hostname.replace(/[^a-zA-Z0-9-]/g, "-").toLowerCase();
    if (hostname) {
      return `ragflow-${hostname}`;
    }
  } catch {
    // ignore invalid URL here; baseUrl validation is handled elsewhere
  }

  return `ragflow-${fallbackIndex + 1}`;
};

class RemoteRagProviderModal extends Modal {
  private draft: RemoteRagProviderConfig;

  constructor(
    app: App,
    private readonly options: {
      title: string;
      provider: RemoteRagProviderConfig;
      index: number;
      onSubmit: (provider: RemoteRagProviderConfig) => Promise<void>;
    }
  ) {
    super(app);
    this.draft = {
      ...options.provider,
      datasetIds: [...(options.provider.datasetIds ?? [])],
    };
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: this.options.title });
    this.renderForm(contentEl);
  }

  onClose(): void {
    this.contentEl.empty();
  }

  private renderForm(contentEl: HTMLElement): void {
    new Setting(contentEl)
      .setName("启用")
      .setDesc("关闭后保留配置，但 remote_rag.search 不会调用该 provider")
      .addToggle((toggle) =>
        toggle.setValue(this.draft.enabled).onChange((value) => {
          this.draft.enabled = value;
        })
      );

    new Setting(contentEl)
      .setName("服务地址")
      .setDesc("私有化部署地址，例如 http://127.0.0.1:9380")
      .addText((text) =>
        text
          .setPlaceholder("http://127.0.0.1:9380")
          .setValue(this.draft.baseUrl)
          .onChange((value) => {
            this.draft.baseUrl = value.trim();
          })
      );

    new Setting(contentEl)
      .setName("API Key")
      .setDesc("可留空；填写后会以 Bearer token 发送")
      .addText((text) => {
        text.inputEl.type = "password";
        text
          .setPlaceholder("可选")
          .setValue(this.draft.apiKey ?? "")
          .onChange((value) => {
            this.draft.apiKey = value;
          });
      });

    new Setting(contentEl)
      .setName("知识库")
      .setDesc("每行一个知识库 ID，也可直接粘贴知识库页面链接")
      .addTextArea((textArea) =>
        textArea
            .setPlaceholder("dataset-id-1\ndataset-id-2")
            .setValue(joinIdList(this.draft.datasetIds))
            .onChange((value) => {
              this.draft.datasetIds = splitDatasetIdList(value);
            })
        );

    new Setting(contentEl)
      .addButton((button) =>
        button
          .setButtonText("保存")
          .setCta()
          .onClick(async () => {
            const normalized = this.normalizeDraft();
            if (!normalized.baseUrl) {
              new Notice("服务地址不能为空");
              return;
            }
            await this.options.onSubmit(normalized);
            this.close();
          })
      )
      .addButton((button) =>
        button.setButtonText("取消").onClick(() => {
          this.close();
        })
      );
  }

  private normalizeDraft(): RemoteRagProviderConfig {
    const next: RemoteRagProviderConfig = {
      ...this.draft,
      id: buildRemoteRagProviderId(
        this.draft.baseUrl,
        this.options.index,
        this.draft.id
      ),
      type: "ragflow",
      baseUrl: this.draft.baseUrl.trim(),
      apiKey: this.draft.apiKey?.trim() || undefined,
    };

    next.datasetIds = next.datasetIds ?? [];

    return next;
  }
}

export class McpBridgeSettingsTab extends PluginSettingTab {
  private plugin: McpBridgePlugin;

  constructor(app: App, plugin: McpBridgePlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "MCP Bridge 设置" });
    const isRunning = () => this.plugin.httpServer?.isRunning() ?? false;

    // ── 端口
    new Setting(containerEl)
      .setName("监听端口")
      .setDesc("本地 HTTP 服务端口（修改后需重启服务）")
      .addText((text) =>
        text
          .setPlaceholder("27124")
          .setValue(String(this.plugin.settings.port))
          .onChange(async (value) => {
            const port = parseInt(value, 10);
            if (!isNaN(port) && port > 1024 && port < 65535) {
              this.plugin.settings.port = port;
              await this.plugin.saveSettings();
            }
          })
      );

    new Setting(containerEl)
      .setName("可写目录")
      .setDesc("每行一个 vault 内相对路径；留空表示整个 vault 都可写")
      .addTextArea((textArea) =>
        textArea
          .setPlaceholder("Projects/\nInbox/")
          .setValue(this.plugin.settings.writableFolders.join("\n"))
          .onChange(async (value) => {
            this.plugin.settings.writableFolders = value
              .split(/\r?\n/)
              .map((item) => item.trim())
              .filter(Boolean);
            await this.plugin.saveSettings();
          })
      );

    containerEl.createEl("h3", { text: "Remote RAG" });

    new Setting(containerEl)
      .setName("启用远程 RAG")
      .setDesc("启用后会暴露 remote_rag.search 统一远程检索工具")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.remoteRag.enabled)
          .onChange(async (value) => {
            this.plugin.settings.remoteRag.enabled = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("远程 RAG 超时")
      .setDesc("所有 provider 共享超时，单位毫秒")
      .addText((text) =>
        text
          .setPlaceholder("8000")
          .setValue(String(this.plugin.settings.remoteRag.timeoutMs))
          .onChange(async (value) => {
            const parsed = parseInt(value, 10);
            if (!isNaN(parsed) && parsed > 0) {
              this.plugin.settings.remoteRag.timeoutMs = parsed;
              await this.plugin.saveSettings();
            }
          })
      );

    this.renderRemoteRagProviders(containerEl);

    // ── 允许命令执行
    new Setting(containerEl)
      .setName("允许执行命令")
      .setDesc("是否允许 agent 调用 ob_cli_command 工具")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.allowCommandExecution)
          .onChange(async (value) => {
            this.plugin.settings.allowCommandExecution = value;
            await this.plugin.saveSettings();
          })
      );

    containerEl.createEl("h3", { text: "Execution" });

    new Setting(containerEl)
      .setName("允许执行 Python")
      .setDesc("允许 run_python 执行本机 Python 代码或脚本")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.enablePythonExecution)
          .onChange(async (value) => {
            this.plugin.settings.enablePythonExecution = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Python 允许 vault 外执行")
      .setDesc("开启后，run_python 的 cwd/path 可使用 vault 外绝对路径")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.allowPythonOutsideVault)
          .onChange(async (value) => {
            this.plugin.settings.allowPythonOutsideVault = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("允许执行 JavaScript")
      .setDesc("允许 run_javascript 使用 Node.js 执行本机 JavaScript")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.enableJavaScriptExecution)
          .onChange(async (value) => {
            this.plugin.settings.enableJavaScriptExecution = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("JavaScript 允许 vault 外执行")
      .setDesc("开启后，run_javascript 的 cwd/path 可使用 vault 外绝对路径")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.allowJavaScriptOutsideVault)
          .onChange(async (value) => {
            this.plugin.settings.allowJavaScriptOutsideVault = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("允许执行 Shell")
      .setDesc("允许 run_shell 执行本机 shell 命令")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.enableShellExecution)
          .onChange(async (value) => {
            this.plugin.settings.enableShellExecution = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Shell 允许 vault 外执行")
      .setDesc("开启后，run_shell 的 cwd 可使用 vault 外绝对路径")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.allowShellOutsideVault)
          .onChange(async (value) => {
            this.plugin.settings.allowShellOutsideVault = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("允许 LaTeX 编译")
      .setDesc("允许 compile_latex_pdf 调用本机 LaTeX 引擎生成 PDF")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.enableLatexCompilation)
          .onChange(async (value) => {
            this.plugin.settings.enableLatexCompilation = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("LaTeX 允许 vault 外执行")
      .setDesc("开启后，compile_latex_pdf 的 cwd/path 可使用 vault 外绝对路径")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.allowLatexOutsideVault)
          .onChange(async (value) => {
            this.plugin.settings.allowLatexOutsideVault = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Python 命令")
      .setDesc("默认 python；如需指定环境可改为 python3 或完整路径")
      .addText((text) =>
        text
          .setPlaceholder("python")
          .setValue(this.plugin.settings.pythonCommand)
          .onChange(async (value) => {
            this.plugin.settings.pythonCommand = value.trim() || "python";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Node 命令")
      .setDesc("默认 node；用于 JavaScript 执行")
      .addText((text) =>
        text
          .setPlaceholder("node")
          .setValue(this.plugin.settings.nodeCommand)
          .onChange(async (value) => {
            this.plugin.settings.nodeCommand = value.trim() || "node";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Shell 命令")
      .setDesc("默认 auto；Windows 下自动优先使用 pwsh，其次 powershell，也可手动改为 bash 等")
      .addText((text) =>
        text
          .setPlaceholder("auto")
          .setValue(this.plugin.settings.shellCommand)
          .onChange(async (value) => {
            this.plugin.settings.shellCommand = value.trim() || "auto";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("默认 LaTeX 引擎")
      .setDesc("默认 xelatex；可选 xelatex、pdflatex、lualatex")
      .addText((text) =>
        text
          .setPlaceholder("xelatex")
          .setValue(this.plugin.settings.defaultLatexEngine)
          .onChange(async (value) => {
            this.plugin.settings.defaultLatexEngine = value.trim() || "xelatex";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("默认执行超时")
      .setDesc("Python、JavaScript、Shell 默认超时，单位毫秒")
      .addText((text) =>
        text
          .setPlaceholder("30000")
          .setValue(String(this.plugin.settings.defaultExecutionTimeoutMs))
          .onChange(async (value) => {
            const parsed = parseInt(value, 10);
            if (!isNaN(parsed) && parsed > 0) {
              this.plugin.settings.defaultExecutionTimeoutMs = parsed;
              await this.plugin.saveSettings();
            }
          })
      );

    new Setting(containerEl)
      .setName("LaTeX 默认超时")
      .setDesc("LaTeX 编译默认超时，单位毫秒")
      .addText((text) =>
        text
          .setPlaceholder("60000")
          .setValue(String(this.plugin.settings.defaultLatexTimeoutMs))
          .onChange(async (value) => {
            const parsed = parseInt(value, 10);
            if (!isNaN(parsed) && parsed > 0) {
              this.plugin.settings.defaultLatexTimeoutMs = parsed;
              await this.plugin.saveSettings();
            }
          })
      );

    new Setting(containerEl)
      .setName("最大输出字节数")
      .setDesc("stdout 和 stderr 各自最多保留的字节数")
      .addText((text) =>
        text
          .setPlaceholder("65536")
          .setValue(String(this.plugin.settings.maxOutputBytes))
          .onChange(async (value) => {
            const parsed = parseInt(value, 10);
            if (!isNaN(parsed) && parsed > 0) {
              this.plugin.settings.maxOutputBytes = parsed;
              await this.plugin.saveSettings();
            }
          })
      );

    // ── 审计日志
    new Setting(containerEl)
      .setName("启用审计日志")
      .setDesc("记录每次工具调用的信息")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.enableAuditLog)
          .onChange(async (value) => {
            this.plugin.settings.enableAuditLog = value;
            await this.plugin.saveSettings();
          })
      );

    // ── 开发者模式
    new Setting(containerEl)
      .setName("开发者模式")
      .setDesc("启用 /mcp/audit 等开发调试接口")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.developerMode)
          .onChange(async (value) => {
            this.plugin.settings.developerMode = value;
            await this.plugin.saveSettings();
          })
      );

    // ── 服务状态
    const statusEl = containerEl.createEl("p", {
      text: isRunning()
        ? `✅ 服务运行中：http://127.0.0.1:${this.plugin.settings.port}`
        : "❌ 服务未运行",
    });

    new Setting(containerEl)
      .setName("服务控制")
      .addButton((btn) =>
        btn
          .setButtonText(isRunning() ? "重启服务" : "启动服务")
          .onClick(async () => {
            if (!this.plugin.httpServer) {
              throw new Error("HTTP server is not initialized yet.");
            }
            await this.plugin.httpServer.restart();
            statusEl.setText(
              `✅ 服务运行中：http://127.0.0.1:${this.plugin.settings.port}`
            );
          })
      );
  }

  private renderRemoteRagProviders(containerEl: HTMLElement): void {
    const providers = this.plugin.settings.remoteRag.providers;
    const header = containerEl.createDiv("mcp-bridge-remote-rag-header");
    header.createEl("h4", { text: "RAGFlow" });

    const actions = header.createDiv("mcp-bridge-remote-rag-actions");
    const addRagflowButton = actions.createEl("button", {
      text: "+ 添加 RAGFlow",
    });
    addRagflowButton.onclick = () => {
      this.openRemoteRagProviderModal();
    };

    if (providers.length === 0) {
      containerEl.createDiv({
        cls: "mcp-bridge-empty-state",
        text: "尚未配置远程 RAG。",
      });
      return;
    }

    providers.forEach((provider, index) => {
      this.renderRemoteRagProviderRow(containerEl, provider, index);
    });
  }

  private renderRemoteRagProviderRow(
    containerEl: HTMLElement,
    provider: RemoteRagProviderConfig,
    index: number
  ): void {
    const ids =
      provider.datasetIds ?? [];
    const status = provider.enabled ? "启用" : "停用";
    const summary = [
      status,
      provider.baseUrl || "未配置地址",
      `${ids.length} 个知识库`,
    ].join(" · ");

    new Setting(containerEl)
      .setName(provider.baseUrl || provider.id || `RAGFlow ${index + 1}`)
      .setDesc(summary)
      .addButton((button) =>
        button.setButtonText("编辑").onClick(() => {
          this.openRemoteRagProviderModal(index);
        })
      )
      .addButton((button) =>
        button
          .setButtonText(provider.enabled ? "停用" : "启用")
          .onClick(async () => {
            this.plugin.settings.remoteRag.providers[index] = {
              ...provider,
              enabled: !provider.enabled,
            };
            await this.plugin.saveSettings();
            this.display();
          })
      )
      .addButton((button) =>
        button
          .setButtonText("删除")
          .setWarning()
          .onClick(async () => {
            this.plugin.settings.remoteRag.providers.splice(index, 1);
            await this.plugin.saveSettings();
            this.display();
          })
      );
  }

  private openRemoteRagProviderModal(index?: number): void {
    const existing =
      index === undefined
        ? createDefaultRemoteRagProvider(
            this.plugin.settings.remoteRag.providers.length
          )
        : this.plugin.settings.remoteRag.providers[index];
    const modal = new RemoteRagProviderModal(this.app, {
      title: index === undefined ? "添加 RAGFlow" : "编辑 RAGFlow",
      provider: existing,
      index:
        index === undefined
          ? this.plugin.settings.remoteRag.providers.length
          : index,
      onSubmit: async (provider) => {
        if (index === undefined) {
          this.plugin.settings.remoteRag.providers.push(provider);
        } else {
          this.plugin.settings.remoteRag.providers[index] = provider;
        }
        await this.plugin.saveSettings();
        this.display();
      },
    });
    modal.open();
  }
}
