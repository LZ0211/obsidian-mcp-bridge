"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => McpBridgePlugin
});
module.exports = __toCommonJS(main_exports);
var import_obsidian7 = require("obsidian");

// src/settings/defaults.ts
var DEFAULT_SETTINGS = {
  port: 27124,
  enableAuditLog: true,
  writableFolders: [],
  allowCommandExecution: true,
  enablePythonExecution: false,
  allowPythonOutsideVault: false,
  enableJavaScriptExecution: false,
  allowJavaScriptOutsideVault: false,
  enableShellExecution: false,
  allowShellOutsideVault: false,
  enableLatexCompilation: false,
  allowLatexOutsideVault: false,
  pythonCommand: "python",
  nodeCommand: "node",
  shellCommand: "auto",
  defaultLatexEngine: "xelatex",
  defaultExecutionTimeoutMs: 3e4,
  defaultLatexTimeoutMs: 6e4,
  maxOutputBytes: 65536,
  developerMode: false,
  remoteRag: {
    enabled: false,
    timeoutMs: 8e3,
    providers: []
  }
};

// src/adapters/settingsTab.ts
var import_obsidian = require("obsidian");

// src/remoteRag/providerConfig.ts
function normalizeRagflowDatasetId(value) {
  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }
  try {
    const url = new URL(trimmed);
    const parts = url.pathname.split("/").filter(Boolean);
    const datasetIndex = parts.lastIndexOf("dataset");
    if (datasetIndex >= 0 && datasetIndex + 1 < parts.length) {
      return parts[datasetIndex + 1] ?? trimmed;
    }
  } catch {
    return trimmed;
  }
  return trimmed;
}
function splitDatasetIdList(value) {
  return value.split(/[\r\n,]+/).map((item) => normalizeRagflowDatasetId(item)).filter(Boolean);
}

// src/adapters/settingsTab.ts
var joinIdList = (value) => (value ?? []).join("\n");
var createDefaultRemoteRagProvider = (index) => ({
  id: `ragflow-${index + 1}`,
  type: "ragflow",
  enabled: true,
  baseUrl: "",
  apiKey: "",
  datasetIds: []
});
var buildRemoteRagProviderId = (baseUrl, fallbackIndex, currentId) => {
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
  }
  return `ragflow-${fallbackIndex + 1}`;
};
var RemoteRagProviderModal = class extends import_obsidian.Modal {
  constructor(app, options) {
    super(app);
    this.options = options;
    this.draft = {
      ...options.provider,
      datasetIds: [...options.provider.datasetIds ?? []]
    };
  }
  draft;
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.createEl("h2", { text: this.options.title });
    this.renderForm(contentEl);
  }
  onClose() {
    this.contentEl.empty();
  }
  renderForm(contentEl) {
    new import_obsidian.Setting(contentEl).setName("\u542F\u7528").setDesc("\u5173\u95ED\u540E\u4FDD\u7559\u914D\u7F6E\uFF0C\u4F46 remote_rag.search \u4E0D\u4F1A\u8C03\u7528\u8BE5 provider").addToggle(
      (toggle) => toggle.setValue(this.draft.enabled).onChange((value) => {
        this.draft.enabled = value;
      })
    );
    new import_obsidian.Setting(contentEl).setName("\u670D\u52A1\u5730\u5740").setDesc("\u79C1\u6709\u5316\u90E8\u7F72\u5730\u5740\uFF0C\u4F8B\u5982 http://127.0.0.1:9380").addText(
      (text) => text.setPlaceholder("http://127.0.0.1:9380").setValue(this.draft.baseUrl).onChange((value) => {
        this.draft.baseUrl = value.trim();
      })
    );
    new import_obsidian.Setting(contentEl).setName("API Key").setDesc("\u53EF\u7559\u7A7A\uFF1B\u586B\u5199\u540E\u4F1A\u4EE5 Bearer token \u53D1\u9001").addText((text) => {
      text.inputEl.type = "password";
      text.setPlaceholder("\u53EF\u9009").setValue(this.draft.apiKey ?? "").onChange((value) => {
        this.draft.apiKey = value;
      });
    });
    new import_obsidian.Setting(contentEl).setName("\u77E5\u8BC6\u5E93").setDesc("\u6BCF\u884C\u4E00\u4E2A\u77E5\u8BC6\u5E93 ID\uFF0C\u4E5F\u53EF\u76F4\u63A5\u7C98\u8D34\u77E5\u8BC6\u5E93\u9875\u9762\u94FE\u63A5").addTextArea(
      (textArea) => textArea.setPlaceholder("dataset-id-1\ndataset-id-2").setValue(joinIdList(this.draft.datasetIds)).onChange((value) => {
        this.draft.datasetIds = splitDatasetIdList(value);
      })
    );
    new import_obsidian.Setting(contentEl).addButton(
      (button) => button.setButtonText("\u4FDD\u5B58").setCta().onClick(async () => {
        const normalized = this.normalizeDraft();
        if (!normalized.baseUrl) {
          new import_obsidian.Notice("\u670D\u52A1\u5730\u5740\u4E0D\u80FD\u4E3A\u7A7A");
          return;
        }
        await this.options.onSubmit(normalized);
        this.close();
      })
    ).addButton(
      (button) => button.setButtonText("\u53D6\u6D88").onClick(() => {
        this.close();
      })
    );
  }
  normalizeDraft() {
    const next = {
      ...this.draft,
      id: buildRemoteRagProviderId(
        this.draft.baseUrl,
        this.options.index,
        this.draft.id
      ),
      type: "ragflow",
      baseUrl: this.draft.baseUrl.trim(),
      apiKey: this.draft.apiKey?.trim() || void 0
    };
    next.datasetIds = next.datasetIds ?? [];
    return next;
  }
};
var McpBridgeSettingsTab = class extends import_obsidian.PluginSettingTab {
  plugin;
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }
  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("h2", { text: "MCP Bridge \u8BBE\u7F6E" });
    const isRunning = () => this.plugin.httpServer?.isRunning() ?? false;
    new import_obsidian.Setting(containerEl).setName("\u76D1\u542C\u7AEF\u53E3").setDesc("\u672C\u5730 HTTP \u670D\u52A1\u7AEF\u53E3\uFF08\u4FEE\u6539\u540E\u9700\u91CD\u542F\u670D\u52A1\uFF09").addText(
      (text) => text.setPlaceholder("27124").setValue(String(this.plugin.settings.port)).onChange(async (value) => {
        const port = parseInt(value, 10);
        if (!isNaN(port) && port > 1024 && port < 65535) {
          this.plugin.settings.port = port;
          await this.plugin.saveSettings();
        }
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u53EF\u5199\u76EE\u5F55").setDesc("\u6BCF\u884C\u4E00\u4E2A vault \u5185\u76F8\u5BF9\u8DEF\u5F84\uFF1B\u7559\u7A7A\u8868\u793A\u6574\u4E2A vault \u90FD\u53EF\u5199").addTextArea(
      (textArea) => textArea.setPlaceholder("Projects/\nInbox/").setValue(this.plugin.settings.writableFolders.join("\n")).onChange(async (value) => {
        this.plugin.settings.writableFolders = value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
        await this.plugin.saveSettings();
      })
    );
    containerEl.createEl("h3", { text: "Remote RAG" });
    new import_obsidian.Setting(containerEl).setName("\u542F\u7528\u8FDC\u7A0B RAG").setDesc("\u542F\u7528\u540E\u4F1A\u66B4\u9732 remote_rag.search \u7EDF\u4E00\u8FDC\u7A0B\u68C0\u7D22\u5DE5\u5177").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.remoteRag.enabled).onChange(async (value) => {
        this.plugin.settings.remoteRag.enabled = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u8FDC\u7A0B RAG \u8D85\u65F6").setDesc("\u6240\u6709 provider \u5171\u4EAB\u8D85\u65F6\uFF0C\u5355\u4F4D\u6BEB\u79D2").addText(
      (text) => text.setPlaceholder("8000").setValue(String(this.plugin.settings.remoteRag.timeoutMs)).onChange(async (value) => {
        const parsed = parseInt(value, 10);
        if (!isNaN(parsed) && parsed > 0) {
          this.plugin.settings.remoteRag.timeoutMs = parsed;
          await this.plugin.saveSettings();
        }
      })
    );
    this.renderRemoteRagProviders(containerEl);
    new import_obsidian.Setting(containerEl).setName("\u5141\u8BB8\u6267\u884C\u547D\u4EE4").setDesc("\u662F\u5426\u5141\u8BB8 agent \u8C03\u7528 ob_cli_command \u5DE5\u5177").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.allowCommandExecution).onChange(async (value) => {
        this.plugin.settings.allowCommandExecution = value;
        await this.plugin.saveSettings();
      })
    );
    containerEl.createEl("h3", { text: "Execution" });
    new import_obsidian.Setting(containerEl).setName("\u5141\u8BB8\u6267\u884C Python").setDesc("\u5141\u8BB8 run_python \u6267\u884C\u672C\u673A Python \u4EE3\u7801\u6216\u811A\u672C").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.enablePythonExecution).onChange(async (value) => {
        this.plugin.settings.enablePythonExecution = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Python \u5141\u8BB8 vault \u5916\u6267\u884C").setDesc("\u5F00\u542F\u540E\uFF0Crun_python \u7684 cwd/path \u53EF\u4F7F\u7528 vault \u5916\u7EDD\u5BF9\u8DEF\u5F84").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.allowPythonOutsideVault).onChange(async (value) => {
        this.plugin.settings.allowPythonOutsideVault = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u5141\u8BB8\u6267\u884C JavaScript").setDesc("\u5141\u8BB8 run_javascript \u4F7F\u7528 Node.js \u6267\u884C\u672C\u673A JavaScript").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.enableJavaScriptExecution).onChange(async (value) => {
        this.plugin.settings.enableJavaScriptExecution = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("JavaScript \u5141\u8BB8 vault \u5916\u6267\u884C").setDesc("\u5F00\u542F\u540E\uFF0Crun_javascript \u7684 cwd/path \u53EF\u4F7F\u7528 vault \u5916\u7EDD\u5BF9\u8DEF\u5F84").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.allowJavaScriptOutsideVault).onChange(async (value) => {
        this.plugin.settings.allowJavaScriptOutsideVault = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u5141\u8BB8\u6267\u884C Shell").setDesc("\u5141\u8BB8 run_shell \u6267\u884C\u672C\u673A shell \u547D\u4EE4").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.enableShellExecution).onChange(async (value) => {
        this.plugin.settings.enableShellExecution = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Shell \u5141\u8BB8 vault \u5916\u6267\u884C").setDesc("\u5F00\u542F\u540E\uFF0Crun_shell \u7684 cwd \u53EF\u4F7F\u7528 vault \u5916\u7EDD\u5BF9\u8DEF\u5F84").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.allowShellOutsideVault).onChange(async (value) => {
        this.plugin.settings.allowShellOutsideVault = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u5141\u8BB8 LaTeX \u7F16\u8BD1").setDesc("\u5141\u8BB8 compile_latex_pdf \u8C03\u7528\u672C\u673A LaTeX \u5F15\u64CE\u751F\u6210 PDF").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.enableLatexCompilation).onChange(async (value) => {
        this.plugin.settings.enableLatexCompilation = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("LaTeX \u5141\u8BB8 vault \u5916\u6267\u884C").setDesc("\u5F00\u542F\u540E\uFF0Ccompile_latex_pdf \u7684 cwd/path \u53EF\u4F7F\u7528 vault \u5916\u7EDD\u5BF9\u8DEF\u5F84").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.allowLatexOutsideVault).onChange(async (value) => {
        this.plugin.settings.allowLatexOutsideVault = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Python \u547D\u4EE4").setDesc("\u9ED8\u8BA4 python\uFF1B\u5982\u9700\u6307\u5B9A\u73AF\u5883\u53EF\u6539\u4E3A python3 \u6216\u5B8C\u6574\u8DEF\u5F84").addText(
      (text) => text.setPlaceholder("python").setValue(this.plugin.settings.pythonCommand).onChange(async (value) => {
        this.plugin.settings.pythonCommand = value.trim() || "python";
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Node \u547D\u4EE4").setDesc("\u9ED8\u8BA4 node\uFF1B\u7528\u4E8E JavaScript \u6267\u884C").addText(
      (text) => text.setPlaceholder("node").setValue(this.plugin.settings.nodeCommand).onChange(async (value) => {
        this.plugin.settings.nodeCommand = value.trim() || "node";
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("Shell \u547D\u4EE4").setDesc("\u9ED8\u8BA4 auto\uFF1BWindows \u4E0B\u81EA\u52A8\u4F18\u5148\u4F7F\u7528 pwsh\uFF0C\u5176\u6B21 powershell\uFF0C\u4E5F\u53EF\u624B\u52A8\u6539\u4E3A bash \u7B49").addText(
      (text) => text.setPlaceholder("auto").setValue(this.plugin.settings.shellCommand).onChange(async (value) => {
        this.plugin.settings.shellCommand = value.trim() || "auto";
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u9ED8\u8BA4 LaTeX \u5F15\u64CE").setDesc("\u9ED8\u8BA4 xelatex\uFF1B\u53EF\u9009 xelatex\u3001pdflatex\u3001lualatex").addText(
      (text) => text.setPlaceholder("xelatex").setValue(this.plugin.settings.defaultLatexEngine).onChange(async (value) => {
        this.plugin.settings.defaultLatexEngine = value.trim() || "xelatex";
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u9ED8\u8BA4\u6267\u884C\u8D85\u65F6").setDesc("Python\u3001JavaScript\u3001Shell \u9ED8\u8BA4\u8D85\u65F6\uFF0C\u5355\u4F4D\u6BEB\u79D2").addText(
      (text) => text.setPlaceholder("30000").setValue(String(this.plugin.settings.defaultExecutionTimeoutMs)).onChange(async (value) => {
        const parsed = parseInt(value, 10);
        if (!isNaN(parsed) && parsed > 0) {
          this.plugin.settings.defaultExecutionTimeoutMs = parsed;
          await this.plugin.saveSettings();
        }
      })
    );
    new import_obsidian.Setting(containerEl).setName("LaTeX \u9ED8\u8BA4\u8D85\u65F6").setDesc("LaTeX \u7F16\u8BD1\u9ED8\u8BA4\u8D85\u65F6\uFF0C\u5355\u4F4D\u6BEB\u79D2").addText(
      (text) => text.setPlaceholder("60000").setValue(String(this.plugin.settings.defaultLatexTimeoutMs)).onChange(async (value) => {
        const parsed = parseInt(value, 10);
        if (!isNaN(parsed) && parsed > 0) {
          this.plugin.settings.defaultLatexTimeoutMs = parsed;
          await this.plugin.saveSettings();
        }
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u6700\u5927\u8F93\u51FA\u5B57\u8282\u6570").setDesc("stdout \u548C stderr \u5404\u81EA\u6700\u591A\u4FDD\u7559\u7684\u5B57\u8282\u6570").addText(
      (text) => text.setPlaceholder("65536").setValue(String(this.plugin.settings.maxOutputBytes)).onChange(async (value) => {
        const parsed = parseInt(value, 10);
        if (!isNaN(parsed) && parsed > 0) {
          this.plugin.settings.maxOutputBytes = parsed;
          await this.plugin.saveSettings();
        }
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u542F\u7528\u5BA1\u8BA1\u65E5\u5FD7").setDesc("\u8BB0\u5F55\u6BCF\u6B21\u5DE5\u5177\u8C03\u7528\u7684\u4FE1\u606F").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.enableAuditLog).onChange(async (value) => {
        this.plugin.settings.enableAuditLog = value;
        await this.plugin.saveSettings();
      })
    );
    new import_obsidian.Setting(containerEl).setName("\u5F00\u53D1\u8005\u6A21\u5F0F").setDesc("\u542F\u7528 /mcp/audit \u7B49\u5F00\u53D1\u8C03\u8BD5\u63A5\u53E3").addToggle(
      (toggle) => toggle.setValue(this.plugin.settings.developerMode).onChange(async (value) => {
        this.plugin.settings.developerMode = value;
        await this.plugin.saveSettings();
      })
    );
    const statusEl = containerEl.createEl("p", {
      text: isRunning() ? `\u2705 \u670D\u52A1\u8FD0\u884C\u4E2D\uFF1Ahttp://127.0.0.1:${this.plugin.settings.port}` : "\u274C \u670D\u52A1\u672A\u8FD0\u884C"
    });
    new import_obsidian.Setting(containerEl).setName("\u670D\u52A1\u63A7\u5236").addButton(
      (btn) => btn.setButtonText(isRunning() ? "\u91CD\u542F\u670D\u52A1" : "\u542F\u52A8\u670D\u52A1").onClick(async () => {
        if (!this.plugin.httpServer) {
          throw new Error("HTTP server is not initialized yet.");
        }
        await this.plugin.httpServer.restart();
        statusEl.setText(
          `\u2705 \u670D\u52A1\u8FD0\u884C\u4E2D\uFF1Ahttp://127.0.0.1:${this.plugin.settings.port}`
        );
      })
    );
  }
  renderRemoteRagProviders(containerEl) {
    const providers = this.plugin.settings.remoteRag.providers;
    const header = containerEl.createDiv("mcp-bridge-remote-rag-header");
    header.createEl("h4", { text: "RAGFlow" });
    const actions = header.createDiv("mcp-bridge-remote-rag-actions");
    const addRagflowButton = actions.createEl("button", {
      text: "+ \u6DFB\u52A0 RAGFlow"
    });
    addRagflowButton.onclick = () => {
      this.openRemoteRagProviderModal();
    };
    if (providers.length === 0) {
      containerEl.createDiv({
        cls: "mcp-bridge-empty-state",
        text: "\u5C1A\u672A\u914D\u7F6E\u8FDC\u7A0B RAG\u3002"
      });
      return;
    }
    providers.forEach((provider, index) => {
      this.renderRemoteRagProviderRow(containerEl, provider, index);
    });
  }
  renderRemoteRagProviderRow(containerEl, provider, index) {
    const ids = provider.datasetIds ?? [];
    const status = provider.enabled ? "\u542F\u7528" : "\u505C\u7528";
    const summary = [
      status,
      provider.baseUrl || "\u672A\u914D\u7F6E\u5730\u5740",
      `${ids.length} \u4E2A\u77E5\u8BC6\u5E93`
    ].join(" \xB7 ");
    new import_obsidian.Setting(containerEl).setName(provider.baseUrl || provider.id || `RAGFlow ${index + 1}`).setDesc(summary).addButton(
      (button) => button.setButtonText("\u7F16\u8F91").onClick(() => {
        this.openRemoteRagProviderModal(index);
      })
    ).addButton(
      (button) => button.setButtonText(provider.enabled ? "\u505C\u7528" : "\u542F\u7528").onClick(async () => {
        this.plugin.settings.remoteRag.providers[index] = {
          ...provider,
          enabled: !provider.enabled
        };
        await this.plugin.saveSettings();
        this.display();
      })
    ).addButton(
      (button) => button.setButtonText("\u5220\u9664").setWarning().onClick(async () => {
        this.plugin.settings.remoteRag.providers.splice(index, 1);
        await this.plugin.saveSettings();
        this.display();
      })
    );
  }
  openRemoteRagProviderModal(index) {
    const existing = index === void 0 ? createDefaultRemoteRagProvider(
      this.plugin.settings.remoteRag.providers.length
    ) : this.plugin.settings.remoteRag.providers[index];
    const modal = new RemoteRagProviderModal(this.app, {
      title: index === void 0 ? "\u6DFB\u52A0 RAGFlow" : "\u7F16\u8F91 RAGFlow",
      provider: existing,
      index: index === void 0 ? this.plugin.settings.remoteRag.providers.length : index,
      onSubmit: async (provider) => {
        if (index === void 0) {
          this.plugin.settings.remoteRag.providers.push(provider);
        } else {
          this.plugin.settings.remoteRag.providers[index] = provider;
        }
        await this.plugin.saveSettings();
        this.display();
      }
    });
    modal.open();
  }
};

// src/core/toolRegistry.ts
var ToolRegistry = class {
  tools = /* @__PURE__ */ new Map();
  /**
   * 注册一个工具。
   * @param descriptor 工具描述符（名称、说明、schema）
   * @param handler    工具执行函数
   * @param source     来源标识，例如 "obsidian/vault"、"adapter/dataview"、"inject/my-plugin"
   */
  register(descriptor, handler, source) {
    const resolveDescriptor = () => typeof descriptor === "function" ? descriptor() : descriptor;
    const descriptorSnapshot = resolveDescriptor();
    if (this.tools.has(descriptorSnapshot.name)) {
      console.warn(
        `[MCPBridge] Tool "${descriptorSnapshot.name}" already registered from "${this.tools.get(descriptorSnapshot.name).source}", overwriting with source "${source}".`
      );
    }
    this.tools.set(descriptorSnapshot.name, {
      get descriptor() {
        return resolveDescriptor();
      },
      handler,
      source
    });
  }
  /**
   * 批量注册工具。
   */
  registerMany(items, source) {
    for (const item of items) {
      this.register(item.descriptor, item.handler, source);
    }
  }
  /**
   * 注销一个工具。
   */
  unregister(name) {
    return this.tools.delete(name);
  }
  /**
   * 注销某一来源注册的所有工具。
   */
  unregisterBySource(source) {
    for (const [name, tool] of this.tools.entries()) {
      if (tool.source === source) {
        this.tools.delete(name);
      }
    }
  }
  /**
   * 查找工具处理器。
   */
  resolve(name) {
    return this.tools.get(name);
  }
  /**
   * 返回全部工具描述符列表（用于 tools/list 接口）。
   */
  listDescriptors() {
    return Array.from(this.tools.values()).map((t) => t.descriptor);
  }
  /**
   * 返回全部已注册工具（包含来源与暴露层级）。
   */
  listRegistered() {
    return Array.from(this.tools.values());
  }
  /**
   * 按来源列出工具。
   */
  listBySource() {
    const result = {};
    for (const [name, tool] of this.tools.entries()) {
      if (!result[tool.source])
        result[tool.source] = [];
      result[tool.source].push(name);
    }
    return result;
  }
};

// src/core/auditLogger.ts
var AuditLogger = class {
  entries = [];
  maxEntries = 1e3;
  enabled;
  constructor(enabled) {
    this.enabled = enabled;
  }
  setEnabled(enabled) {
    this.enabled = enabled;
  }
  log(entry) {
    if (!this.enabled)
      return;
    this.entries.unshift(entry);
    if (this.entries.length > this.maxEntries) {
      this.entries.length = this.maxEntries;
    }
  }
  getEntries(limit = 100) {
    return this.entries.slice(0, limit);
  }
  clear() {
    this.entries = [];
  }
};

// src/server/httpServer.ts
var http = __toESM(require("http"));

// src/core/serializer.ts
var MAX_DEPTH = 8;
function safeSerialize(value, depth = 0, seen = /* @__PURE__ */ new WeakSet()) {
  if (depth > MAX_DEPTH)
    return "[MaxDepthReached]";
  if (value === null || value === void 0)
    return value;
  const type = typeof value;
  if (type === "string" || type === "number" || type === "boolean") {
    return value;
  }
  if (type === "function")
    return "[Function]";
  if (type === "symbol")
    return "[Symbol]";
  if (type === "bigint")
    return value.toString();
  if (typeof Node !== "undefined" && value instanceof Node) {
    return "[DOMNode]";
  }
  if (Array.isArray(value)) {
    return value.map((item) => safeSerialize(item, depth + 1, seen));
  }
  if (type === "object") {
    return serializeObject(value, depth, seen);
  }
  return String(value);
}
function serializeObject(obj, depth, seen) {
  if (seen.has(obj))
    return "[Circular]";
  seen.add(obj);
  const result = {};
  for (const key of Object.keys(obj)) {
    try {
      const val = obj[key];
      if (typeof val === "function")
        continue;
      result[key] = safeSerialize(val, depth + 1, seen);
    } catch {
      result[key] = "[SerializeError]";
    }
  }
  return result;
}

// src/core/toolVisibility.ts
var BUILTIN_VISIBLE_TOOL_NAMES = /* @__PURE__ */ new Set([
  "ob_read",
  "ob_write_note",
  "ob_write_metadata",
  "ob_file_ops",
  "ob_search",
  "current_datetime",
  "eval_js",
  "run_python",
  "run_javascript",
  "run_shell",
  "compile_latex_pdf",
  "remote_rag_search",
  "dataview_query",
  "dataview_pages",
  "dataview_evaluate",
  "templater_create_from_template",
  "pipe",
  "pipe_list_tools",
  "pipe_describe_tool",
  "pipe_validate",
  "ob_export_note_html",
  "ob_export_canvas_image",
  "ob_export_note_pdf"
]);
function isExecutionToolEnabled(toolName, settings) {
  if (toolName === "ob_cli_command") {
    return settings.allowCommandExecution;
  }
  if (toolName === "run_python") {
    return settings.enablePythonExecution;
  }
  if (toolName === "run_javascript") {
    return settings.enableJavaScriptExecution;
  }
  if (toolName === "run_shell") {
    return settings.enableShellExecution;
  }
  if (toolName === "compile_latex_pdf") {
    return settings.enableLatexCompilation;
  }
  return true;
}
function isToolVisible(registered, settings) {
  if (!isExecutionToolEnabled(registered.descriptor.name, settings)) {
    return false;
  }
  return BUILTIN_VISIBLE_TOOL_NAMES.has(registered.descriptor.name) || registered.source.startsWith("inject/");
}

// src/server/mcpProtocol.ts
var MCP_PROTOCOL_VERSION = "2025-03-26";
var SUPPORTED_PROTOCOL_VERSIONS = [MCP_PROTOCOL_VERSION];
function isToolExposed(registered, settings) {
  return isToolVisible(registered, settings);
}
function listExposedTools(registry, settings) {
  return registry.listRegistered().filter((tool) => isToolExposed(tool, settings)).map((tool) => ({
    name: tool.descriptor.name,
    description: tool.descriptor.description,
    inputSchema: tool.descriptor.inputSchema,
    annotations: tool.descriptor.annotations
  }));
}
function listExposedSources(registry, settings) {
  const visible = new Set(
    registry.listRegistered().filter((tool) => isToolExposed(tool, settings)).map((tool) => tool.descriptor.name)
  );
  const grouped = registry.listBySource();
  return Object.fromEntries(
    Object.entries(grouped).map(([source, names]) => [
      source,
      names.filter((name) => visible.has(name))
    ]).filter(([, names]) => names.length > 0)
  );
}
function buildToolsListResult(tools) {
  const sorted = [...tools].sort((left, right) => left.name.localeCompare(right.name));
  return {
    tools: sorted,
    routing: {}
  };
}
async function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk.toString("utf8");
      if (raw.length > 1e6) {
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
function sendJson(res, status, data) {
  const body = JSON.stringify(safeSerialize(data));
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(body),
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, mcp-protocol-version",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
  });
  res.end(body);
}
function sendEmpty(res, status) {
  res.writeHead(status, {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, mcp-protocol-version",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
  });
  res.end();
}
function sendRpcError(res, id, code, message, data) {
  const body = {
    jsonrpc: "2.0",
    id,
    error: {
      code,
      message,
      data: safeSerialize(data)
    }
  };
  sendJson(res, 200, body);
}
async function executeTool(auditLogger, registered, args) {
  const startMs = Date.now();
  let success = false;
  let errorMsg;
  try {
    const result = await registered.handler(args);
    success = true;
    return {
      content: [
        {
          type: "text",
          text: result === void 0 ? "" : typeof result === "string" ? result : JSON.stringify(safeSerialize(result))
        }
      ],
      ...result && typeof result === "object" && !Array.isArray(result) ? { structuredContent: safeSerialize(result) } : {}
    };
  } catch (error) {
    errorMsg = error instanceof Error ? error.message : String(error);
    return {
      content: [{ type: "text", text: `Error: ${errorMsg}` }],
      isError: true
    };
  } finally {
    auditLogger.log({
      ts: Date.now(),
      tool: registered.descriptor.name,
      source: registered.source,
      args,
      success,
      durationMs: Date.now() - startMs,
      error: errorMsg
    });
  }
}
function handleListTools(req, res, registry, _settings) {
  const result = buildToolsListResult(listExposedTools(registry, _settings));
  sendJson(res, 200, {
    ...result,
    routing: {
      ...result.routing,
      groupedBySource: safeSerialize(listExposedSources(registry, _settings))
    }
  });
}
async function handleCallTool(req, res, registry, auditLogger, settings) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (e) {
    sendJson(res, 400, { error: { code: -32700, message: "Parse error" } });
    return;
  }
  const { name, arguments: args = {} } = body;
  if (!name) {
    sendJson(res, 400, {
      error: { code: -32602, message: "Missing tool name" }
    });
    return;
  }
  const registered = registry.resolve(name);
  if (!registered || !isToolExposed(registered, settings)) {
    sendJson(res, 404, {
      error: { code: -32601, message: `Tool not found: "${name}"` }
    });
    return;
  }
  sendJson(
    res,
    200,
    await executeTool(auditLogger, registered, args)
  );
}
async function handleRpcRequest(req, res, registry, auditLogger, settings) {
  let body;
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
  const responses = [];
  let hadRequest = false;
  for (const message of messages) {
    if (!message || typeof message !== "object" || Array.isArray(message)) {
      responses.push({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32600, message: "Invalid Request" }
      });
      hadRequest = true;
      continue;
    }
    const rpc = message;
    const id = "id" in rpc && (typeof rpc.id === "string" || typeof rpc.id === "number" || rpc.id === null) ? rpc.id : null;
    const isRequest = "id" in rpc;
    const method = rpc.method;
    if (rpc.jsonrpc !== "2.0" || !method) {
      if (isRequest) {
        responses.push({
          jsonrpc: "2.0",
          id,
          error: { code: -32600, message: "Invalid Request" }
        });
        hadRequest = true;
      }
      continue;
    }
    if (method === "initialize") {
      if (!isRequest)
        continue;
      hadRequest = true;
      const requestedVersion = typeof rpc.params?.["protocolVersion"] === "string" ? rpc.params["protocolVersion"] : MCP_PROTOCOL_VERSION;
      const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requestedVersion) ? requestedVersion : MCP_PROTOCOL_VERSION;
      responses.push({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion,
          capabilities: {
            tools: {}
          },
          serverInfo: {
            name: "mcp-bridge",
            version: "0.1.0"
          },
          instructions: "Use tools/list to inspect tools and tools/call to invoke them."
        }
      });
      continue;
    }
    if (method === "ping") {
      if (!isRequest)
        continue;
      hadRequest = true;
      responses.push({
        jsonrpc: "2.0",
        id,
        result: {}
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
      if (!isRequest)
        continue;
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
            groupedBySource: safeSerialize(listExposedSources(registry, settings))
          }
        }
      });
      continue;
    }
    if (method === "tools/call") {
      if (!isRequest)
        continue;
      hadRequest = true;
      const name = rpc.params?.["name"];
      const args = rpc.params?.["arguments"] ?? {};
      if (typeof name !== "string" || !name) {
        responses.push({
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: "Missing tool name" }
        });
        continue;
      }
      const registered = registry.resolve(name);
      if (!registered || !isToolExposed(registered, settings)) {
        responses.push({
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: `Unknown tool: ${name}` }
        });
        continue;
      }
      responses.push({
        jsonrpc: "2.0",
        id,
        result: safeSerialize(await executeTool(auditLogger, registered, args))
      });
      continue;
    }
    if (isRequest) {
      hadRequest = true;
      responses.push({
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: `Method not found: "${method}"` }
      });
    }
  }
  if (!hadRequest) {
    sendEmpty(res, 202);
    return;
  }
  sendJson(res, 200, Array.isArray(body) ? responses : responses[0]);
}

// src/server/router.ts
function countExposedTools(registry, settings) {
  return listExposedTools(registry, settings).length;
}
function createRouter(registry, auditLogger, getSettings) {
  return async (req, res) => {
    try {
      const settings = getSettings();
      const { method, url } = req;
      if (method === "OPTIONS") {
        res.writeHead(204, {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Authorization, Content-Type, mcp-protocol-version"
        });
        res.end();
        return;
      }
      if (url === "/health" && method === "GET") {
        sendJson(res, 200, {
          status: "ok",
          version: "0.1.0",
          tools: countExposedTools(registry, settings)
        });
        return;
      }
      if ((url === "/" || url === "/mcp") && method === "POST") {
        await handleRpcRequest(req, res, registry, auditLogger, settings);
        return;
      }
      if ((url === "/" || url === "/mcp") && method === "GET") {
        sendJson(res, 405, {
          error: {
            code: 405,
            message: "GET is not supported on this MCP endpoint. Use POST JSON-RPC requests."
          }
        });
        return;
      }
      if ((url === "/" || url === "/mcp") && method === "DELETE") {
        sendJson(res, 405, {
          error: {
            code: 405,
            message: "DELETE is not supported by this stateless MCP endpoint."
          }
        });
        return;
      }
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
            message: "Internal server error"
          }
        });
      } else {
        res.end();
      }
    }
  };
}

// src/server/httpServer.ts
var McpHttpServer = class {
  server = null;
  registry;
  auditLogger;
  getSettings;
  constructor(registry, auditLogger, getSettings) {
    this.registry = registry;
    this.auditLogger = auditLogger;
    this.getSettings = getSettings;
  }
  /** 启动服务，绑定到 127.0.0.1 */
  start() {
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
  stop() {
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
  async restart() {
    await this.stop();
    await this.start();
  }
  isRunning() {
    return this.server !== null && this.server.listening;
  }
};

// src/obsidian/graphService.ts
var BFS_MAX_TOTAL_NODES = 500;
var GraphService = class {
  app;
  graph = { nodes: {}, outEdges: {}, inEdges: {} };
  buildPromise = null;
  constructor(app) {
    this.app = app;
  }
  // ── 图构建 ────────────────────────────────────────────────────────────────
  /** 惰性构建图索引，多次调用只执行一次，并发调用共享同一 promise */
  async buildIndex() {
    if (this.buildPromise)
      return this.buildPromise;
    this.buildPromise = (async () => {
      this.graph = { nodes: {}, outEdges: {}, inEdges: {} };
      const files = this.app.vault.getMarkdownFiles();
      const startMs = Date.now();
      const BATCH = 60;
      for (let i = 0; i < files.length; i += BATCH) {
        const batch = files.slice(i, i + BATCH);
        await Promise.all(batch.map((file) => this.indexFile(file)));
      }
      const elapsed = Date.now() - startMs;
      console.log(`[MCPBridge] Graph indexed: ${files.length} notes in ${elapsed}ms`);
    })();
    return this.buildPromise;
  }
  /** 增量更新单个文件 */
  async indexFile(file) {
    const cache = this.app.metadataCache.getFileCache(file);
    const path2 = file.path;
    const content = await this.readContent(file);
    const node = {
      path: path2,
      basename: file.basename,
      tags: cache?.tags?.map((t) => t.tag) ?? [],
      aliases: cache?.frontmatter?.["aliases"] ?? [],
      mtime: file.stat.mtime,
      frontmatter: cache?.frontmatter ? { ...cache.frontmatter } : void 0
    };
    this.graph.nodes[path2] = node;
    if (this.graph.outEdges[path2]) {
      for (const oldEdge of this.graph.outEdges[path2]) {
        const inList = this.graph.inEdges[oldEdge.to];
        if (inList) {
          this.graph.inEdges[oldEdge.to] = inList.filter(
            (e) => e.from !== path2
          );
        }
      }
    }
    this.graph.outEdges[path2] = [];
    const resolvedLinks = this.app.metadataCache.resolvedLinks[path2] ?? {};
    for (const targetPath of Object.keys(resolvedLinks)) {
      const rawLinks = cache?.links ?? [];
      const matchingLinks = rawLinks.filter((l3) => {
        const dest = this.app.metadataCache.getFirstLinkpathDest(
          l3.link,
          path2
        );
        return dest?.path === targetPath;
      });
      for (const link of matchingLinks) {
        const context = this.extractLinkContext(content, link.original ?? link.link);
        const edge = {
          from: path2,
          to: targetPath,
          type: "wikilink",
          context,
          heading: link.displayText
        };
        this.graph.outEdges[path2].push(edge);
        if (!this.graph.inEdges[targetPath]) {
          this.graph.inEdges[targetPath] = [];
        }
        this.graph.inEdges[targetPath].push(edge);
      }
      if (matchingLinks.length === 0) {
        const edge = { from: path2, to: targetPath, type: "markdown" };
        this.graph.outEdges[path2].push(edge);
        if (!this.graph.inEdges[targetPath]) {
          this.graph.inEdges[targetPath] = [];
        }
        this.graph.inEdges[targetPath].push(edge);
      }
    }
  }
  async readContent(file) {
    try {
      return await this.app.vault.cachedRead(file);
    } catch {
      return "";
    }
  }
  extractLinkContext(content, linkText) {
    const idx = content.indexOf(linkText);
    if (idx === -1)
      return "";
    const start = Math.max(0, idx - 80);
    const end = Math.min(content.length, idx + linkText.length + 80);
    return content.slice(start, end).replace(/\n/g, " ").trim();
  }
  removeFile(path2) {
    delete this.graph.nodes[path2];
    const outEdges = this.graph.outEdges[path2] ?? [];
    for (const edge of outEdges) {
      if (this.graph.inEdges[edge.to]) {
        this.graph.inEdges[edge.to] = this.graph.inEdges[edge.to].filter(
          (e) => e.from !== path2
        );
      }
    }
    delete this.graph.outEdges[path2];
    delete this.graph.inEdges[path2];
  }
  // ── 查询接口 ──────────────────────────────────────────────────────────────
  isReady() {
    return this.buildPromise !== null;
  }
  getNode(path2) {
    return this.graph.nodes[path2];
  }
  getOutEdges(path2) {
    return this.graph.outEdges[path2] ?? [];
  }
  getInEdges(path2) {
    return this.graph.inEdges[path2] ?? [];
  }
  /**
   * BFS 扩展，获取起始节点的邻居子图。
   * @param maxTotalNodes 总节点数上限（含起始节点），默认 500
   */
  expandNeighbors(startPath, depth = 2, limitPerHop = 20, maxTotalNodes = BFS_MAX_TOTAL_NODES) {
    const visitedNodes = /* @__PURE__ */ new Set([startPath]);
    const resultEdges = [];
    let frontier = [startPath];
    for (let d2 = 0; d2 < depth; d2++) {
      const nextFrontier = [];
      for (const current of frontier) {
        const neighbors = [
          ...this.getOutEdges(current),
          ...this.getInEdges(current)
        ];
        let count = 0;
        for (const edge of neighbors) {
          const neighbor = edge.from === current ? edge.to : edge.from;
          if (!visitedNodes.has(neighbor)) {
            visitedNodes.add(neighbor);
            resultEdges.push(edge);
            nextFrontier.push(neighbor);
            count++;
            if (count >= limitPerHop)
              break;
            if (visitedNodes.size >= maxTotalNodes)
              break;
          }
        }
        if (visitedNodes.size >= maxTotalNodes)
          break;
      }
      frontier = nextFrontier;
      if (frontier.length === 0 || visitedNodes.size >= maxTotalNodes)
        break;
    }
    const nodes = Array.from(visitedNodes).map((p) => this.graph.nodes[p]).filter(Boolean);
    return { nodes, edges: resultEdges };
  }
  rankRelatedNotes(query, startPath, limit = 10, depth = 2) {
    const queryLower = query.toLowerCase();
    const queryTerms = queryLower.split(/\s+/).filter(Boolean);
    const candidates = startPath && this.graph.nodes[startPath] ? this.expandNeighbors(startPath, depth, BFS_MAX_TOTAL_NODES).nodes : Object.values(this.graph.nodes);
    const startOutPaths = new Set(
      startPath ? this.getOutEdges(startPath).map((e) => e.to) : []
    );
    const startInPaths = new Set(
      startPath ? this.getInEdges(startPath).map((e) => e.from) : []
    );
    const coCitationTargets = new Set(
      startPath ? this.getOutEdges(startPath).map((e) => e.to) : []
    );
    const now = Date.now();
    const ONE_MONTH = 30 * 24 * 60 * 60 * 1e3;
    const ranked = candidates.filter((n) => n.path !== startPath).map((node) => {
      const searchText = [
        node.basename,
        ...node.tags,
        ...node.aliases,
        node.frontmatter?.["title"] ?? ""
      ].join(" ").toLowerCase();
      const textScore = queryTerms.length > 0 ? queryTerms.filter((t) => searchText.includes(t)).length / queryTerms.length : 0;
      const backlinkCount = this.getInEdges(node.path).length;
      const backlinkScore = Math.min(backlinkCount / 10, 1);
      const outlinkScore = startOutPaths.has(node.path) ? 1 : startInPaths.has(node.path) ? 0.5 : 0;
      const sharedTargets = this.getOutEdges(node.path).filter(
        (e) => coCitationTargets.has(e.to)
      ).length;
      const coCitationScore = Math.min(sharedTargets / 5, 1);
      const metadataScore = queryTerms.length > 0 ? node.tags.some(
        (tag) => queryTerms.some((t) => tag.toLowerCase().includes(t))
      ) ? 1 : 0 : 0;
      const recencyScore = Math.max(
        0,
        1 - (now - node.mtime) / ONE_MONTH
      );
      const mocBoost = /moc|index|map of content/i.test(node.path) ? 1 : 0;
      const score = 0.35 * textScore + 0.2 * backlinkScore + 0.15 * outlinkScore + 0.1 * coCitationScore + 0.1 * metadataScore + 0.05 * recencyScore + 0.05 * mocBoost;
      const matchedContexts = this.getInEdges(node.path).slice(0, 3).map((edge) => ({
        source: edge.from,
        heading: edge.heading,
        excerpt: edge.context ?? ""
      }));
      return {
        path: node.path,
        score,
        reasons: {
          textScore,
          backlinkScore,
          outlinkScore,
          coCitationScore,
          metadataScore,
          recencyScore,
          mocBoost
        },
        matchedContexts
      };
    }).filter((r) => r.score > 0.01).sort((a, b2) => b2.score - a.score).slice(0, limit);
    return ranked;
  }
  findBridgeNotes(pathA, pathB, limit = 5) {
    const neighborA = /* @__PURE__ */ new Set([
      pathA,
      ...this.getOutEdges(pathA).map((e) => e.to),
      ...this.getInEdges(pathA).map((e) => e.from)
    ]);
    const neighborB = /* @__PURE__ */ new Set([
      pathB,
      ...this.getOutEdges(pathB).map((e) => e.to),
      ...this.getInEdges(pathB).map((e) => e.from)
    ]);
    const bridges = [];
    for (const path2 of neighborA) {
      if (neighborB.has(path2) && path2 !== pathA && path2 !== pathB) {
        const node = this.graph.nodes[path2];
        if (node)
          bridges.push(node);
      }
    }
    return bridges.slice(0, limit);
  }
};

// src/obsidian/vaultTools.ts
var import_obsidian3 = require("obsidian");

// src/obsidian/vaultSearch.ts
var import_obsidian2 = require("obsidian");
async function searchVaultNotes(app, params) {
  const {
    query,
    folder = "",
    limit = 20,
    searchContent = true,
    searchFrontmatter = false,
    caseSensitive = false
  } = params;
  const normalizedQuery = query.trim();
  if (!normalizedQuery) {
    throw new Error("Search query cannot be empty.");
  }
  const searchQuery = caseSensitive ? normalizedQuery : normalizedQuery.toLowerCase();
  const terms = searchQuery.split(/\s+/).filter(Boolean);
  const scoringTerms = terms.length > 1 ? [...terms, searchQuery] : terms;
  const termDocFreq = /* @__PURE__ */ new Map();
  const candidates = [];
  const normalizedFolder = normalizeFolderFilter(folder);
  const files = app.vault.getMarkdownFiles().filter((file) => isInFolder(file.path, normalizedFolder));
  let totalDocLength = 0;
  for (const file of files) {
    const content = await app.vault.cachedRead(file);
    const searchText = buildSearchText(
      file,
      content,
      searchContent,
      searchFrontmatter
    );
    const normalizedSearchText = caseSensitive ? searchText : searchText.toLowerCase();
    const docLength = normalizedSearchText.split(/\s+/).filter(Boolean).length || 1;
    totalDocLength += docLength;
    const basename = caseSensitive ? file.basename : file.basename.toLowerCase();
    const path2 = caseSensitive ? file.path : file.path.toLowerCase();
    const filenameMatched = terms.some(
      (term) => basename.includes(term) || path2.includes(term)
    );
    const termFreqs = /* @__PURE__ */ new Map();
    let matchCount = filenameMatched ? 1 : 0;
    for (const term of scoringTerms) {
      let count = 0;
      let cursor = 0;
      while ((cursor = normalizedSearchText.indexOf(term, cursor)) !== -1) {
        count++;
        cursor += term.length;
      }
      if (count > 0) {
        termFreqs.set(term, count);
        termDocFreq.set(term, (termDocFreq.get(term) ?? 0) + 1);
        matchCount += count;
      }
    }
    if (matchCount === 0) {
      continue;
    }
    const firstIndex = terms.map((term) => normalizedSearchText.indexOf(term)).filter((index) => index >= 0).sort((left, right) => left - right)[0];
    candidates.push({
      file,
      searchText: normalizedSearchText,
      termFreqs,
      docLength,
      excerpt: buildExcerpt(content, firstIndex),
      matchCount,
      line: firstIndex === void 0 ? 0 : content.slice(0, firstIndex).split("\n").length,
      filenameMatched
    });
  }
  const avgDocLength = candidates.length > 0 ? totalDocLength / candidates.length : 1;
  return candidates.map(
    (candidate) => scoreCandidate(
      app,
      candidate,
      scoringTerms,
      termDocFreq,
      candidates.length,
      avgDocLength
    )
  ).sort((left, right) => right.score - left.score).slice(0, Math.max(1, Math.min(limit, 100)));
}
function normalizeFolderFilter(folder) {
  return (0, import_obsidian2.normalizePath)((folder ?? "").trim()).replace(/\/$/, "");
}
function isInFolder(path2, folder) {
  if (!folder)
    return true;
  return path2 === folder || path2.startsWith(`${folder}/`);
}
function buildSearchText(file, content, searchContent, searchFrontmatter) {
  const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---\n?/);
  const frontmatter = frontmatterMatch?.[1] ?? "";
  const body = frontmatterMatch ? content.slice(frontmatterMatch[0].length) : content;
  const parts = [file.path, file.basename];
  if (searchFrontmatter) {
    parts.push(frontmatter);
  }
  if (searchContent) {
    parts.push(body);
  }
  return parts.join("\n");
}
function buildExcerpt(content, firstIndex) {
  if (firstIndex === void 0) {
    return content.slice(0, 120).trim();
  }
  const start = Math.max(0, firstIndex - 60);
  const end = Math.min(content.length, firstIndex + 120);
  const excerpt = content.slice(start, end).replace(/\s+/g, " ").trim();
  return `${start > 0 ? "\u2026" : ""}${excerpt}${end < content.length ? "\u2026" : ""}`;
}
function scoreCandidate(app, candidate, terms, termDocFreq, docCount, avgDocLength) {
  const cache = app.metadataCache.getFileCache(candidate.file);
  const frontmatterTitle = String(cache?.frontmatter?.["title"] ?? "");
  const tags = cache?.tags?.map((tag) => tag.tag) ?? [];
  const k1 = 1.2;
  const b2 = 0.75;
  let score = candidate.filenameMatched ? 2 : 0;
  for (const term of terms) {
    const tf = candidate.termFreqs.get(term) ?? 0;
    if (tf === 0)
      continue;
    const df = termDocFreq.get(term) ?? 0;
    const idf = Math.log(1 + (docCount - df + 0.5) / (df + 0.5));
    const numerator = tf * (k1 + 1);
    const denominator = tf + k1 * (1 - b2 + b2 * (candidate.docLength / avgDocLength));
    score += idf * (numerator / denominator);
  }
  if (frontmatterTitle) {
    const loweredTitle = frontmatterTitle.toLowerCase();
    score += terms.filter((term) => loweredTitle.includes(term.toLowerCase())).length * 1.5;
  }
  if (tags.length > 0) {
    score += terms.filter(
      (term) => tags.some((tag) => tag.toLowerCase().includes(term.toLowerCase()))
    ).length;
  }
  return {
    path: candidate.file.path,
    basename: candidate.file.basename,
    score: Number(score.toFixed(4)),
    excerpt: candidate.excerpt,
    matchCount: candidate.matchCount,
    line: candidate.line,
    frontmatterTitle,
    tags
  };
}

// src/obsidian/vaultTools.ts
function createVaultTools(app, getSettings) {
  function normalizeVaultPath2(path2) {
    return (0, import_obsidian3.normalizePath)(path2.trim());
  }
  function normalizeFolderFilter2(folder) {
    return normalizeVaultPath2(folder ?? "").replace(/\/$/, "");
  }
  function isInFolder2(path2, folder) {
    if (!folder)
      return true;
    return path2 === folder || path2.startsWith(`${folder}/`);
  }
  function checkWritable(path2) {
    const { writableFolders } = getSettings();
    if (writableFolders.length === 0)
      return;
    const normalizedPath = normalizeVaultPath2(path2).toLowerCase();
    const allowed = writableFolders.some((folder) => {
      const normalizedFolder = normalizeVaultPath2(folder).toLowerCase();
      return normalizedPath === normalizedFolder || normalizedPath.startsWith(`${normalizedFolder}/`);
    });
    if (!allowed) {
      throw new Error(
        `Write not allowed for path "${path2}". Check writableFolders setting.`
      );
    }
  }
  function resolveAbstractFile(path2) {
    const file = app.vault.getAbstractFileByPath(normalizeVaultPath2(path2));
    if (!file) {
      throw new Error(`Path not found: "${path2}"`);
    }
    return file;
  }
  function resolveFile(path2) {
    const file = app.vault.getAbstractFileByPath(normalizeVaultPath2(path2));
    if (!(file instanceof import_obsidian3.TFile)) {
      throw new Error(`File not found: "${path2}"`);
    }
    return file;
  }
  async function ensureFolder2(path2) {
    const normalized = normalizeVaultPath2(path2);
    if (!normalized)
      return;
    const existing = app.vault.getAbstractFileByPath(normalized);
    if (existing instanceof import_obsidian3.TFolder)
      return;
    if (existing) {
      throw new Error(`A file already exists at folder path "${normalized}"`);
    }
    const parts = normalized.split("/");
    let current = "";
    for (const part of parts) {
      current = current ? `${current}/${part}` : part;
      const currentExisting = app.vault.getAbstractFileByPath(current);
      if (!currentExisting) {
        await app.vault.createFolder(current);
      } else if (!(currentExisting instanceof import_obsidian3.TFolder)) {
        throw new Error(`A file already exists at "${current}"`);
      }
    }
  }
  async function ensureParentFolder2(path2) {
    const segments = normalizeVaultPath2(path2).split("/");
    segments.pop();
    await ensureFolder2(segments.join("/"));
  }
  function getFileMetadata(file) {
    const cache = app.metadataCache.getFileCache(file);
    return {
      path: file.path,
      basename: file.basename,
      frontmatter: cache?.frontmatter ?? {},
      tags: cache?.tags?.map((tag) => tag.tag) ?? [],
      aliases: cache?.frontmatter?.["aliases"] ?? [],
      headings: cache?.headings?.map((heading) => ({
        level: heading.level,
        heading: heading.heading
      })) ?? [],
      mtime: file.stat.mtime,
      ctime: file.stat.ctime,
      size: file.stat.size
    };
  }
  async function readNote(path2) {
    const file = resolveFile(path2);
    const content = await app.vault.cachedRead(file);
    return {
      ...getFileMetadata(file),
      content
    };
  }
  function collectTagCounts2(folder) {
    const counts = /* @__PURE__ */ new Map();
    const normalizedFolder = normalizeFolderFilter2(folder);
    for (const file of app.vault.getMarkdownFiles()) {
      if (!isInFolder2(file.path, normalizedFolder))
        continue;
      const cache = app.metadataCache.getFileCache(file);
      for (const tag of cache?.tags ?? []) {
        counts.set(tag.tag, (counts.get(tag.tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).map(([tag, count]) => ({ tag, count })).sort((left, right) => right.count - left.count || left.tag.localeCompare(right.tag));
  }
  return [
    {
      descriptor: {
        name: "ob_list_notes",
        description: "List markdown notes in the vault. Optionally filter by folder prefix. Returns { total, files:[{path, basename, mtime, size}] }.",
        inputSchema: {
          type: "object",
          properties: {
            folder: {
              type: "string",
              description: "Optional folder prefix to filter. Default: all folders."
            },
            limit: {
              type: "integer",
              description: "Max results to return. Default 100, max 500.",
              default: 100
            }
          }
        }
      },
      handler: async (args) => {
        const folder = normalizeFolderFilter2(args["folder"]);
        const limit = Math.max(
          1,
          Math.min(args["limit"] ?? 100, 500)
        );
        const matchedFiles = app.vault.getMarkdownFiles().filter((file) => isInFolder2(file.path, folder)).map((file) => ({
          path: file.path,
          basename: file.basename,
          mtime: file.stat.mtime,
          size: file.stat.size
        }));
        return {
          total: matchedFiles.length,
          files: matchedFiles.slice(0, limit)
        };
      }
    },
    {
      descriptor: {
        name: "ob_read_note",
        description: "Read a single note with full content and metadata. Use ob_read for large notes (supports pagination). Returns { path, basename, content, frontmatter, tags, aliases, headings, mtime, ctime, size }.",
        inputSchema: {
          type: "object",
          properties: {
            path: {
              type: "string",
              description: 'Vault-relative note path, e.g. "Folder/Note.md". .md extension optional. Throws if not found.'
            }
          },
          required: ["path"]
        }
      },
      handler: async (args) => readNote(args["path"])
    },
    {
      descriptor: {
        name: "ob_read_notes",
        description: "Batch read multiple notes. Throws if ANY path is missing. For partial-failure-tolerant batch read, use ob_read with action=batch_get. Returns { count, notes:[{path, basename, content, frontmatter, ...}] }.",
        inputSchema: {
          type: "object",
          properties: {
            paths: {
              type: "array",
              description: "Array of vault-relative note paths. All must exist \u2014 any missing path throws an error.",
              items: { type: "string" }
            }
          },
          required: ["paths"]
        }
      },
      handler: async (args) => {
        const paths = args["paths"] ?? [];
        const notes = await Promise.all(paths.map((path2) => readNote(path2)));
        return {
          count: notes.length,
          notes
        };
      }
    },
    {
      descriptor: {
        name: "ob_write_note",
        description: "Create or overwrite a note with full content. Auto-creates parent folders. Overwrites existing note silently. Returns { success:true, path }.",
        inputSchema: {
          type: "object",
          properties: {
            path: { type: "string", description: "Vault-relative note path. Auto-creates parent folders if needed." },
            content: { type: "string", description: "Complete markdown content for the note." }
          },
          required: ["path", "content"]
        }
      },
      handler: async (args) => {
        const path2 = normalizeVaultPath2(args["path"]);
        const content = args["content"];
        checkWritable(path2);
        await ensureParentFolder2(path2);
        const existing = app.vault.getAbstractFileByPath(path2);
        if (existing instanceof import_obsidian3.TFile) {
          await app.vault.modify(existing, content);
        } else if (existing) {
          throw new Error(`A folder already exists at note path "${path2}".`);
        } else {
          await app.vault.create(path2, content);
        }
        return { success: true, path: path2 };
      }
    },
    {
      descriptor: {
        name: "ob_append_to_note",
        description: "Append text to the end of a note. Set createIfMissing:true to auto-create the note (and parent folders) if it does not exist. Returns { success:true, path, created? }.",
        inputSchema: {
          type: "object",
          properties: {
            path: { type: "string", description: "Vault-relative note path." },
            content: { type: "string", description: "Text to append at end of note." },
            createIfMissing: {
              type: "boolean",
              description: "If true, create the note (and parent folders) when missing. Default false (throws NOT_FOUND).",
              default: false
            }
          },
          required: ["path", "content"]
        }
      },
      handler: async (args) => {
        const path2 = normalizeVaultPath2(args["path"]);
        const content = args["content"];
        const createIfMissing = args["createIfMissing"] ?? false;
        checkWritable(path2);
        const existing = app.vault.getAbstractFileByPath(path2);
        if (existing instanceof import_obsidian3.TFile) {
          await app.vault.append(existing, content);
          return { success: true, path: path2 };
        }
        if (!createIfMissing) {
          throw new Error(`File not found: "${path2}"`);
        }
        await ensureParentFolder2(path2);
        await app.vault.create(path2, content);
        return { success: true, path: path2, created: true };
      }
    },
    {
      descriptor: {
        name: "ob_update_note",
        description: "Replace text in a note by exact string match. Throws if oldString is not found or is empty. replaceAll:true replaces every occurrence, false (default) replaces only the first. Returns { success:true, path, replaced } (replaced = number of occurrences changed).",
        inputSchema: {
          type: "object",
          properties: {
            path: { type: "string", description: "Vault-relative note path. Must exist." },
            oldString: { type: "string", description: "Exact text to find. Must be non-empty and present in the file (whitespace-sensitive)." },
            newString: { type: "string", description: "Replacement text. Use empty string to delete oldString." },
            replaceAll: {
              type: "boolean",
              description: "true = replace all occurrences, false (default) = replace first only.",
              default: false
            }
          },
          required: ["path", "oldString", "newString"]
        }
      },
      handler: async (args) => {
        const path2 = normalizeVaultPath2(args["path"]);
        const oldString = args["oldString"];
        const newString = args["newString"];
        const replaceAll = args["replaceAll"] ?? false;
        checkWritable(path2);
        if (!oldString) {
          throw new Error("oldString cannot be empty.");
        }
        const file = resolveFile(path2);
        let occurrences = 0;
        await app.vault.process(file, (data) => {
          occurrences = data.split(oldString).length - 1;
          if (occurrences === 0) {
            throw new Error(`String not found: "${oldString}"`);
          }
          return replaceAll ? data.split(oldString).join(newString) : data.replace(oldString, newString);
        });
        return {
          success: true,
          path: path2,
          replaced: replaceAll ? occurrences : 1
        };
      }
    },
    {
      descriptor: {
        name: "ob_update_frontmatter",
        description: "Atomically update YAML frontmatter. set writes/overwrites key:value pairs; remove deletes keys. At least one of set or remove is required (both can be used together). Returns { success:true, path, frontmatter } (the final state).",
        inputSchema: {
          type: "object",
          properties: {
            path: { type: "string", description: "Vault-relative note path. Must exist." },
            set: {
              type: "object",
              description: "Key:value pairs to write/overwrite in frontmatter. Values can be string, number, boolean, array, or object."
            },
            remove: {
              type: "array",
              description: "Array of frontmatter key names to delete. Non-existent keys are ignored.",
              items: { type: "string" }
            }
          },
          required: ["path"]
        }
      },
      handler: async (args) => {
        const path2 = normalizeVaultPath2(args["path"]);
        const setValues = args["set"] ?? {};
        const removeKeys = args["remove"] ?? [];
        checkWritable(path2);
        const file = resolveFile(path2);
        await app.fileManager.processFrontMatter(file, (frontmatter) => {
          for (const [key, value] of Object.entries(setValues)) {
            frontmatter[key] = value;
          }
          for (const key of removeKeys) {
            delete frontmatter[key];
          }
        });
        return {
          success: true,
          path: path2,
          frontmatter: app.metadataCache.getFileCache(file)?.frontmatter ?? {}
        };
      }
    },
    {
      descriptor: {
        name: "ob_get_note_metadata",
        description: "Get note metadata without content. Faster than ob_read_note when you only need frontmatter/tags/headings. Returns { path, basename, frontmatter, tags, aliases, headings, mtime, ctime, size }.",
        inputSchema: {
          type: "object",
          properties: {
            path: { type: "string", description: "\u7B14\u8BB0\u8DEF\u5F84" }
          },
          required: ["path"]
        }
      },
      handler: async (args) => getFileMetadata(resolveFile(args["path"]))
    },
    {
      descriptor: {
        name: "ob_get_file_cache",
        description: "Get raw Obsidian metadata cache for a note. Debug use only \u2014 prefer ob_get_note_metadata for normal use. Returns { path, cache }.",
        inputSchema: {
          type: "object",
          properties: {
            path: { type: "string", description: "\u7B14\u8BB0\u8DEF\u5F84" }
          },
          required: ["path"]
        }
      },
      handler: async (args) => {
        const file = resolveFile(args["path"]);
        return {
          path: file.path,
          cache: app.metadataCache.getFileCache(file)
        };
      }
    },
    {
      descriptor: {
        name: "ob_resolve_link",
        description: "Resolve a wikilink or relative link using Obsidian's rules. Given a link target and source file, returns the resolved file path. Returns { linkpath, sourcePath, resolved:boolean, file?:{path, basename}, linktext? }.",
        inputSchema: {
          type: "object",
          properties: {
            linkpath: { type: "string", description: 'Link target to resolve, e.g. "Note" or "Folder/Note". Supports wikilinks and relative paths.' },
            sourcePath: { type: "string", description: "Source file path for relative resolution. The note that contains the link." },
            omitMdExtension: {
              type: "boolean",
              description: "\u751F\u6210 linktext \u65F6\u662F\u5426\u7701\u7565 .md",
              default: true
            }
          },
          required: ["linkpath", "sourcePath"]
        }
      },
      handler: async (args) => {
        const linkpath = args["linkpath"];
        const sourcePath = normalizeVaultPath2(args["sourcePath"]);
        const omitMdExtension = args["omitMdExtension"] ?? true;
        const destination = app.metadataCache.getFirstLinkpathDest(
          linkpath,
          sourcePath
        );
        if (!destination) {
          return {
            linkpath,
            sourcePath,
            resolved: false,
            file: null,
            linktext: null
          };
        }
        return {
          linkpath,
          sourcePath,
          resolved: true,
          file: {
            path: destination.path,
            basename: destination.basename
          },
          linktext: app.metadataCache.fileToLinktext(
            destination,
            sourcePath,
            omitMdExtension
          )
        };
      }
    },
    {
      descriptor: {
        name: "ob_get_link_index",
        description: "Get resolved and unresolved link index for a note. resolvedLinks maps target path \u2192 count; unresolvedLinks maps link text \u2192 count. Returns { path, resolvedLinks:{}, unresolvedLinks:{} }.",
        inputSchema: {
          type: "object",
          properties: {
            path: { type: "string", description: "\u7B14\u8BB0\u8DEF\u5F84" }
          },
          required: ["path"]
        }
      },
      handler: async (args) => {
        const path2 = normalizeVaultPath2(args["path"]);
        resolveFile(path2);
        return {
          path: path2,
          resolvedLinks: app.metadataCache.resolvedLinks[path2] ?? {},
          unresolvedLinks: app.metadataCache.unresolvedLinks[path2] ?? {}
        };
      }
    },
    {
      descriptor: {
        name: "ob_list_tags",
        description: "List all tags with usage counts, optionally filtered by folder. Sorted by count descending. Returns { total, tags:[{tag, count}] }.",
        inputSchema: {
          type: "object",
          properties: {
            folder: {
              type: "string",
              description: "Optional folder prefix to limit scope."
            },
            limit: {
              type: "integer",
              description: "Max tags to return. Default 100, max 500.",
              default: 100
            }
          }
        }
      },
      handler: async (args) => {
        const folder = normalizeFolderFilter2(args["folder"]);
        const limit = Math.max(
          1,
          Math.min(args["limit"] ?? 100, 500)
        );
        const tags = collectTagCounts2(folder);
        return {
          total: tags.length,
          tags: tags.slice(0, limit)
        };
      }
    },
    {
      descriptor: {
        name: "ob_search_notes",
        description: "Full-text BM25 search across note paths, headings, tags, and body. Results ranked by relevance with score, excerpt, and matching line number. Returns { query, count, results:[{path, basename, score, excerpt?, line?}] }.",
        inputSchema: {
          type: "object",
          properties: {
            query: { type: "string", description: "Search keywords. Required." },
            folder: {
              type: "string",
              description: "Optional folder prefix to limit search scope."
            },
            limit: {
              type: "integer",
              description: "Max results. Default 20.",
              default: 20
            },
            searchContent: {
              type: "boolean",
              description: "Search note body text. Default true.",
              default: true
            },
            searchFrontmatter: {
              type: "boolean",
              description: "Search raw YAML frontmatter. Default false.",
              default: false
            },
            caseSensitive: {
              type: "boolean",
              description: "Case-sensitive search. Default false.",
              default: false
            }
          },
          required: ["query"]
        }
      },
      handler: async (args) => {
        const results = await searchVaultNotes(app, {
          query: args["query"],
          folder: normalizeFolderFilter2(args["folder"]),
          limit: args["limit"],
          searchContent: args["searchContent"],
          searchFrontmatter: args["searchFrontmatter"],
          caseSensitive: args["caseSensitive"]
        });
        return {
          query: args["query"],
          count: results.length,
          results
        };
      }
    },
    {
      descriptor: {
        name: "ob_move_note",
        description: "Move or rename a note. Auto-updates all incoming links. Auto-creates parent folders for newPath. Returns { success:true, oldPath, newPath }.",
        inputSchema: {
          type: "object",
          properties: {
            oldPath: { type: "string", description: "Current note path. Must exist." },
            newPath: { type: "string", description: "New note path. Parent folders created automatically." }
          },
          required: ["oldPath", "newPath"]
        }
      },
      handler: async (args) => {
        const oldPath = normalizeVaultPath2(args["oldPath"]);
        const newPath = normalizeVaultPath2(args["newPath"]);
        checkWritable(oldPath);
        checkWritable(newPath);
        await ensureParentFolder2(newPath);
        const file = resolveFile(oldPath);
        await app.fileManager.renameFile(file, newPath);
        return { success: true, oldPath, newPath };
      }
    },
    {
      descriptor: {
        name: "ob_delete_note",
        description: "Delete a note. Default: move to system trash (recoverable). Set permanent:true for permanent deletion (cannot be undone). Returns { success:true, path, permanent }.",
        inputSchema: {
          type: "object",
          properties: {
            path: { type: "string", description: "Vault-relative note path. Must exist." },
            permanent: {
              type: "boolean",
              description: "true = permanent delete (no trash), false (default) = move to system trash.",
              default: false
            }
          },
          required: ["path"]
        }
      },
      handler: async (args) => {
        const path2 = normalizeVaultPath2(args["path"]);
        const permanent = args["permanent"] ?? false;
        checkWritable(path2);
        const file = resolveFile(path2);
        if (permanent) {
          await app.vault.delete(file, true);
        } else {
          await app.fileManager.trashFile(file);
        }
        return { success: true, path: path2, permanent };
      }
    },
    {
      descriptor: {
        name: "ob_manage_folder",
        description: "Manage vault folders. create (needs path), rename (needs path + newPath), move (needs path + newPath), delete (needs path, optional permanent). Returns { success:true, operation, path, oldPath?, newPath?, permanent? }.",
        inputSchema: {
          type: "object",
          properties: {
            operation: {
              type: "string",
              description: "create | rename (needs newPath) | move (needs newPath) | delete (optional permanent flag)",
              enum: ["create", "rename", "move", "delete"]
            },
            path: { type: "string", description: "Folder path in vault." },
            newPath: {
              type: "string",
              description: "Required for rename/move. New folder path."
            },
            permanent: {
              type: "boolean",
              description: "For delete: true = permanent, false (default) = trash.",
              default: false
            }
          },
          required: ["operation", "path"]
        }
      },
      handler: async (args) => {
        const operation = args["operation"];
        const path2 = normalizeVaultPath2(args["path"]);
        const newPath = args["newPath"];
        const permanent = args["permanent"] ?? false;
        checkWritable(path2);
        if (operation === "create") {
          await ensureFolder2(path2);
          return { success: true, operation, path: path2 };
        }
        const folder = resolveAbstractFile(path2);
        if (!(folder instanceof import_obsidian3.TFolder)) {
          throw new Error(`Folder not found: "${path2}"`);
        }
        if (operation === "delete") {
          if (permanent) {
            await app.vault.delete(folder, true);
          } else {
            await app.fileManager.trashFile(folder);
          }
          return { success: true, operation, path: path2, permanent };
        }
        if (!newPath) {
          throw new Error(`newPath is required for "${operation}"`);
        }
        const normalizedNewPath = normalizeVaultPath2(newPath);
        checkWritable(normalizedNewPath);
        await ensureParentFolder2(normalizedNewPath);
        await app.fileManager.renameFile(folder, normalizedNewPath);
        return {
          success: true,
          operation,
          oldPath: path2,
          newPath: normalizedNewPath
        };
      }
    }
  ];
}

// src/obsidian/graphTools.ts
function createGraphTools(app, graph) {
  function requireGraphNode(path2) {
    if (!graph.getNode(path2)) {
      throw new Error(`Graph node not found: "${path2}"`);
    }
  }
  const tools = [
    // ── get_backlinks
    {
      descriptor: {
        name: "ob_get_backlinks",
        description: "Get all notes that link TO the specified note (incoming links / backlinks). Each backlink includes source path, link type, surrounding context, and optional heading. Returns { path, backlinkCount, backlinks:[{from, type, context, heading?}] }.",
        inputSchema: {
          type: "object",
          properties: {
            path: { type: "string", description: "\u7B14\u8BB0\u8DEF\u5F84" }
          },
          required: ["path"]
        }
      },
      handler: async (args) => {
        const path2 = args["path"];
        requireGraphNode(path2);
        const edges = graph.getInEdges(path2);
        return {
          path: path2,
          backlinkCount: edges.length,
          backlinks: edges.map((e) => ({
            from: e.from,
            type: e.type,
            context: e.context,
            heading: e.heading
          }))
        };
      }
    },
    // ── get_outlinks
    {
      descriptor: {
        name: "ob_get_outlinks",
        description: "Get all notes that the specified note links TO (outgoing links). Each outlink includes target path, link type, and surrounding context. Returns { path, outlinkCount, outlinks:[{to, type, context}] }.",
        inputSchema: {
          type: "object",
          properties: {
            path: { type: "string", description: "\u7B14\u8BB0\u8DEF\u5F84" }
          },
          required: ["path"]
        }
      },
      handler: async (args) => {
        const path2 = args["path"];
        requireGraphNode(path2);
        const edges = graph.getOutEdges(path2);
        return {
          path: path2,
          outlinkCount: edges.length,
          outlinks: edges.map((e) => ({
            to: e.to,
            type: e.type,
            context: e.context
          }))
        };
      }
    },
    // ── expand_graph
    {
      descriptor: {
        name: "ob_expand_graph",
        description: "BFS-expand a local subgraph around a center note. depth controls hops (default 2), limitPerHop caps nodes per level (default 20). Returns { centerPath, nodeCount, edgeCount, nodes, edges }.",
        inputSchema: {
          type: "object",
          properties: {
            path: { type: "string", description: "\u8D77\u59CB\u7B14\u8BB0\u8DEF\u5F84" },
            depth: {
              type: "integer",
              description: "\u6269\u5C55\u6DF1\u5EA6\uFF0C\u9ED8\u8BA4 2",
              default: 2
            },
            limitPerHop: {
              type: "integer",
              description: "\u6BCF\u5C42\u6700\u591A\u8282\u70B9\u6570\uFF0C\u9ED8\u8BA4 20",
              default: 20
            }
          },
          required: ["path"]
        }
      },
      handler: async (args) => {
        const path2 = args["path"];
        requireGraphNode(path2);
        const depth = args["depth"] ?? 2;
        const limitPerHop = args["limitPerHop"] ?? 20;
        const result = graph.expandNeighbors(path2, depth, limitPerHop);
        return {
          centerPath: path2,
          nodeCount: result.nodes.length,
          edgeCount: result.edges.length,
          nodes: result.nodes,
          edges: result.edges
        };
      }
    },
    // ── rank_related_notes
    {
      descriptor: {
        name: "ob_rank_related_notes",
        description: "Rank related notes by combining link distance, co-citation, tag overlap, heading similarity, and recency. Provide query (topic keywords) and/or startNote (graph distance anchor). depth controls how far to expand for co-citation (default 2). Returns { query, startNote, count, results }.",
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "\u641C\u7D22/\u4E3B\u9898\u67E5\u8BE2\u8BCD",
              default: ""
            },
            startNote: {
              type: "string",
              description: "\u53EF\u9009\uFF1A\u8D77\u59CB\u7B14\u8BB0\u8DEF\u5F84\uFF0C\u7528\u4E8E\u8BA1\u7B97\u94FE\u63A5\u8DDD\u79BB"
            },
            limit: {
              type: "integer",
              description: "\u6700\u591A\u8FD4\u56DE\u6570\u91CF\uFF0C\u9ED8\u8BA4 10",
              default: 10
            },
            depth: {
              type: "integer",
              description: "\u56FE\u6269\u5C55\u6DF1\u5EA6\uFF08\u5F71\u54CD\u5171\u5F15\u8BA1\u7B97\uFF09\uFF0C\u9ED8\u8BA4 2",
              default: 2
            }
          }
        }
      },
      handler: async (args) => {
        const query = args["query"] ?? "";
        const startNote = args["startNote"];
        if (startNote) {
          requireGraphNode(startNote);
        }
        const limit = args["limit"] ?? 10;
        const depth = args["depth"] ?? 2;
        const results = graph.rankRelatedNotes(query, startNote, limit, depth);
        return { query, startNote, count: results.length, results };
      }
    },
    // ── find_bridge_notes
    {
      descriptor: {
        name: "ob_find_bridge_notes",
        description: "Find notes that bridge between the neighborhoods of two notes in the link graph. Useful for discovering connecting themes. Returns { pathA, pathB, count, bridges }.",
        inputSchema: {
          type: "object",
          properties: {
            pathA: { type: "string", description: "\u7B2C\u4E00\u4E2A\u7B14\u8BB0\u8DEF\u5F84" },
            pathB: { type: "string", description: "\u7B2C\u4E8C\u4E2A\u7B14\u8BB0\u8DEF\u5F84" },
            limit: {
              type: "integer",
              description: "\u6700\u591A\u8FD4\u56DE\u6570\u91CF\uFF0C\u9ED8\u8BA4 5",
              default: 5
            }
          },
          required: ["pathA", "pathB"]
        }
      },
      handler: async (args) => {
        const pathA = args["pathA"];
        const pathB = args["pathB"];
        requireGraphNode(pathA);
        requireGraphNode(pathB);
        const limit = args["limit"] ?? 5;
        const bridges = graph.findBridgeNotes(pathA, pathB, limit);
        return { pathA, pathB, count: bridges.length, bridges };
      }
    }
  ];
  return tools;
}

// src/obsidian/workspaceTools.ts
var import_obsidian4 = require("obsidian");
function createWorkspaceTools(app) {
  return [
    // ── get_active_note
    {
      descriptor: {
        name: "ob_get_active_note",
        description: "Get the currently active (focused) note in Obsidian. Returns { active:{path, basename, content, frontmatter, tags} } or { active:null } if no file is open.",
        inputSchema: { type: "object", properties: {} }
      },
      handler: async () => {
        const file = app.workspace.getActiveFile();
        if (!file)
          return { active: null };
        const content = await app.vault.read(file);
        const cache = app.metadataCache.getFileCache(file);
        return {
          active: {
            path: file.path,
            basename: file.basename,
            content,
            frontmatter: cache?.frontmatter ?? {},
            tags: cache?.tags?.map((t) => t.tag) ?? []
          }
        };
      }
    },
    // ── open_note
    {
      descriptor: {
        name: "ob_open_note",
        description: "Open a note in Obsidian's workspace (UI only, does not return content). Set newLeaf:true to open in a new tab. Returns { success:true, opened }.",
        inputSchema: {
          type: "object",
          properties: {
            path: { type: "string", description: "\u7B14\u8BB0\u8DEF\u5F84" },
            newLeaf: {
              type: "boolean",
              description: "\u662F\u5426\u5728\u65B0\u6807\u7B7E\u9875\u6253\u5F00\uFF0C\u9ED8\u8BA4 false",
              default: false
            }
          },
          required: ["path"]
        }
      },
      handler: async (args) => {
        const path2 = (0, import_obsidian4.normalizePath)(args["path"]);
        const newLeaf = args["newLeaf"] ?? false;
        const file = app.vault.getAbstractFileByPath(path2);
        if (!file || !(file instanceof import_obsidian4.TFile)) {
          throw new Error(`File not found: "${path2}"`);
        }
        await app.workspace.getLeaf(newLeaf).openFile(file);
        return { success: true, opened: path2 };
      }
    },
    // ── list_open_tabs
    {
      descriptor: {
        name: "ob_list_open_tabs",
        description: "List all currently open file tabs in the Obsidian workspace. Each tab shows path and active (boolean). Returns { count, tabs:[{path, active}] }.",
        inputSchema: { type: "object", properties: {} }
      },
      handler: async () => {
        const leaves = [];
        const activeFile = app.workspace.getActiveFile();
        app.workspace.iterateAllLeaves((leaf) => {
          const view = leaf.view;
          const file = view.file;
          if (file instanceof import_obsidian4.TFile) {
            leaves.push({
              path: file.path,
              active: file.path === activeFile?.path
            });
          }
        });
        return { count: leaves.length, tabs: leaves };
      }
    },
    {
      descriptor: {
        name: "ob_list_workspace_leaves",
        description: 'List all workspace leaves (panels/tabs). Optionally filter by viewType (e.g. "markdown", "canvas", "search"). Returns { count, leaves:[{viewType, path, active}] }.',
        inputSchema: {
          type: "object",
          properties: {
            viewType: {
              type: "string",
              description: "\u53EF\u9009\uFF1A\u4EC5\u8FD4\u56DE\u6307\u5B9A viewType \u7684 leaves"
            }
          }
        }
      },
      handler: async (args) => {
        const viewType = args["viewType"]?.trim();
        const activeFile = app.workspace.getActiveFile();
        const leaves = [];
        app.workspace.iterateAllLeaves((leaf) => {
          const currentViewType = leaf.view.getViewType();
          if (viewType && currentViewType !== viewType)
            return;
          const file = leaf.view.file;
          leaves.push({
            viewType: currentViewType,
            path: file instanceof import_obsidian4.TFile ? file.path : null,
            active: file instanceof import_obsidian4.TFile ? file.path === activeFile?.path : false
          });
        });
        return {
          count: leaves.length,
          leaves
        };
      }
    }
  ];
}

// src/obsidian/commandTools.ts
function createCommandTools(app, getSettings) {
  function getAllCommands() {
    return Object.values(
      app.commands.commands
    );
  }
  function formatHotkey(hotkey) {
    const modifiers = hotkey.modifiers?.join("+");
    return modifiers ? `${modifiers}+${hotkey.key}` : hotkey.key;
  }
  function getCustomHotkeys(commandId) {
    const hotkeyManager = app;
    return hotkeyManager.hotkeyManager?.customKeys?.[commandId] ?? [];
  }
  function toCommandDoc(command) {
    const defaultHotkeys = command.hotkeys ?? [];
    const customHotkeys = getCustomHotkeys(command.id);
    const source = command.id.includes(":") ? command.id.split(":")[0] : "core";
    return {
      id: command.id,
      name: command.name,
      source,
      icon: command.icon ?? null,
      hasCheckCallback: typeof command.checkCallback === "function",
      hasEditorCallback: typeof command.editorCallback === "function",
      hasCallback: typeof command.callback === "function",
      hotkeys: {
        custom: customHotkeys.map(formatHotkey),
        default: defaultHotkeys.map(formatHotkey)
      }
    };
  }
  function executeObsidianCommand(commandId) {
    if (!getSettings().allowCommandExecution) {
      throw new Error("Command execution is disabled in settings.");
    }
    const command = getAllCommands().find((item) => item.id === commandId);
    if (!command) {
      throw new Error(`Unknown command id: "${commandId}"`);
    }
    const success = app.commands.executeCommandById(commandId);
    return { commandId, success };
  }
  return [
    // ── cli_command_docs（官方 CLI 对齐）
    {
      descriptor: {
        name: "ob_cli_command_docs",
        description: `List or look up Obsidian commands. Pass "id" to get one command's full details. Pass "filter" (keyword search in id/name) or "prefix" (id starts with) to list matching commands. Returns { command } for single id lookup, or { count, commands } for list queries.`,
        inputSchema: {
          type: "object",
          properties: {
            id: {
              type: "string",
              description: "\u53EF\u9009\uFF1A\u6307\u5B9A\u547D\u4EE4 ID\uFF0C\u8FD4\u56DE\u5355\u4E2A\u547D\u4EE4\u6587\u6863"
            },
            filter: {
              type: "string",
              description: "\u53EF\u9009\uFF1A\u6309\u547D\u4EE4 ID \u6216\u540D\u79F0\u5173\u952E\u8BCD\u8FC7\u6EE4"
            },
            prefix: {
              type: "string",
              description: "\u53EF\u9009\uFF1A\u6309\u547D\u4EE4 ID \u524D\u7F00\u8FC7\u6EE4"
            },
            limit: {
              type: "integer",
              description: "\u53EF\u9009\uFF1A\u6700\u5927\u8FD4\u56DE\u6570\u91CF\uFF0C\u9ED8\u8BA4 100",
              default: 100
            }
          }
        }
      },
      handler: async (args) => {
        const id = args["id"]?.trim();
        const filter = args["filter"]?.trim().toLowerCase();
        const prefix = args["prefix"]?.trim().toLowerCase();
        const limit = Math.max(
          1,
          Math.min(args["limit"] ?? 100, 1e3)
        );
        const allCommands = getAllCommands();
        if (id) {
          const command = allCommands.find((item) => item.id === id);
          if (!command) {
            throw new Error(`Unknown command id: "${id}"`);
          }
          return { command: toCommandDoc(command) };
        }
        const commands = allCommands.filter(
          (cmd) => prefix ? cmd.id.toLowerCase().startsWith(prefix) : true
        ).filter(
          (cmd) => filter ? cmd.id.toLowerCase().includes(filter) || cmd.name.toLowerCase().includes(filter) : true
        ).slice(0, limit).map((cmd) => toCommandDoc(cmd));
        return { count: commands.length, commands };
      }
    },
    // ── cli_command（官方 CLI 对齐）
    {
      descriptor: {
        name: "ob_cli_command",
        description: "Execute an Obsidian command by its ID. Requires allowCommandExecution=true in settings. Use ob_cli_command_docs to discover available commands first. Returns { success:true, commandId }.",
        inputSchema: {
          type: "object",
          properties: {
            id: { type: "string", description: "\u547D\u4EE4 ID" }
          },
          required: ["id"]
        }
      },
      handler: async (args) => executeObsidianCommand(args["id"])
    },
    // ── list_installed_plugins
    {
      descriptor: {
        name: "ob_list_installed_plugins",
        description: "\u5217\u51FA\u5DF2\u5B89\u88C5\u793E\u533A\u63D2\u4EF6\u53CA\u542F\u7528\u72B6\u6001\u3002\u2192 { count, plugins:[{id,name,version,description,enabled}] }",
        inputSchema: { type: "object", properties: {} }
      },
      handler: async () => {
        const plugins = app.plugins;
        const list = Object.values(plugins.manifests).map((m2) => ({
          id: m2.id,
          name: m2.name,
          version: m2.version,
          description: m2.description,
          enabled: plugins.enabledPlugins.has(m2.id)
        }));
        return { count: list.length, plugins: list };
      }
    }
  ];
}

// src/obsidian/sandboxTools.ts
var import_node_vm = __toESM(require("vm"));
function cloneInput(value) {
  if (value === void 0)
    return void 0;
  try {
    return structuredClone(value);
  } catch {
    return JSON.parse(JSON.stringify(value));
  }
}
function ensureSerializable(value) {
  if (value === void 0)
    return null;
  if (value === null)
    return null;
  const valueType = typeof value;
  if (valueType === "function" || valueType === "symbol" || valueType === "bigint") {
    throw new Error(`Unsupported result type: ${valueType}`);
  }
  if (value instanceof Promise) {
    throw new Error("Async result is not supported.");
  }
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    throw new Error("Result must be JSON-serializable.");
  }
}
function createSandboxTools() {
  return [
    {
      descriptor: {
        name: "eval_js",
        description: "Execute JavaScript in a compute-only sandbox (no file/network/process I/O). The code runs as a function body \u2014 you MUST use `return` to get a value back, otherwise the result is undefined. Pass data via the single `input` variable. Returns { result, durationMs } or { error, durationMs }.",
        inputSchema: {
          type: "object",
          properties: {
            code: {
              type: "string",
              description: "JavaScript code to execute. Runs as a function body \u2014 use `return expr;` to produce a result. Only `input`, standard built-ins (Math, JSON, Array, etc.) and ES5 are available."
            },
            input: {
              type: "object",
              description: "The sole input variable. Access it as `input` inside `code` (e.g. `return input.items.length`). Pass all data you need in this single object."
            },
            timeoutMs: {
              type: "integer",
              description: "\u6267\u884C\u8D85\u65F6\u6BEB\u79D2\u6570\uFF0C\u9ED8\u8BA4 200\uFF0C\u8303\u56F4 10-2000",
              default: 200
            }
          },
          required: ["code"]
        }
      },
      handler: async (args) => {
        const code = args["code"]?.trim();
        if (!code) {
          throw new Error("code is required.");
        }
        const timeoutMsRaw = args["timeoutMs"];
        const timeoutMs = Math.max(10, Math.min(timeoutMsRaw ?? 200, 2e3));
        const input = cloneInput(args["input"]);
        const sandbox = {
          input,
          Math,
          Number,
          String,
          Boolean,
          JSON,
          Date,
          Array,
          Object,
          parseInt,
          parseFloat,
          isFinite,
          isNaN,
          Infinity: Infinity,
          NaN: NaN
        };
        const context = import_node_vm.default.createContext(sandbox, {
          name: "mcp-js-sandbox",
          codeGeneration: { strings: false, wasm: false }
        });
        const wrappedCode = `"use strict";(() => {${code}
})()`;
        const script = new import_node_vm.default.Script(wrappedCode, {
          filename: "mcp-js-sandbox.js"
        });
        const start = Date.now();
        const result = script.runInContext(context, { timeout: timeoutMs });
        return {
          result: ensureSerializable(result),
          durationMs: Date.now() - start
        };
      }
    }
  ];
}

// src/obsidian/processTools.ts
var import_node_child_process = require("child_process");
var import_node_crypto = require("crypto");
var import_node_fs = require("fs");
var import_promises = require("fs/promises");
var import_node_path = __toESM(require("path"));
var MAX_TIMEOUT_MS = 3e5;
var MIN_POWERSHELL_TIMEOUT_MS = 5e3;
var TEMP_DIR_NAME = ".mcp-bridge-temp";
var ALLOWED_LATEX_ENGINES = ["xelatex", "pdflatex", "lualatex"];
function getVaultBasePath(app) {
  const adapter = app.vault.adapter;
  if (!adapter.basePath) {
    throw new Error("Vault base path is unavailable.");
  }
  return import_node_path.default.resolve(adapter.basePath);
}
function normalizeVaultRelativePath(input, label) {
  const value = (input ?? "").trim().replace(/\\/g, "/");
  if (!value)
    return "";
  if (import_node_path.default.isAbsolute(value)) {
    throw new Error(`${label} must be a vault-relative path.`);
  }
  const normalized = import_node_path.default.posix.normalize(value);
  if (normalized === "." || normalized === ".." || normalized.startsWith("../")) {
    throw new Error(`${label} must stay inside the vault.`);
  }
  return normalized;
}
function requireExactlyOneTextInput(args, leftKey, rightKey) {
  const leftValue = typeof args[leftKey] === "string" ? args[leftKey].trim() : "";
  const rightValue = typeof args[rightKey] === "string" ? args[rightKey].trim() : "";
  if (leftValue && rightValue || !leftValue && !rightValue) {
    throw new Error(`Provide exactly one of "${leftKey}" or "${rightKey}".`);
  }
  return leftValue ? leftKey : rightKey;
}
function normalizeTimeoutMs(value, defaultTimeoutMs) {
  const rawValue = typeof value === "number" ? value : defaultTimeoutMs;
  const integerValue = Math.floor(rawValue);
  if (!Number.isFinite(integerValue) || integerValue <= 0) {
    throw new Error("timeoutMs must be a positive number.");
  }
  return Math.min(integerValue, MAX_TIMEOUT_MS);
}
function normalizeStringArray(value, label) {
  if (value === void 0)
    return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error(`${label} must be an array of strings.`);
  }
  return value;
}
function resolveVaultPath(vaultBasePath, relativeInput, label) {
  const relativePath = normalizeVaultRelativePath(relativeInput, label);
  const absolutePath = import_node_path.default.resolve(vaultBasePath, relativePath);
  const relativeFromVault = import_node_path.default.relative(vaultBasePath, absolutePath);
  if (relativeFromVault.startsWith("..") || import_node_path.default.isAbsolute(relativeFromVault)) {
    throw new Error(`${label} must stay inside the vault.`);
  }
  return { absolutePath, relativePath: relativePath || "." };
}
function resolveExecutionPath(vaultBasePath, input, label, allowOutsideVault) {
  const value = (input ?? "").trim();
  if (!allowOutsideVault || !value || !import_node_path.default.isAbsolute(value)) {
    return resolveVaultPath(vaultBasePath, input, label);
  }
  return {
    absolutePath: import_node_path.default.resolve(value),
    relativePath: value.replace(/\\/g, "/")
  };
}
function truncateOutput(buffer, maxOutputBytes) {
  const limit = Math.max(1, Math.floor(maxOutputBytes));
  if (buffer.byteLength <= limit) {
    return { text: buffer.toString("utf8"), truncated: false };
  }
  return {
    text: `${buffer.subarray(0, limit).toString("utf8")}
...[truncated ${buffer.byteLength - limit} bytes]`,
    truncated: true
  };
}
async function runProcess(options) {
  const startMs = Date.now();
  const stdoutChunks = [];
  const stderrChunks = [];
  let timedOut = false;
  return await new Promise((resolve, reject) => {
    const child = (0, import_node_child_process.spawn)(options.command, options.args, {
      cwd: options.cwd,
      windowsHide: true,
      shell: false
    });
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, options.timeoutMs);
    child.stdout.on("data", (chunk) => stdoutChunks.push(chunk));
    child.stderr.on("data", (chunk) => stderrChunks.push(chunk));
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (exitCode) => {
      clearTimeout(timer);
      const stdout = truncateOutput(
        Buffer.concat(stdoutChunks),
        options.maxOutputBytes
      );
      const stderr = truncateOutput(
        Buffer.concat(stderrChunks),
        options.maxOutputBytes
      );
      resolve({
        success: exitCode === 0 && !timedOut,
        exitCode,
        stdout: stdout.text,
        stderr: stderr.text,
        durationMs: Date.now() - startMs,
        cwd: options.cwd,
        command: options.displayCommand ?? [options.command, ...options.args].join(" "),
        timedOut,
        stdoutTruncated: stdout.truncated,
        stderrTruncated: stderr.truncated,
        debug: options.debug
      });
    });
  });
}
async function writeTempFile(vaultBasePath, fileName, content) {
  const tempDir = import_node_path.default.resolve(vaultBasePath, TEMP_DIR_NAME);
  await (0, import_promises.mkdir)(tempDir, { recursive: true });
  const absolutePath = import_node_path.default.resolve(tempDir, fileName);
  await (0, import_promises.writeFile)(absolutePath, content, "utf8");
  return {
    absolutePath,
    relativePath: import_node_path.default.posix.join(TEMP_DIR_NAME, fileName)
  };
}
function uniqueTempFileName(fileName) {
  const extension = import_node_path.default.extname(fileName);
  const baseName = import_node_path.default.basename(fileName, extension);
  return `${baseName}-${(0, import_node_crypto.randomUUID)()}${extension}`;
}
async function cleanupProcessTempDir(app, maxAgeMs = 36e5) {
  const vaultBasePath = getVaultBasePath(app);
  const tempDir = import_node_path.default.resolve(vaultBasePath, TEMP_DIR_NAME);
  const relativeFromVault = import_node_path.default.relative(vaultBasePath, tempDir);
  if (relativeFromVault.startsWith("..") || import_node_path.default.isAbsolute(relativeFromVault) || import_node_path.default.basename(tempDir) !== TEMP_DIR_NAME) {
    throw new Error("Refusing to clean process temp directory outside the vault.");
  }
  const now = Date.now();
  try {
    const entries = await (0, import_promises.readdir)(tempDir, { withFileTypes: true });
    let removed = 0;
    for (const entry of entries) {
      const full = import_node_path.default.resolve(tempDir, entry.name);
      try {
        const info = await (0, import_promises.stat)(full);
        if (now - info.mtimeMs > maxAgeMs) {
          await (0, import_promises.rm)(full, { recursive: true, force: true });
          removed++;
        }
      } catch {
      }
    }
    if (removed > 0) {
      console.log(`[MCPBridge] Cleaned ${removed} old temp entries`);
    }
  } catch {
  }
}
function toVaultRelativePath(vaultBasePath, absolutePath) {
  const relativePath = import_node_path.default.relative(vaultBasePath, absolutePath).replace(/\\/g, "/");
  if (relativePath.startsWith("..") || import_node_path.default.isAbsolute(relativePath)) {
    return null;
  }
  return relativePath;
}
function normalizeLatexEngine(value, settings) {
  const engine = typeof value === "string" && value.trim() ? value.trim() : settings.defaultLatexEngine;
  if (!ALLOWED_LATEX_ENGINES.includes(
    engine
  )) {
    throw new Error(`Unsupported LaTeX engine: "${engine}".`);
  }
  return engine;
}
function wrapPowerShellUtf8Command(command) {
  return [
    "$OutputEncoding = [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)",
    "[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)",
    "chcp 65001 > $null",
    command
  ].join("; ");
}
function resolveShellRuntime(shellSetting) {
  const normalized = shellSetting.trim().toLowerCase();
  if (normalized && normalized !== "auto") {
    const isPowerShell = /powershell|pwsh/i.test(shellSetting);
    return {
      command: shellSetting,
      argsPrefix: isPowerShell ? ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command"] : ["-c"],
      isPowerShell
    };
  }
  if (process.platform === "win32") {
    const pwshPath = "C:\\Program Files\\PowerShell\\7\\pwsh.exe";
    const windowsPowerShellPath = `${process.env.SystemRoot ?? "C:\\WINDOWS"}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`;
    const command = (0, import_node_fs.existsSync)(pwshPath) ? pwshPath : (0, import_node_fs.existsSync)(windowsPowerShellPath) ? windowsPowerShellPath : "powershell";
    return {
      command,
      argsPrefix: ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command"],
      isPowerShell: true
    };
  }
  return {
    command: "sh",
    argsPrefix: ["-c"],
    isPowerShell: false
  };
}
async function runScriptTool(options) {
  if (!options.enabled) {
    throw new Error(options.disabledMessage);
  }
  const inputKey = requireExactlyOneTextInput(options.args, "code", "path");
  const vaultBasePath = getVaultBasePath(options.app);
  const cwd = resolveExecutionPath(
    vaultBasePath,
    options.args["cwd"],
    "cwd",
    options.allowOutsideVault
  );
  const timeoutMs = normalizeTimeoutMs(
    options.args["timeoutMs"],
    options.settings.defaultExecutionTimeoutMs
  );
  const scriptArgs = normalizeStringArray(options.args["args"], "args");
  const scriptPath = inputKey === "code" ? await writeTempFile(
    vaultBasePath,
    uniqueTempFileName(options.inlineFileName),
    options.args["code"]
  ) : resolveExecutionPath(
    vaultBasePath,
    options.args["path"],
    "path",
    options.allowOutsideVault
  );
  return await runProcess({
    command: options.command,
    args: [scriptPath.absolutePath, ...scriptArgs],
    cwd: cwd.absolutePath,
    timeoutMs,
    maxOutputBytes: options.settings.maxOutputBytes,
    displayCommand: `${options.command} ${scriptPath.relativePath}${scriptArgs.length ? ` ${scriptArgs.join(" ")}` : ""}`
  });
}
async function runShellTool(app, settings, args) {
  if (!settings.enableShellExecution) {
    throw new Error("Shell execution is disabled in settings.");
  }
  const command = typeof args["command"] === "string" ? args["command"].trim() : "";
  if (!command) {
    throw new Error("command is required.");
  }
  const vaultBasePath = getVaultBasePath(app);
  const cwd = resolveExecutionPath(
    vaultBasePath,
    args["cwd"],
    "cwd",
    settings.allowShellOutsideVault
  );
  const timeoutMs = normalizeTimeoutMs(
    args["timeoutMs"],
    settings.defaultExecutionTimeoutMs
  );
  const shellRuntime = resolveShellRuntime(settings.shellCommand);
  const isPowerShell = shellRuntime.isPowerShell;
  const effectiveTimeoutMs = isPowerShell ? Math.max(timeoutMs, MIN_POWERSHELL_TIMEOUT_MS) : timeoutMs;
  const shellCommand = isPowerShell ? wrapPowerShellUtf8Command(command) : command;
  return await runProcess({
    command: shellRuntime.command,
    args: [...shellRuntime.argsPrefix, isPowerShell ? shellCommand : command],
    cwd: cwd.absolutePath,
    timeoutMs: effectiveTimeoutMs,
    maxOutputBytes: settings.maxOutputBytes,
    displayCommand: command,
    debug: {
      shell: shellRuntime.command,
      shellSetting: settings.shellCommand,
      isPowerShell,
      utf8Wrapped: isPowerShell,
      requestedTimeoutMs: timeoutMs,
      effectiveTimeoutMs
    }
  });
}
async function runLatexTool(app, settings, args) {
  if (!settings.enableLatexCompilation) {
    throw new Error("LaTeX compilation is disabled in settings.");
  }
  const inputKey = requireExactlyOneTextInput(args, "content", "path");
  const vaultBasePath = getVaultBasePath(app);
  const cwd = resolveExecutionPath(
    vaultBasePath,
    args["cwd"],
    "cwd",
    settings.allowLatexOutsideVault
  );
  const engine = normalizeLatexEngine(args["engine"], settings);
  const timeoutMs = normalizeTimeoutMs(args["timeoutMs"], settings.defaultLatexTimeoutMs);
  const rawJobname = typeof args["jobname"] === "string" ? args["jobname"].trim() : "";
  const jobname = rawJobname ? rawJobname.replace(/[^\w.-]/g, "_") : `mcp-latex-output-${(0, import_node_crypto.randomUUID)()}`;
  const texPath = inputKey === "content" ? await writeTempFile(vaultBasePath, `${jobname}.tex`, args["content"]) : resolveExecutionPath(
    vaultBasePath,
    args["path"],
    "path",
    settings.allowLatexOutsideVault
  );
  const result = await runProcess({
    command: engine,
    args: [
      "-interaction=nonstopmode",
      "-halt-on-error",
      `-jobname=${jobname}`,
      texPath.absolutePath
    ],
    cwd: cwd.absolutePath,
    timeoutMs,
    maxOutputBytes: settings.maxOutputBytes,
    displayCommand: `${engine} -interaction=nonstopmode -halt-on-error -jobname=${jobname} ${texPath.relativePath}`
  });
  return {
    ...result,
    pdfPath: result.success ? toVaultRelativePath(vaultBasePath, import_node_path.default.resolve(cwd.absolutePath, `${jobname}.pdf`)) : null,
    logPath: toVaultRelativePath(
      vaultBasePath,
      import_node_path.default.resolve(cwd.absolutePath, `${jobname}.log`)
    )
  };
}
function buildScriptDescriptor(options) {
  const pathDescription = options.outsideVaultEnabled ? `${options.pathLabel}\uFF1B\u652F\u6301 vault \u5185\u76F8\u5BF9\u8DEF\u5F84\u6216 vault \u5916\u7EDD\u5BF9\u8DEF\u5F84` : `${options.pathLabel}\uFF1B\u4EC5\u652F\u6301 vault \u5185\u76F8\u5BF9\u8DEF\u5F84`;
  const cwdDescription = options.outsideVaultEnabled ? "\u5DE5\u4F5C\u76EE\u5F55\uFF1B\u9ED8\u8BA4 vault \u6839\u76EE\u5F55\uFF1B\u652F\u6301 vault \u5185\u76F8\u5BF9\u8DEF\u5F84\u6216 vault \u5916\u7EDD\u5BF9\u8DEF\u5F84" : "\u5DE5\u4F5C\u76EE\u5F55\uFF1B\u9ED8\u8BA4 vault \u6839\u76EE\u5F55\uFF1B\u4EC5\u652F\u6301 vault \u5185\u76F8\u5BF9\u8DEF\u5F84";
  return {
    name: options.name,
    description: `${options.runtimeLabel}\u3002\u5FC5\u987B\u63D0\u4F9B code \u6216 path \u53C2\u6570\u4E4B\u4E00\uFF08\u4E92\u65A5\uFF0C\u4E0D\u80FD\u540C\u65F6\u4F20\uFF09\u3002\u5185\u8054 code \u5199\u5165 vault \u4E34\u65F6\u6587\u4EF6\u540E\u6267\u884C\uFF1Bpath \u5219\u76F4\u63A5\u6267\u884C\u5DF2\u6709\u811A\u672C\u3002\u9AD8\u98CE\u9669\u672C\u673A\u6267\u884C\u5DE5\u5177\uFF0C\u9ED8\u8BA4\u7981\u7528\u3002\u5F53\u524D${options.enabled ? "\u5DF2\u542F\u7528" : "\u5DF2\u7981\u7528"}\uFF1Bvault \u5916\u8DEF\u5F84\u5F53\u524D${options.outsideVaultEnabled ? "\u5141\u8BB8" : "\u4E0D\u5141\u8BB8"}\u3002`,
    inputSchema: {
      type: "object",
      properties: {
        code: {
          type: "string",
          description: `${options.codeLabel}\u3002\u4E0E path \u4E92\u65A5\uFF0C\u53EA\u80FD\u63D0\u4F9B\u4E00\u4E2A\u3002\u5185\u8054\u4EE3\u7801\u5199\u5165\u4E34\u65F6\u6587\u4EF6\u540E\u6267\u884C\u3002`
        },
        path: { type: "string", description: pathDescription },
        args: {
          type: "array",
          description: "Optional command-line arguments passed to the script (string array).",
          items: { type: "string" }
        },
        cwd: { type: "string", description: cwdDescription },
        timeoutMs: { type: "integer", description: "Execution timeout in milliseconds. Default from settings, max 300000 (5 min)." }
      }
    }
  };
}
function buildShellDescriptor(settings) {
  const outsideVaultEnabled = settings.allowShellOutsideVault;
  return {
    name: "run_shell",
    description: `\u6267\u884C\u4E00\u6761\u672C\u673A Shell \u547D\u4EE4\uFF08\u4F1A\u542F\u52A8\u5B50\u8FDB\u7A0B\uFF0C\u975E\u4EA4\u4E92\u5F0F\uFF09\u3002Windows \u81EA\u52A8\u5305\u88C5\u4E3A UTF-8 PowerShell\uFF1BmacOS/Linux \u7528 sh -c\u3002\u9AD8\u98CE\u9669\u5DE5\u5177\uFF0C\u9ED8\u8BA4\u7981\u7528\u3002\u5F53\u524D${settings.enableShellExecution ? "\u5DF2\u542F\u7528" : "\u5DF2\u7981\u7528"}\uFF1Bvault \u5916\u8DEF\u5F84\u5F53\u524D${outsideVaultEnabled ? "\u5141\u8BB8" : "\u4E0D\u5141\u8BB8"}\u3002`,
    inputSchema: {
      type: "object",
      properties: {
        command: { type: "string", description: "Single shell command to execute. Required. On Windows this is automatically UTF-8 wrapped for PowerShell." },
        cwd: {
          type: "string",
          description: outsideVaultEnabled ? "\u5DE5\u4F5C\u76EE\u5F55\uFF1B\u9ED8\u8BA4 vault \u6839\u76EE\u5F55\uFF1B\u652F\u6301 vault \u5185\u76F8\u5BF9\u8DEF\u5F84\u6216 vault \u5916\u7EDD\u5BF9\u8DEF\u5F84" : "\u5DE5\u4F5C\u76EE\u5F55\uFF1B\u9ED8\u8BA4 vault \u6839\u76EE\u5F55\uFF1B\u4EC5\u652F\u6301 vault \u5185\u76F8\u5BF9\u8DEF\u5F84"
        },
        timeoutMs: { type: "integer", description: "Execution timeout in milliseconds. Default from settings, max 300000 (5 min)." }
      },
      required: ["command"]
    }
  };
}
function buildLatexDescriptor(settings) {
  const outsideVaultEnabled = settings.allowLatexOutsideVault;
  return {
    name: "compile_latex_pdf",
    description: `\u8C03\u7528\u672C\u673A LaTeX \u5F15\u64CE\u5C06 .tex \u7F16\u8BD1\u4E3A PDF\u3002\u5FC5\u987B\u63D0\u4F9B content \u6216 path \u53C2\u6570\u4E4B\u4E00\uFF08\u4E92\u65A5\uFF0C\u4E0D\u80FD\u540C\u65F6\u4F20\uFF09\u3002\u5185\u8054 content \u5199\u5165\u4E34\u65F6\u6587\u4EF6\u540E\u7F16\u8BD1\uFF1Bpath \u5219\u76F4\u63A5\u7F16\u8BD1\u5DF2\u6709 .tex \u6587\u4EF6\u3002\u9AD8\u98CE\u9669\u5916\u90E8\u8FDB\u7A0B\u5DE5\u5177\uFF0C\u9ED8\u8BA4\u7981\u7528\u3002\u5F53\u524D${settings.enableLatexCompilation ? "\u5DF2\u542F\u7528" : "\u5DF2\u7981\u7528"}\uFF1Bvault \u5916\u8DEF\u5F84\u5F53\u524D${outsideVaultEnabled ? "\u5141\u8BB8" : "\u4E0D\u5141\u8BB8"}\u3002`,
    inputSchema: {
      type: "object",
      properties: {
        content: {
          type: "string",
          description: "LaTeX document source. Mutually exclusive with path \u2014 provide exactly one. Inline content is written to a temp file before compilation."
        },
        path: {
          type: "string",
          description: outsideVaultEnabled ? ".tex \u6587\u4EF6\u8DEF\u5F84\uFF1B\u652F\u6301 vault \u5185\u76F8\u5BF9\u8DEF\u5F84\u6216 vault \u5916\u7EDD\u5BF9\u8DEF\u5F84" : ".tex \u6587\u4EF6\u8DEF\u5F84\uFF1B\u4EC5\u652F\u6301 vault \u5185\u76F8\u5BF9\u8DEF\u5F84"
        },
        cwd: {
          type: "string",
          description: outsideVaultEnabled ? "\u5DE5\u4F5C\u76EE\u5F55\uFF1B\u9ED8\u8BA4 vault \u6839\u76EE\u5F55\uFF1B\u652F\u6301 vault \u5185\u76F8\u5BF9\u8DEF\u5F84\u6216 vault \u5916\u7EDD\u5BF9\u8DEF\u5F84" : "\u5DE5\u4F5C\u76EE\u5F55\uFF1B\u9ED8\u8BA4 vault \u6839\u76EE\u5F55\uFF1B\u4EC5\u652F\u6301 vault \u5185\u76F8\u5BF9\u8DEF\u5F84"
        },
        engine: { type: "string", description: "LaTeX engine: xelatex (recommended for Unicode), pdflatex, or lualatex. Default from settings." },
        jobname: { type: "string", description: "Output PDF jobname without extension. Default: auto-generated UUID-based name." },
        timeoutMs: { type: "integer", description: "Compilation timeout in milliseconds. Default from settings, max 300000 (5 min)." }
      }
    }
  };
}
function createProcessTools(app, getSettings) {
  return [
    {
      descriptor: () => buildScriptDescriptor({
        name: "run_python",
        runtimeLabel: "\u6267\u884C Python \u4EE3\u7801\u6216\u811A\u672C\u6587\u4EF6",
        enabled: getSettings().enablePythonExecution,
        outsideVaultEnabled: getSettings().allowPythonOutsideVault,
        codeLabel: "\u8981\u6267\u884C\u7684 Python \u4EE3\u7801",
        pathLabel: "Python \u811A\u672C\u8DEF\u5F84"
      }),
      handler: async (args) => {
        const settings = getSettings();
        return await runScriptTool({
          app,
          settings,
          args,
          enabled: settings.enablePythonExecution,
          allowOutsideVault: settings.allowPythonOutsideVault,
          disabledMessage: "Python execution is disabled in settings.",
          command: settings.pythonCommand,
          inlineFileName: "inline.py"
        });
      }
    },
    {
      descriptor: () => buildScriptDescriptor({
        name: "run_javascript",
        runtimeLabel: "\u4F7F\u7528 Node.js \u6267\u884C JavaScript \u4EE3\u7801\u6216\u811A\u672C\u6587\u4EF6",
        enabled: getSettings().enableJavaScriptExecution,
        outsideVaultEnabled: getSettings().allowJavaScriptOutsideVault,
        codeLabel: "\u8981\u6267\u884C\u7684 JavaScript \u4EE3\u7801",
        pathLabel: "JavaScript \u811A\u672C\u8DEF\u5F84"
      }),
      handler: async (args) => {
        const settings = getSettings();
        return await runScriptTool({
          app,
          settings,
          args,
          enabled: settings.enableJavaScriptExecution,
          allowOutsideVault: settings.allowJavaScriptOutsideVault,
          disabledMessage: "JavaScript execution is disabled in settings.",
          command: settings.nodeCommand,
          inlineFileName: "inline.js"
        });
      }
    },
    {
      descriptor: () => buildShellDescriptor(getSettings()),
      handler: async (args) => await runShellTool(app, getSettings(), args)
    },
    {
      descriptor: () => buildLatexDescriptor(getSettings()),
      handler: async (args) => await runLatexTool(app, getSettings(), args)
    }
  ];
}

// src/obsidian/dateTools.ts
function getTimezone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}
function formatDatePart(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
function formatTimePart(date) {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const seconds = String(date.getSeconds()).padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}
function createDateTools() {
  return [
    {
      descriptor: {
        name: "current_datetime",
        description: "Get the current local date and time. Returns { iso (ISO 8601), date (YYYY-MM-DD), time (HH:mm:ss), timestampMs (Unix ms), timezone (IANA), localeString }.",
        inputSchema: { type: "object", properties: {} }
      },
      handler: async () => {
        const now = /* @__PURE__ */ new Date();
        return {
          iso: now.toISOString(),
          date: formatDatePart(now),
          time: formatTimePart(now),
          timestampMs: now.getTime(),
          timezone: getTimezone(),
          localeString: now.toLocaleString()
        };
      }
    }
  ];
}

// src/agentSafe/pathResolver.ts
function normalizeAgentPath(input) {
  const normalized = input.trim().replace(/\\/g, "/");
  const segments = [];
  for (const segment of normalized.split("/")) {
    if (!segment || segment === ".")
      continue;
    if (segment === "..") {
      segments.pop();
      continue;
    }
    segments.push(segment);
  }
  return segments.join("/");
}
function isMarkdownFile(value) {
  return Boolean(
    value && typeof value === "object" && "path" in value && "basename" in value && "extension" in value && value.extension === "md"
  );
}
function resolveNotePath(app, input) {
  const normalizedPath = normalizeAgentPath(input);
  const direct = app.vault.getAbstractFileByPath(normalizedPath);
  if (isMarkdownFile(direct)) {
    return { status: "found", file: direct, normalizedPath };
  }
  const withExtension = normalizedPath.endsWith(".md") ? normalizedPath : `${normalizedPath}.md`;
  const extensionMatch = app.vault.getAbstractFileByPath(withExtension);
  if (isMarkdownFile(extensionMatch)) {
    return {
      status: "found",
      file: extensionMatch,
      normalizedPath: withExtension
    };
  }
  const query = normalizedPath.toLowerCase();
  const rawCandidates = app.vault.getMarkdownFiles().map((file) => {
    if (file.basename.toLowerCase() === query) {
      return {
        path: file.path,
        basename: file.basename,
        reason: "basename"
      };
    }
    if (file.path.toLowerCase().includes(query)) {
      return {
        path: file.path,
        basename: file.basename,
        reason: "path-contains"
      };
    }
    return null;
  }).slice(0, 10);
  const candidates = rawCandidates.filter(
    (item) => item !== null
  );
  if (candidates.length === 1) {
    const file = app.vault.getAbstractFileByPath(candidates[0].path);
    if (isMarkdownFile(file)) {
      return { status: "found", file, normalizedPath: file.path };
    }
  }
  return candidates.length > 1 ? { status: "ambiguous", normalizedPath, candidates } : { status: "not_found", normalizedPath, candidates };
}

// src/agentSafe/response.ts
function ok(action, data, hints = []) {
  return {
    ok: true,
    action,
    data,
    error: null,
    hints
  };
}
function fail(action, code, message, details, hints = []) {
  return {
    ok: false,
    action,
    data: null,
    error: {
      code,
      message,
      ...details ? { details } : {}
    },
    hints
  };
}

// src/agentSafe/agentVaultTools.ts
function normalizeVaultPath(path2) {
  return path2.trim().replace(/\\/g, "/").replace(/\/+/g, "/");
}
async function ensureParentFolder(app, path2) {
  const parts = normalizeVaultPath(path2).split("/");
  parts.pop();
  let current = "";
  for (const part of parts) {
    current = current ? `${current}/${part}` : part;
    const existing = app.vault.getAbstractFileByPath(current);
    if (!existing) {
      await app.vault.createFolder(current);
    }
  }
}
function isMarkdownFile2(value) {
  return Boolean(
    value && typeof value === "object" && "path" in value && "basename" in value && "extension" in value && value.extension === "md"
  );
}
function getMetadata(app, file) {
  const cache = app.metadataCache.getFileCache(file);
  return {
    path: file.path,
    basename: file.basename,
    frontmatter: cache?.frontmatter ?? {},
    tags: cache?.tags?.map((tag) => tag.tag) ?? [],
    headings: cache?.headings?.map((heading) => ({
      level: heading.level,
      heading: heading.heading
    })) ?? [],
    mtime: file.stat?.mtime ?? null,
    ctime: file.stat?.ctime ?? null,
    size: file.stat?.size ?? null
  };
}
function getLinks(app, file) {
  return {
    resolvedLinks: app.metadataCache.resolvedLinks[file.path] ?? {},
    unresolvedLinks: app.metadataCache.unresolvedLinks[file.path] ?? {}
  };
}
async function buildReadItem(app, path2, mode, startLine, lineCount) {
  const resolved = resolveNotePath(app, path2);
  if (resolved.status === "found") {
    const item = {
      path: resolved.file.path,
      found: true
    };
    if (mode === "get") {
      const raw = await app.vault.cachedRead(resolved.file);
      const lines = raw.split("\n");
      const totalLines = lines.length;
      const start = Math.max(1, startLine ?? 1);
      const end = lineCount != null ? Math.min(start + lineCount - 1, totalLines) : totalLines;
      const truncated = start > 1 || end < totalLines;
      item.content = lines.slice(start - 1, end).join("\n");
      item.metadata = getMetadata(app, resolved.file);
      item.totalLines = totalLines;
      item.startLine = start;
      item.endLine = end;
      if (truncated)
        item.truncated = true;
    } else if (mode === "metadata") {
      item.metadata = getMetadata(app, resolved.file);
    } else if (mode === "links") {
      item.links = getLinks(app, resolved.file);
    }
    return { kind: "item", item };
  }
  return {
    kind: "failure",
    failure: {
      path: path2,
      error: {
        code: resolved.status === "ambiguous" ? "AMBIGUOUS_PATH" : "NOT_FOUND",
        message: resolved.status === "ambiguous" ? `Multiple notes match "${path2}".` : `Note not found: "${path2}".`,
        details: {
          normalizedPath: resolved.normalizedPath,
          candidates: resolved.candidates
        }
      }
    }
  };
}
async function handleRead(app, args) {
  const action = typeof args["action"] === "string" ? args["action"] : "";
  const hints = [];
  const startLine = typeof args["startLine"] === "number" && args["startLine"] > 0 ? Math.floor(args["startLine"]) : void 0;
  const lineCount = typeof args["lineCount"] === "number" && args["lineCount"] > 0 ? Math.floor(args["lineCount"]) : void 0;
  if (!["get", "batch_get", "metadata", "links"].includes(action)) {
    return fail(
      String(action || "unknown"),
      "INVALID_ACTION",
      "action must be one of get, batch_get, metadata, or links."
    );
  }
  if (action === "batch_get") {
    if (typeof args["path"] === "string" && args["path"].trim()) {
      hints.push('action=batch_get \u4EC5\u4F7F\u7528 "paths"\uFF0C\u5DF2\u5FFD\u7565 "path"\u3002');
    }
    const paths = Array.isArray(args["paths"]) ? args["paths"].filter(
      (value) => typeof value === "string" && value.trim().length > 0
    ) : [];
    if (paths.length === 0) {
      return fail("batch_get", "MISSING_ARGUMENT", "paths is required.", {
        missing: ["paths"]
      });
    }
    const items = [];
    const failures = [];
    for (const path3 of paths) {
      const result2 = await buildReadItem(app, path3, "get", startLine, lineCount);
      if (result2.kind === "item") {
        items.push(result2.item);
      } else {
        failures.push(result2.failure);
      }
    }
    return ok("batch_get", { items, failures }, hints);
  }
  const path2 = typeof args["path"] === "string" ? args["path"] : "";
  if (!path2.trim()) {
    return fail(action, "MISSING_ARGUMENT", "path is required.", {
      missing: ["path"]
    });
  }
  if (Array.isArray(args["paths"]) && args["paths"].length > 0) {
    hints.push(`action=${action} \u4EC5\u4F7F\u7528 "path"\uFF0C\u5DF2\u5FFD\u7565 "paths"\u3002`);
  }
  const result = await buildReadItem(app, path2, action, startLine, lineCount);
  if (result.kind === "item") {
    return ok(action, { items: [result.item] }, hints);
  }
  return {
    ok: false,
    action,
    data: null,
    error: result.failure.error,
    hints: result.failure.error.code === "AMBIGUOUS_PATH" ? ["Provide exact path."] : ["Check note path or use a candidate path."]
  };
}
function requireExactReadPath(app, path2) {
  const normalized = normalizeVaultPath(path2);
  const file = app.vault.getAbstractFileByPath(normalized);
  if (!isMarkdownFile2(file)) {
    return null;
  }
  return file;
}
function resolveHighRiskPath(app, action, path2) {
  const resolved = resolveNotePath(app, path2);
  if (resolved.status === "ambiguous") {
    return fail(
      action,
      "HIGH_RISK_REQUIRES_EXACT_MATCH",
      `High-risk action "${action}" requires an exact path match.`,
      {
        path: path2,
        candidates: resolved.candidates
      },
      ["Provide exact path."]
    );
  }
  return null;
}
async function handleWriteNote(app, args) {
  const action = typeof args["action"] === "string" ? args["action"] : "";
  if (!["create_or_replace", "append", "replace"].includes(action)) {
    return fail(
      String(action || "unknown"),
      "INVALID_ACTION",
      "action must be one of create_or_replace, append, or replace."
    );
  }
  const path2 = typeof args["path"] === "string" ? normalizeVaultPath(args["path"]) : "";
  if (!path2) {
    return fail(action, "MISSING_ARGUMENT", "path is required.", {
      missing: ["path"]
    });
  }
  const highRiskResult = action === "create_or_replace" || action === "replace" ? resolveHighRiskPath(app, action, path2) : null;
  if (highRiskResult)
    return highRiskResult;
  const resolved = resolveNotePath(app, path2);
  if (action === "append") {
    const content = typeof args["content"] === "string" ? args["content"] : "";
    if (!content) {
      return fail(action, "MISSING_ARGUMENT", "content is required.", {
        missing: ["content"]
      });
    }
    if (resolved.status === "found") {
      await app.vault.append(resolved.file, content);
      return ok(action, { path: resolved.file.path, changed: true, created: false });
    }
    await ensureParentFolder(app, path2);
    await app.vault.create(path2, content);
    return ok(action, { path: path2, changed: true, created: true });
  }
  if (action === "create_or_replace") {
    const content = typeof args["content"] === "string" ? args["content"] : "";
    if (!content) {
      return fail(action, "MISSING_ARGUMENT", "content is required.", {
        missing: ["content"]
      });
    }
    const exactFile = requireExactReadPath(app, path2);
    if (exactFile) {
      await app.vault.modify(exactFile, content);
      return ok(action, { path: exactFile.path, changed: true, created: false });
    }
    await ensureParentFolder(app, path2);
    await app.vault.create(path2, content);
    return ok(action, { path: path2, changed: true, created: true });
  }
  if (action === "replace") {
    const file = requireExactReadPath(app, path2);
    if (!file) {
      return fail(action, "NOT_FOUND", `Note not found: "${path2}".`);
    }
    const oldString = typeof args["oldString"] === "string" ? args["oldString"] : "";
    const newString = typeof args["newString"] === "string" ? args["newString"] : "";
    if (!oldString) {
      return fail(action, "MISSING_ARGUMENT", "oldString is required.", {
        missing: ["oldString"]
      });
    }
    const current = await app.vault.cachedRead(file);
    const occurrences = current.split(oldString).length - 1;
    if (occurrences === 0) {
      return fail(
        action,
        "NOT_FOUND",
        `String not found: "${oldString}".`,
        { path: path2 }
      );
    }
    const replaceAll = args["replaceAll"] ?? false;
    await app.vault.process(
      file,
      (content) => replaceAll ? content.split(oldString).join(newString) : content.replace(oldString, newString)
    );
    return ok(action, {
      path: file.path,
      changed: true,
      replaced: replaceAll ? occurrences : 1
    });
  }
  return fail(action, "INTERNAL_ERROR", "Unhandled note write action.");
}
async function handleWriteMetadata(app, args) {
  const action = typeof args["action"] === "string" ? args["action"] : "";
  if (action !== "update_frontmatter") {
    return fail(
      String(action || "unknown"),
      "INVALID_ACTION",
      'action must be "update_frontmatter".'
    );
  }
  const path2 = typeof args["path"] === "string" ? normalizeVaultPath(args["path"]) : "";
  if (!path2) {
    return fail(action, "MISSING_ARGUMENT", "path is required.", {
      missing: ["path"]
    });
  }
  const file = requireExactReadPath(app, path2);
  if (!file) {
    return fail(action, "NOT_FOUND", `Note not found: "${path2}".`);
  }
  const setValues = args["set"] ?? {};
  const removeKeys = args["remove"] ?? [];
  if (Object.keys(setValues).length === 0 && removeKeys.length === 0) {
    return fail(action, "MISSING_ARGUMENT", "set or remove is required.", {
      missing: ["set|remove"]
    });
  }
  await app.fileManager.processFrontMatter(file, (frontmatter) => {
    for (const [key, value] of Object.entries(setValues)) {
      frontmatter[key] = value;
    }
    for (const key of removeKeys) {
      delete frontmatter[key];
    }
  });
  return ok(action, {
    path: file.path,
    changed: true,
    frontmatter: app.metadataCache.getFileCache(file)?.frontmatter ?? {}
  });
}
async function handleFileOps(app, args) {
  const action = typeof args["action"] === "string" ? args["action"] : "";
  if (!["move", "delete"].includes(action)) {
    return fail(
      String(action || "unknown"),
      "INVALID_ACTION",
      "action must be one of move or delete."
    );
  }
  const path2 = typeof args["path"] === "string" ? normalizeVaultPath(args["path"]) : "";
  if (!path2) {
    return fail(action, "MISSING_ARGUMENT", "path is required.", {
      missing: ["path"]
    });
  }
  const highRiskResult = resolveHighRiskPath(app, action, path2);
  if (highRiskResult)
    return highRiskResult;
  if (action === "move") {
    const targetPath = typeof args["targetPath"] === "string" ? normalizeVaultPath(args["targetPath"]) : "";
    if (!targetPath) {
      return fail(action, "MISSING_ARGUMENT", "targetPath is required.", {
        missing: ["targetPath"]
      });
    }
    const file = requireExactReadPath(app, path2);
    if (!file) {
      return fail(action, "NOT_FOUND", `Note not found: "${path2}".`);
    }
    await ensureParentFolder(app, targetPath);
    await app.fileManager.renameFile(file, targetPath);
    return ok(action, {
      path: path2,
      targetPath,
      changed: true,
      moved: true
    });
  }
  if (action === "delete") {
    const file = requireExactReadPath(app, path2);
    if (!file) {
      return fail(action, "NOT_FOUND", `Note not found: "${path2}".`);
    }
    const permanent = args["permanent"] ?? false;
    if (permanent) {
      await app.vault.delete(file, true);
    } else {
      await app.fileManager.trashFile(file);
    }
    return ok(action, {
      path: file.path,
      changed: true,
      deleted: true,
      permanent
    });
  }
  return fail(action, "INTERNAL_ERROR", "Unhandled file operation.");
}
function collectTagCounts(app) {
  const counts = /* @__PURE__ */ new Map();
  for (const file of app.vault.getMarkdownFiles()) {
    const cache = app.metadataCache.getFileCache(file);
    for (const tag of cache?.tags ?? []) {
      counts.set(tag.tag, (counts.get(tag.tag) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries()).map(([tag, count]) => ({ tag, count })).sort((left, right) => right.count - left.count || left.tag.localeCompare(right.tag));
}
async function handleSearch(app, graph, args) {
  const action = typeof args["action"] === "string" ? args["action"] : "";
  if (!["text", "tags", "related", "bridge"].includes(action)) {
    return fail(
      String(action || "unknown"),
      "INVALID_ACTION",
      "action must be one of text, tags, related, or bridge."
    );
  }
  if (action === "text") {
    const query = typeof args["query"] === "string" ? args["query"] : "";
    if (!query.trim()) {
      return fail(action, "MISSING_ARGUMENT", "query is required.", {
        missing: ["query"]
      });
    }
    const results = await searchVaultNotes(app, {
      query,
      folder: args["folder"],
      limit: args["limit"],
      searchContent: args["searchContent"],
      searchFrontmatter: args["searchFrontmatter"],
      caseSensitive: args["caseSensitive"]
    });
    return ok(action, { results });
  }
  if (action === "tags") {
    const query = typeof args["query"] === "string" ? args["query"].toLowerCase() : "";
    const results = collectTagCounts(app).filter((item) => query ? item.tag.toLowerCase().includes(query) : true).map((item) => ({ tag: item.tag, count: item.count }));
    return ok(action, { results });
  }
  if (action === "related") {
    const query = typeof args["query"] === "string" ? args["query"] : "";
    const path2 = typeof args["path"] === "string" ? args["path"] : void 0;
    const limit = args["limit"] ?? 10;
    if (path2 && graph.isReady()) {
      const results = graph.rankRelatedNotes(query, path2, limit, 2).map((item) => ({
        path: item.path,
        score: item.score,
        reason: "graph-related",
        metadata: { reasons: item.reasons, matchedContexts: item.matchedContexts }
      }));
      return ok(action, { results });
    }
    if (query.trim()) {
      const results = await searchVaultNotes(app, { query, limit });
      return ok(action, { results }, [
        "\u56FE\u7D22\u5F15\u4E0D\u53EF\u7528\u6216\u672A\u63D0\u4F9B path\uFF0C\u5DF2\u964D\u7EA7\u4E3A\u6587\u672C\u76F8\u5173\u641C\u7D22\u3002"
      ]);
    }
    return fail(action, "MISSING_ARGUMENT", "path or query is required.", {
      missing: ["path|query"]
    });
  }
  if (action === "bridge") {
    const pathA = typeof args["pathA"] === "string" ? args["pathA"] : "";
    const pathB = typeof args["pathB"] === "string" ? args["pathB"] : "";
    if (!pathA || !pathB) {
      return fail(action, "MISSING_ARGUMENT", "pathA and pathB are required.", {
        missing: ["pathA", "pathB"]
      });
    }
    const limit = args["limit"] ?? 5;
    const bridges = graph.findBridgeNotes(pathA, pathB, limit).map((item) => ({
      path: item.path,
      metadata: {
        basename: item.basename,
        tags: item.tags ?? []
      }
    }));
    return ok(action, { results: bridges });
  }
  return fail(action, "INTERNAL_ERROR", "Unhandled search action.");
}
function createAgentSafeTools(app, _getSettings, _graph) {
  return [
    {
      descriptor: {
        name: "ob_read",
        description: 'Read one or more notes from the vault. Paths may omit the .md extension.\nget (needs "path"): single note content+metadata.\nbatch_get (needs "paths" string array): multiple notes; missing ones appear in failures[] alongside successful items[].\nmetadata (needs "path"): frontmatter/tags/headings only, no body.\nlinks (needs "path"): resolvedLinks + unresolvedLinks index.\nOptional pagination (get/batch_get): startLine (1-based, default 1) + lineCount. Truncated items include totalLines/startLine/endLine/truncated:true.\nReturns { ok:true, action, data:{ items:[...] } } on success, { ok:false, action, data:null, error:{ code, message, details? } } on failure. Error codes: NOT_FOUND, AMBIGUOUS_PATH (with candidates list).',
        inputSchema: {
          type: "object",
          properties: {
            action: {
              type: "string",
              enum: ["get", "batch_get", "metadata", "links"],
              description: "get (needs path) | batch_get (needs paths[]) | metadata (frontmatter only, needs path) | links (link index, needs path)"
            },
            path: {
              type: "string",
              description: "Vault-relative note path for get/metadata/links. .md extension optional. Case-insensitive."
            },
            paths: {
              type: "array",
              description: "Array of vault-relative paths for batch_get. Failed items go to failures[]; successful ones to items[].",
              items: { type: "string" }
            },
            startLine: {
              type: "integer",
              description: "1-based start line for get/batch_get. Default 1. Returns empty string if beyond totalLines. Ignored for metadata/links."
            },
            lineCount: {
              type: "integer",
              description: "Max lines to return for get/batch_get. Default all. Use with startLine for pagination. Ignored for metadata/links."
            }
          },
          required: ["action"]
        }
      },
      handler: async (args) => handleRead(app, args)
    },
    {
      descriptor: {
        name: "ob_write_note",
        description: 'Write or modify note content. Paths may omit .md extension.\ncreate_or_replace (needs "path" + "content"): create new note or overwrite existing. Requires exact path match.\nappend (needs "path" + "content"): append to end. Creates the note (and parent folders) if missing.\nreplace (needs "path" + "oldString" + "newString"): exact text replacement. Set replaceAll:true to replace every occurrence. Returns error NOT_FOUND if oldString is not in the file.\nReturns { ok:true, action, data:{ path, changed, created?, replaced? } } on success, { ok:false, action, data:null, error:{ code, message } } on failure.',
        inputSchema: {
          type: "object",
          properties: {
            action: {
              type: "string",
              enum: ["create_or_replace", "append", "replace"],
              description: "create_or_replace (needs content) | append (needs content, creates note if missing) | replace (needs oldString+newString, exact match required)"
            },
            path: {
              type: "string",
              description: "Target note path. .md extension optional. create_or_replace and replace require exact path (no ambiguity). append resolves leniently."
            },
            content: {
              type: "string",
              description: "Full note content for create_or_replace or text to append for append. Required for those actions."
            },
            oldString: {
              type: "string",
              description: "Exact text to find and replace. Required for replace action. Must match exactly (whitespace-sensitive)."
            },
            newString: {
              type: "string",
              description: 'Replacement text for replace action. Use "" to delete the matched oldString.'
            },
            replaceAll: {
              type: "boolean",
              description: "For replace: true = replace all occurrences, false (default) = replace only the first match."
            }
          },
          required: ["action", "path"]
        }
      },
      handler: async (args) => handleWriteNote(app, args)
    },
    {
      descriptor: {
        name: "ob_write_metadata",
        description: "Update frontmatter/YAML of a note. Requires exact path match.\nset: object of key:value pairs to write or overwrite in frontmatter.\nremove: array of key names to delete from frontmatter.\nYou must provide at least one of set or remove (both can be used together).\nReturns { ok:true, action, data:{ path, changed, frontmatter } } on success, { ok:false, action, data:null, error:{ code, message } } on failure (NOT_FOUND if path missing).",
        inputSchema: {
          type: "object",
          properties: {
            action: {
              type: "string",
              enum: ["update_frontmatter"],
              description: 'Must be "update_frontmatter". Only action available.'
            },
            path: {
              type: "string",
              description: "Exact vault-relative note path. Must match an existing note precisely. .md extension optional."
            },
            set: {
              type: "object",
              description: "Key:value pairs to set in frontmatter. Values can be string, number, boolean, array, or nested object."
            },
            remove: {
              type: "array",
              description: "Array of frontmatter key names to delete. Non-existent keys are silently ignored.",
              items: { type: "string" }
            }
          },
          required: ["action", "path"]
        }
      },
      handler: async (args) => handleWriteMetadata(app, args)
    },
    {
      descriptor: {
        name: "ob_file_ops",
        description: 'Move/rename or delete a note. Both actions require exact path match.\nmove (needs "path" + "targetPath"): rename or relocate note. Auto-creates parent folders. Auto-updates links.\ndelete (needs "path"): trash note by default. Set permanent:true for permanent deletion (no trash).\nReturns { ok:true, action, data:{ path, changed, moved?, targetPath?, deleted?, permanent? } } on success, { ok:false, action, data:null, error:{ code, message } } on failure (NOT_FOUND, HIGH_RISK_REQUIRES_EXACT_MATCH).',
        inputSchema: {
          type: "object",
          properties: {
            action: {
              type: "string",
              enum: ["move", "delete"],
              description: "move (needs targetPath) | delete (needs path, optional permanent flag)"
            },
            path: {
              type: "string",
              description: "Exact source note path. Must match an existing note precisely."
            },
            targetPath: {
              type: "string",
              description: "Required for move. New path for the note. Auto-creates parent folders."
            },
            permanent: {
              type: "boolean",
              description: "For delete: true = permanent delete (no trash), false (default) = move to system trash."
            }
          },
          required: ["action", "path"]
        }
      },
      handler: async (args) => handleFileOps(app, args)
    },
    {
      descriptor: {
        name: "ob_search",
        description: 'Search vault notes. Each action uses different parameters:\ntext (needs "query"): full-text BM25 search. Optional: folder, limit, searchContent, searchFrontmatter, caseSensitive.\ntags (optional "query"): list tag frequency counts. query filters tags by substring match.\nrelated (needs "path" OR "query"): rank related notes via graph co-citation/tags/headings. Falls back to text search if graph unavailable.\nbridge (needs "pathA" + "pathB"): find notes connecting two nodes in the link graph.\nReturns { ok:true, action, data:{ results:[...] } } on success, { ok:false, action, data:null, error:{ code, message } } on failure.',
        inputSchema: {
          type: "object",
          properties: {
            action: {
              type: "string",
              enum: ["text", "tags", "related", "bridge"],
              description: "text (needs query) | tags (optional query filter) | related (needs path or query) | bridge (needs pathA + pathB)"
            },
            query: {
              type: "string",
              description: "Required for text action. For tags: optional substring filter on tag names. For related: topic/keywords to search."
            },
            path: {
              type: "string",
              description: "For related: starting note path (graph distance anchor). Provide path, query, or both."
            },
            pathA: {
              type: "string",
              description: "Required for bridge. First note path."
            },
            pathB: {
              type: "string",
              description: "Required for bridge. Second note path."
            },
            folder: {
              type: "string",
              description: "For text: limit search to this folder prefix. Only used by text action."
            },
            limit: {
              type: "integer",
              description: "Max results. text default 20, related default 10, bridge default 5."
            },
            searchContent: {
              type: "boolean",
              description: "For text: search note body. Default true. Only used by text action."
            },
            searchFrontmatter: {
              type: "boolean",
              description: "For text: search raw YAML frontmatter. Default false. Only used by text action."
            },
            caseSensitive: {
              type: "boolean",
              description: "For text: case sensitive search. Default false. Only used by text action."
            }
          },
          required: ["action"]
        }
      },
      handler: async (args) => handleSearch(app, _graph, args)
    }
  ];
}

// src/adapters/base.ts
var BasePluginAdapter = class {
  app;
  constructor(app) {
    this.app = app;
  }
  detect(app) {
    const plugins = app.plugins;
    return plugins.enabledPlugins.has(this.pluginId);
  }
  /** 获取第三方插件实例（类型不安全，运行时访问） */
  getPluginInstance() {
    return this.app.plugins.plugins[this.pluginId];
  }
};

// src/adapters/dataviewAdapter.ts
var DataviewAdapter = class extends BasePluginAdapter {
  pluginId = "dataview";
  constructor(app) {
    super(app);
  }
  getCapabilities() {
    return [
      {
        name: "dataview_query",
        description: 'Execute a Dataview DQL query against the vault. Supports LIST, TABLE, TASK, CALENDAR with FROM, WHERE, SORT, LIMIT, GROUP BY. Examples: "LIST FROM #tag", "TABLE file.ctime, file.mtime FROM \\"folder\\" SORT file.ctime DESC", "TASK FROM \\"projects\\"". Returns structured JSON (table rows/columns or list items). Use dataview_query_markdown for rendered Markdown output instead.',
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Dataview DQL \u67E5\u8BE2\u8BED\u53E5\u3002\u652F\u6301 LIST/TABLE/TASK/CALENDAR \u914D\u5408 FROM\u3001WHERE\u3001SORT\u3001LIMIT\u3001GROUP BY \u7B49\u5B50\u53E5\u3002"
            },
            originFile: {
              type: "string",
              description: "\u53EF\u9009\u3002\u89E3\u6790\u76F8\u5BF9\u8DEF\u5F84\u7684\u8D77\u59CB\u6587\u4EF6\u8DEF\u5F84\uFF0C\u5F71\u54CD FROM \u4E2D\u76F8\u5BF9\u8DEF\u5F84\u7684\u8BA1\u7B97\u3002"
            }
          },
          required: ["query"]
        }
      },
      {
        name: "dataview_query_markdown",
        description: "Execute a Dataview DQL query and get rendered Markdown output. Same DQL syntax as dataview_query. Use this when you need the query result as formatted Markdown (e.g. for display or embedding in a note).",
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Dataview DQL \u67E5\u8BE2\u8BED\u53E5\uFF0C\u4E0E dataview_query \u76F8\u540C\u7684\u8BED\u6CD5\u3002"
            },
            originFile: {
              type: "string",
              description: "\u53EF\u9009\u3002\u89E3\u6790\u76F8\u5BF9\u8DEF\u5F84\u7684\u8D77\u59CB\u6587\u4EF6\u8DEF\u5F84\u3002"
            }
          },
          required: ["query"]
        }
      },
      {
        name: "dataview_get_page",
        description: "Get a single note's full Dataview Page object with all metadata and inline fields. The returned object has a .file property (path, name, ext, tags, etc.) plus all frontmatter and inline Dataview fields. Use dataview_list_page_paths if you only need matching paths without full field data.",
        inputSchema: {
          type: "object",
          properties: {
            path: {
              type: "string",
              description: 'Vault \u5185\u7684\u7B14\u8BB0\u8DEF\u5F84\uFF0C\u4F8B\u5982 "folder/note.md"\u3002'
            },
            originFile: {
              type: "string",
              description: "\u53EF\u9009\u3002\u89E3\u6790\u76F8\u5BF9\u8DEF\u5F84\u7684\u8D77\u59CB\u6587\u4EF6\u8DEF\u5F84\u3002"
            }
          },
          required: ["path"]
        }
      },
      {
        name: "dataview_list_pages",
        description: `Query pages by Dataview source expression, returning full Page objects with all fields and metadata. Source can be "#tag", "\\"folder/\\"", or empty for all pages. Prefer dataview_list_page_paths when you only need paths \u2014 it's lighter and faster.`,
        inputSchema: {
          type: "object",
          properties: {
            source: {
              type: "string",
              description: 'Dataview \u9875\u9762\u6E90\u8868\u8FBE\u5F0F\uFF0C\u4F8B\u5982 "#tag"\u3001"\\"folder\\""\u3001\u7559\u7A7A\u5219\u8FD4\u56DE\u6240\u6709\u9875\u9762\u3002'
            },
            originFile: {
              type: "string",
              description: "\u53EF\u9009\u3002\u89E3\u6790\u76F8\u5BF9\u8DEF\u5F84\u7684\u8D77\u59CB\u6587\u4EF6\u8DEF\u5F84\u3002"
            }
          }
        }
      },
      {
        name: "dataview_list_page_paths",
        description: "Query pages by Dataview source expression, returning only path strings (no field data). Much lighter/faster than dataview_list_pages. Use for file iteration or counting. Empty source returns all vault page paths.",
        inputSchema: {
          type: "object",
          properties: {
            source: {
              type: "string",
              description: "Dataview \u9875\u9762\u6E90\u8868\u8FBE\u5F0F\u3002\u7559\u7A7A\u8FD4\u56DE\u5168\u90E8\u9875\u9762\u8DEF\u5F84\u3002"
            },
            originFile: {
              type: "string",
              description: "\u53EF\u9009\u3002\u89E3\u6790\u76F8\u5BF9\u8DEF\u5F84\u7684\u8D77\u59CB\u6587\u4EF6\u8DEF\u5F84\u3002"
            }
          }
        }
      },
      {
        name: "dataview_evaluate",
        description: `Evaluate a JavaScript expression in Dataview context with access to dv.* API (dv.current(), dv.page(), dv.pages(), etc.). Use for field computation, conditional logic, or data processing with Dataview built-ins. Example: "dv.pages('#task').where(p => !p.completed).length"`,
        inputSchema: {
          type: "object",
          properties: {
            expression: {
              type: "string",
              description: "Dataview JavaScript \u8868\u8FBE\u5F0F\uFF0C\u53EF\u8C03\u7528 dv.* API\u3002"
            },
            context: {
              type: "object",
              description: "\u53EF\u9009\u3002\u4F20\u5165\u8868\u8FBE\u5F0F\u7684\u989D\u5916\u4E0A\u4E0B\u6587\u53D8\u91CF\uFF0C\u952E\u503C\u5BF9\u5F62\u5F0F\u3002"
            },
            originFile: {
              type: "string",
              description: "\u53EF\u9009\u3002\u89E3\u6790\u76F8\u5BF9\u8DEF\u5F84\u7684\u8D77\u59CB\u6587\u4EF6\u8DEF\u5F84\u3002"
            }
          },
          required: ["expression"]
        }
      }
    ];
  }
  getSafeCapabilities() {
    return [
      {
        name: "dataview_query",
        description: '(Safe) Execute a Dataview DQL query. format: "structured" returns JSON data (for programmatic use), "markdown" returns rendered Markdown text (for display). Examples: "LIST FROM #tag", "TABLE file.ctime FROM \\"folder\\"", "TASK FROM \\"projects\\"".',
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Dataview DQL \u67E5\u8BE2\u8BED\u53E5\u3002\u652F\u6301 LIST/TABLE/TASK/CALENDAR \u914D\u5408 FROM/WHERE/SORT/LIMIT/GROUP BY\u3002"
            },
            format: {
              type: "string",
              enum: ["structured", "markdown"],
              description: 'Output format: "structured" = JSON (default, for programmatic use), "markdown" = rendered Markdown text (for display).'
            },
            originFile: {
              type: "string",
              description: "\u53EF\u9009\u3002\u89E3\u6790\u76F8\u5BF9\u8DEF\u5F84\u7684\u8D77\u59CB\u6587\u4EF6\u8DEF\u5F84\uFF0C\u5F71\u54CD FROM \u4E2D\u76F8\u5BF9\u8DEF\u5F84\u7684\u8BA1\u7B97\u3002"
            }
          },
          required: ["query"]
        }
      },
      {
        name: "dataview_pages",
        description: '(Safe) Access Dataview page index. Three actions: get (needs "path") \u2014 full Page object for one note; list (optional "source") \u2014 array of full Page objects matching a source expression; paths (optional "source") \u2014 array of path strings only, lighter/faster than list.',
        inputSchema: {
          type: "object",
          properties: {
            action: {
              type: "string",
              enum: ["get", "list", "paths"],
              description: "get (needs path) | list (optional source) \u2014 full Page objects | paths (optional source) \u2014 path strings only, lighter/faster."
            },
            path: {
              type: "string",
              description: '\u5F53 action=get \u65F6\u5FC5\u9700\u3002Vault \u5185\u7684\u7B14\u8BB0\u8DEF\u5F84\uFF0C\u5982 "folder/note.md"\u3002'
            },
            source: {
              type: "string",
              description: '\u5F53 action=list \u6216 paths \u65F6\u53EF\u9009\u3002Dataview source \u8868\u8FBE\u5F0F\u5982 "#tag"\u3001"\\"folder\\""\uFF0C\u7559\u7A7A\u8FD4\u56DE\u5168\u90E8\u3002'
            },
            originFile: {
              type: "string",
              description: "\u53EF\u9009\u3002\u89E3\u6790\u76F8\u5BF9\u8DEF\u5F84\u7684\u8D77\u59CB\u6587\u4EF6\u8DEF\u5F84\u3002"
            }
          },
          required: ["action"]
        }
      },
      {
        name: "dataview_evaluate",
        description: `(Safe) Evaluate a JavaScript expression with access to dv.* API (dv.current(), dv.page(), dv.pages(), etc.). Use for computation, aggregation, or data transforms. Example: "dv.pages('#task').where(p => !p.completed).length"`,
        inputSchema: {
          type: "object",
          properties: {
            expression: {
              type: "string",
              description: "Dataview JavaScript \u8868\u8FBE\u5F0F\uFF0C\u53EF\u5728\u8868\u8FBE\u5F0F\u4E2D\u4F7F\u7528 dv.* \u5168\u5C40 API\u3002"
            },
            context: {
              type: "object",
              description: "\u53EF\u9009\u3002\u4F20\u5165\u8868\u8FBE\u5F0F\u7684\u989D\u5916\u4E0A\u4E0B\u6587\u53D8\u91CF\uFF0C\u952E\u503C\u5BF9\u5F62\u5F0F\u3002"
            },
            originFile: {
              type: "string",
              description: "\u53EF\u9009\u3002\u89E3\u6790\u76F8\u5BF9\u8DEF\u5F84\u7684\u8D77\u59CB\u6587\u4EF6\u8DEF\u5F84\u3002"
            }
          },
          required: ["expression"]
        }
      }
    ];
  }
  async call(toolName, args) {
    const plugin = this.getPluginInstance();
    const originFile = args["originFile"];
    if (!plugin?.api) {
      throw new Error("Dataview API not available");
    }
    if (toolName === "dataview_query") {
      if (args["format"] === "markdown") {
        const result2 = await plugin.api.queryMarkdown(
          args["query"],
          originFile
        );
        if (!result2.successful) {
          throw new Error(`Dataview markdown query error: ${result2.error}`);
        }
        return { markdown: result2.value };
      }
      const result = await plugin.api.query(args["query"], originFile);
      if (!result.successful) {
        throw new Error(`Dataview query error: ${result.error}`);
      }
      return result.value;
    }
    if (toolName === "dataview_pages") {
      const action = args["action"];
      if (action === "get") {
        const page = plugin.api.page(args["path"], originFile);
        if (!page) {
          throw new Error(`Dataview page not found: "${args["path"]}"`);
        }
        return page;
      }
      if (action === "list") {
        return plugin.api.pages(
          args["source"],
          originFile
        );
      }
      if (action === "paths") {
        return this.extractPagePaths(
          plugin.api.pages(args["source"], originFile)
        );
      }
      throw new Error(`Unknown Dataview pages action: "${String(action)}"`);
    }
    if (toolName === "dataview_query_markdown") {
      const result = await plugin.api.queryMarkdown(
        args["query"],
        originFile
      );
      if (!result.successful) {
        throw new Error(`Dataview markdown query error: ${result.error}`);
      }
      return { markdown: result.value };
    }
    if (toolName === "dataview_get_page") {
      const page = plugin.api.page(args["path"], originFile);
      if (!page) {
        throw new Error(`Dataview page not found: "${args["path"]}"`);
      }
      return page;
    }
    if (toolName === "dataview_list_pages") {
      return plugin.api.pages(
        args["source"],
        originFile
      );
    }
    if (toolName === "dataview_list_page_paths") {
      return this.extractPagePaths(
        plugin.api.pages(args["source"], originFile)
      );
    }
    if (toolName === "dataview_evaluate") {
      const result = plugin.api.evaluate(
        args["expression"],
        args["context"] ?? {},
        originFile
      );
      if (!result.successful) {
        throw new Error(`Dataview evaluate error: ${result.error}`);
      }
      return result.value;
    }
    throw new Error(`Unknown Dataview tool: "${toolName}"`);
  }
  extractPagePaths(pages) {
    let rawValues = [];
    if (Array.isArray(pages)) {
      rawValues = pages;
    } else if (typeof pages === "object" && pages !== null) {
      const values = pages.values;
      if (Array.isArray(values)) {
        rawValues = values;
      } else if (typeof values === "function") {
        const valueResult = values.call(pages);
        rawValues = Array.isArray(valueResult) ? valueResult : [];
      } else if (Symbol.iterator in pages) {
        rawValues = Array.from(pages);
      }
    }
    return rawValues.map((page) => page?.file?.path).filter((path2) => Boolean(path2));
  }
};

// src/adapters/templaterAdapter.ts
var import_obsidian5 = require("obsidian");
var TemplaterAdapter = class extends BasePluginAdapter {
  pluginId = "templater-obsidian";
  constructor(app) {
    super(app);
  }
  getCapabilities() {
    return [
      {
        name: "templater_create_from_template",
        description: "Create a new note from a Templater template. templatePath must point to an existing template file; targetPath is the new note's path (parent folder must exist). The template's Templater syntax (<% %>) is evaluated during creation. Returns { success:true, templatePath, targetPath, path }.",
        inputSchema: {
          type: "object",
          properties: {
            templatePath: {
              type: "string",
              description: "\u6A21\u677F\u6587\u4EF6\u8DEF\u5F84\uFF0C\u4F8B\u5982 Templates/Daily.md"
            },
            targetPath: {
              type: "string",
              description: "\u76EE\u6807\u7B14\u8BB0\u8DEF\u5F84\uFF0C\u4F8B\u5982 Daily/2026-05-02.md"
            }
          },
          required: ["templatePath", "targetPath"]
        }
      }
    ];
  }
  async call(toolName, args) {
    if (toolName !== "templater_create_from_template") {
      throw new Error(`Unknown Templater tool: "${toolName}"`);
    }
    const plugin = this.getPluginInstance();
    const createFromTemplate = plugin?.templater?.create_new_note_from_template;
    if (!createFromTemplate) {
      throw new Error("Templater API not available");
    }
    const templatePath = (0, import_obsidian5.normalizePath)(String(args["templatePath"] ?? ""));
    const targetPath = (0, import_obsidian5.normalizePath)(String(args["targetPath"] ?? ""));
    if (!templatePath)
      throw new Error("templatePath is required");
    if (!targetPath)
      throw new Error("targetPath is required");
    const template = this.app.vault.getAbstractFileByPath(templatePath);
    if (!(template instanceof import_obsidian5.TFile)) {
      throw new Error(`Template not found: "${templatePath}"`);
    }
    const { folderPath, filename } = splitTargetPath(targetPath);
    const folder = folderPath ? this.app.vault.getAbstractFileByPath(folderPath) : this.app.vault.getRoot();
    if (!(folder instanceof import_obsidian5.TFolder)) {
      throw new Error(`Target folder not found: "${folderPath}"`);
    }
    const created = await createFromTemplate.call(
      plugin.templater,
      template,
      folder,
      filename
    );
    return {
      success: true,
      templatePath,
      targetPath,
      path: created?.path ?? targetPath
    };
  }
};
function splitTargetPath(targetPath) {
  const parts = targetPath.split("/");
  const basename = parts.pop() ?? "";
  const filename = basename.endsWith(".md") ? basename.slice(0, -3) : basename;
  return {
    folderPath: parts.join("/"),
    filename
  };
}

// src/adapters/adapterRegistry.ts
function createBuiltinAdapters(app) {
  return [new DataviewAdapter(app), new TemplaterAdapter(app)];
}
function registerAdapters(app, registry) {
  const adapters = createBuiltinAdapters(app);
  for (const adapter of adapters) {
    if (!adapter.detect(app))
      continue;
    const capabilities = adapter.getCapabilities();
    const safeCapabilities = adapter.getSafeCapabilities?.() ?? [];
    const safeNames = new Set(safeCapabilities.map((descriptor) => descriptor.name));
    const rawOnlyCapabilities = capabilities.filter(
      (descriptor) => !safeNames.has(descriptor.name)
    );
    const source = `adapter/${adapter.pluginId}`;
    registry.registerMany(
      rawOnlyCapabilities.map((descriptor) => ({
        descriptor,
        handler: (args) => adapter.call(descriptor.name, args)
      })),
      source
    );
    registry.registerMany(
      safeCapabilities.map((descriptor) => ({
        descriptor,
        handler: (args) => adapter.call(descriptor.name, args)
      })),
      source
    );
    console.log(
      `[MCPBridge] Adapter loaded: "${adapter.pluginId}" (${capabilities.length} raw, ${safeCapabilities.length} safe tools)`
    );
  }
}

// src/inject/injectionBridge.ts
var InjectionBridge = class {
  version;
  registry;
  constructor(version, registry) {
    this.version = version;
    this.registry = registry;
  }
  registerTool(descriptor, handler, sourceId = "inject/unknown") {
    const source = sourceId.startsWith("inject/") ? sourceId : `inject/${sourceId}`;
    this.registry.register(descriptor, handler, source);
    console.log(`[MCPBridge] External tool registered: "${descriptor.name}" from "${source}"`);
  }
  registerTools(tools, sourceId = "inject/unknown") {
    const source = sourceId.startsWith("inject/") ? sourceId : `inject/${sourceId}`;
    for (const tool of tools) {
      this.registry.register(tool.descriptor, tool.handler, source);
    }
    console.log(
      `[MCPBridge] ${tools.length} tools registered from "${source}"`
    );
  }
  unregisterTool(name) {
    this.registry.unregister(name);
  }
  unregisterBySource(sourceId) {
    const source = sourceId.startsWith("inject/") ? sourceId : `inject/${sourceId}`;
    this.registry.unregisterBySource(source);
    console.log(`[MCPBridge] Unregistered all tools from "${source}"`);
  }
  listTools() {
    return this.registry.listBySource();
  }
};

// src/remoteRag/ragflowClient.ts
var import_node_http = __toESM(require("http"));
var import_node_https = __toESM(require("https"));
function asChunkList(payload) {
  if (!payload || typeof payload !== "object") {
    return [];
  }
  const root = payload;
  if (Array.isArray(root.data?.chunks)) {
    return root.data.chunks;
  }
  if (Array.isArray(root.chunks)) {
    return root.chunks;
  }
  return [];
}
function firstPageFromPositions(positions) {
  if (!Array.isArray(positions) || positions.length === 0) {
    return void 0;
  }
  const first = positions[0];
  if (Array.isArray(first) && typeof first[0] === "number") {
    return first[0];
  }
  if (typeof first === "number") {
    return first;
  }
  return void 0;
}
function estimateTopK(query, pageSize, configuredTopK) {
  if (configuredTopK !== void 0) {
    return Math.max(Math.trunc(configuredTopK), pageSize);
  }
  const compactQuery = query.replace(/\s+/g, "").trim();
  if (!compactQuery) {
    return void 0;
  }
  if (compactQuery.length <= 4) {
    return Math.max(pageSize * 4, 20);
  }
  if (compactQuery.length <= 12) {
    return Math.max(pageSize * 3, 15);
  }
  return Math.max(pageSize * 2, 10);
}
function isMostlyCjk(text) {
  const compact = text.replace(/\s+/g, "");
  if (!compact) {
    return false;
  }
  const matches = compact.match(/[\u3400-\u9fff\uf900-\ufaff]/g) ?? [];
  return matches.length / compact.length >= 0.6;
}
function buildSearchQuestion(query) {
  const trimmed = query.trim();
  if (!trimmed) {
    return trimmed;
  }
  const compact = trimmed.replace(/\s+/g, "");
  const variants = /* @__PURE__ */ new Set([trimmed]);
  if (compact && compact !== trimmed && compact.length <= 12 && isMostlyCjk(trimmed)) {
    variants.add(compact);
  }
  const normalizedAscii = trimmed.toLowerCase().replace(/[\s_-]+/g, "").replace(/[^a-z0-9]/g, "");
  const rawAscii = trimmed.replace(/[^A-Za-z0-9_-]/g, "");
  const looksLikeShortAsciiQuery = rawAscii.length > 0 && rawAscii.length <= 16 && /^[A-Za-z0-9][A-Za-z0-9\s_-]*$/.test(trimmed);
  if (looksLikeShortAsciiQuery && normalizedAscii && normalizedAscii !== trimmed && normalizedAscii !== compact) {
    variants.add(normalizedAscii);
  }
  return [...variants].join("\n");
}
async function postJsonWithoutProxy({
  url,
  headers,
  body,
  timeoutMs
}) {
  const target = new URL(url);
  const transport = target.protocol === "https:" ? import_node_https.default : import_node_http.default;
  return await new Promise((resolve, reject) => {
    const request = transport.request(
      target,
      {
        method: "POST",
        headers
      },
      (response) => {
        const chunks = [];
        response.on("data", (chunk) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });
        response.on("end", () => {
          const statusCode = response.statusCode ?? 500;
          const payload = Buffer.concat(chunks).toString("utf8");
          if (statusCode < 200 || statusCode >= 300) {
            reject(new Error(`RAGFlow request failed: ${statusCode}`));
            return;
          }
          resolve(payload);
        });
      }
    );
    request.on("error", reject);
    request.setTimeout(timeoutMs, () => {
      request.destroy(new Error("RAGFlow request timed out."));
    });
    request.write(body);
    request.end();
  });
}
function toRemoteRagResults(payload, provider) {
  const chunks = asChunkList(payload);
  return chunks.map((chunk) => {
    const datasetId = chunk.kb_id ?? chunk.dataset_id;
    return {
      path: `ragflow://${provider.id}/${datasetId ?? "unknown"}/${chunk.document_id ?? "unknown"}#${chunk.id ?? "chunk"}`,
      kind: "content",
      snippet: chunk.highlight ?? chunk.content ?? "",
      score: chunk.similarity ?? chunk.score ?? 0,
      metadata: {
        provider: "ragflow",
        providerId: provider.id,
        datasetId,
        knowledgeBaseId: datasetId,
        documentId: chunk.document_id,
        documentName: chunk.document_name ?? chunk.document_keyword ?? chunk.title ?? chunk.name,
        chunkId: chunk.id,
        sourceUrl: chunk.url ?? chunk.source_url,
        page: chunk.page ?? firstPageFromPositions(chunk.positions),
        raw: { ...chunk }
      }
    };
  });
}
async function searchRagflow({
  provider,
  query,
  limit,
  fetchImpl,
  requestImpl = postJsonWithoutProxy,
  timeoutMs
}) {
  const trimmedQuery = query.trim();
  const normalizedQuery = buildSearchQuestion(query);
  const pageSize = Math.max(1, Math.trunc(limit || 1));
  const topK = estimateTopK(normalizedQuery, pageSize, provider.topK);
  const requestUrl = `${provider.baseUrl.replace(/\/+$/, "")}/api/v1/retrieval`;
  const requestHeaders = {
    "Content-Type": "application/json"
  };
  if (provider.apiKey?.trim()) {
    requestHeaders.Authorization = `Bearer ${provider.apiKey}`;
  }
  const runAttempt = async (question, keyword) => {
    const requestBody = JSON.stringify({
      question,
      dataset_ids: provider.datasetIds ?? [],
      page: 1,
      page_size: pageSize,
      top_k: topK,
      similarity_threshold: provider.similarityThreshold,
      vector_similarity_weight: provider.vectorSimilarityWeight,
      keyword
    });
    let payload;
    if (fetchImpl) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchImpl(requestUrl, {
          method: "POST",
          headers: requestHeaders,
          body: requestBody,
          signal: controller.signal
        });
        if (!response.ok) {
          throw new Error(`RAGFlow request failed: ${response.status}`);
        }
        payload = await response.json();
      } finally {
        clearTimeout(timer);
      }
    } else {
      payload = JSON.parse(
        await requestImpl({
          url: requestUrl,
          headers: requestHeaders,
          body: requestBody,
          timeoutMs
        })
      );
    }
    return toRemoteRagResults(payload, provider);
  };
  let primaryError;
  try {
    const primaryResults = await runAttempt(normalizedQuery, true);
    if (primaryResults.length > 0) {
      return primaryResults;
    }
  } catch (error) {
    primaryError = error;
  }
  if (!trimmedQuery) {
    if (primaryError) {
      throw primaryError;
    }
    return [];
  }
  const shouldRetry = true;
  if (!shouldRetry) {
    return [];
  }
  try {
    return await runAttempt(trimmedQuery, false);
  } catch (fallbackError) {
    if (primaryError) {
      throw primaryError;
    }
    throw fallbackError;
  }
}

// src/remoteRag/remoteRagSearch.ts
function normalizeSnippet(value) {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}
function getDocumentKey(result) {
  return [
    result.metadata?.provider ?? "ragflow",
    result.metadata?.datasetId ?? "",
    result.metadata?.documentId ?? result.metadata?.documentName ?? result.path
  ].join("::");
}
function canMergeAdjacentChunks(current, next) {
  if (getDocumentKey(current) !== getDocumentKey(next)) {
    return false;
  }
  const currentPage = current.metadata?.page;
  const nextPage = next.metadata?.page;
  if (currentPage !== void 0 && nextPage !== void 0 && currentPage !== nextPage) {
    return false;
  }
  const currentSnippet = normalizeSnippet(current.snippet);
  const nextSnippet = normalizeSnippet(next.snippet);
  if (!currentSnippet || !nextSnippet || currentSnippet === nextSnippet) {
    return false;
  }
  if (currentSnippet.length + nextSnippet.length > 1200) {
    return false;
  }
  return true;
}
function mergeAdjacentChunks(results) {
  const merged = [];
  for (const result of results) {
    const previous = merged[merged.length - 1];
    if (previous && canMergeAdjacentChunks(previous, result)) {
      previous.snippet = `${previous.snippet}
...
${result.snippet}`;
      previous.score = Math.max(previous.score ?? 0, result.score ?? 0);
      const baseMetadata = previous.metadata ?? result.metadata;
      if (baseMetadata) {
        previous.metadata = {
          ...baseMetadata,
          page: previous.metadata?.page ?? result.metadata?.page,
          raw: {
            ...previous.metadata?.raw ?? {},
            mergedChunkIds: [
              ...previous.metadata?.raw?.mergedChunkIds ?? [previous.metadata?.chunkId].filter(Boolean),
              ...[result.metadata?.chunkId].filter(Boolean)
            ]
          }
        };
      }
      continue;
    }
    merged.push({
      ...result,
      metadata: result.metadata ? {
        ...result.metadata,
        raw: {
          ...result.metadata.raw ?? {}
        }
      } : result.metadata
    });
  }
  return merged;
}
function dedupeAndDiversifyResults(results, limit) {
  const seenChunkKeys = /* @__PURE__ */ new Set();
  const documentCounts = /* @__PURE__ */ new Map();
  const diversified = [];
  for (const result of results) {
    const chunkKey = [
      getDocumentKey(result),
      result.metadata?.chunkId ?? "",
      normalizeSnippet(result.snippet)
    ].join("::");
    if (seenChunkKeys.has(chunkKey)) {
      continue;
    }
    seenChunkKeys.add(chunkKey);
    const documentKey = getDocumentKey(result);
    const currentCount = documentCounts.get(documentKey) ?? 0;
    if (currentCount >= 2) {
      continue;
    }
    documentCounts.set(documentKey, currentCount + 1);
    diversified.push(result);
    if (diversified.length >= limit) {
      break;
    }
  }
  return diversified;
}
async function searchRemoteRag({
  settings,
  query,
  limit,
  clients = {
    ragflow: searchRagflow
  }
}) {
  if (!settings.enabled) {
    return [];
  }
  const enabledProviders = settings.providers.filter((provider) => provider.enabled);
  const settled = await Promise.all(
    enabledProviders.map(async (provider) => {
      try {
        const results = await clients.ragflow({
          provider,
          query,
          limit,
          timeoutMs: settings.timeoutMs
        });
        return mergeAdjacentChunks(results);
      } catch {
        return [];
      }
    })
  );
  return dedupeAndDiversifyResults(
    settled.flat().sort((a, b2) => (b2.score ?? 0) - (a.score ?? 0)),
    limit
  );
}

// src/remoteRag/remoteRagTools.ts
function toCitation(result) {
  const documentName = result.metadata?.documentName;
  const page = result.metadata?.page;
  if (documentName && typeof page === "number") {
    return `${documentName} \u7B2C ${page} \u9875`;
  }
  return documentName;
}
function toAgentHit(result) {
  return {
    provider: result.metadata?.provider ?? "ragflow",
    source: result.metadata?.documentName ?? result.path,
    snippet: result.snippet,
    score: result.score,
    citation: toCitation(result),
    url: result.metadata?.sourceUrl
  };
}
function createRemoteRagTools(getSettings) {
  return [
    {
      descriptor: {
        name: "remote_rag_search",
        description: "Search a remote knowledge base (RagFlow) for evidence. Always call this BEFORE answering questions that need external knowledge retrieval. query: the search question or keywords. maxResults/limit: max snippets to return (default 8). Returns { query, total, hits:[{provider, source, snippet, score, citation?, url?}] }. Returns empty hits array if RAG is not configured or no matches found.",
        annotations: {
          capabilities: ["remote_search"]
        },
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Search question or keywords. Required."
            },
            maxResults: {
              type: "integer",
              description: "Max evidence snippets to return. Default 8. Alias: limit.",
              default: 8
            },
            limit: {
              type: "integer",
              description: "Alias for maxResults. Use maxResults instead."
            }
          },
          required: ["query"]
        }
      },
      async handler(args) {
        const settings = getSettings().remoteRag;
        const query = typeof args.query === "string" ? args.query : "";
        const maxResults = typeof args.maxResults === "number" ? args.maxResults : typeof args.limit === "number" ? args.limit : 8;
        const results = await searchRemoteRag({
          settings,
          query,
          limit: maxResults
        });
        return {
          query,
          total: results.length,
          hits: results.map(toAgentHit)
        };
      }
    }
  ];
}

// src/obsidian/exportTools.ts
var import_obsidian6 = require("obsidian");

// node_modules/marked/lib/marked.esm.js
function z() {
  return { async: false, breaks: false, extensions: null, gfm: true, hooks: null, pedantic: false, renderer: null, silent: false, tokenizer: null, walkTokens: null };
}
var T = z();
function G(l3) {
  T = l3;
}
var _ = { exec: () => null };
function d(l3, e = "") {
  let t = typeof l3 == "string" ? l3 : l3.source, n = { replace: (s, r) => {
    let i = typeof r == "string" ? r : r.source;
    return i = i.replace(m.caret, "$1"), t = t.replace(s, i), n;
  }, getRegex: () => new RegExp(t, e) };
  return n;
}
var Re = ((l3 = "") => {
  try {
    return !!new RegExp("(?<=1)(?<!1)" + l3);
  } catch {
    return false;
  }
})();
var m = { codeRemoveIndent: /^(?: {1,4}| {0,3}\t)/gm, outputLinkReplace: /\\([\[\]])/g, indentCodeCompensation: /^(\s+)(?:```)/, beginningSpace: /^\s+/, endingHash: /#$/, startingSpaceChar: /^ /, endingSpaceChar: / $/, nonSpaceChar: /[^ ]/, newLineCharGlobal: /\n/g, tabCharGlobal: /\t/g, multipleSpaceGlobal: /\s+/g, blankLine: /^[ \t]*$/, doubleBlankLine: /\n[ \t]*\n[ \t]*$/, blockquoteStart: /^ {0,3}>/, blockquoteSetextReplace: /\n {0,3}((?:=+|-+) *)(?=\n|$)/g, blockquoteSetextReplace2: /^ {0,3}>[ \t]?/gm, listReplaceNesting: /^ {1,4}(?=( {4})*[^ ])/g, listIsTask: /^\[[ xX]\] +\S/, listReplaceTask: /^\[[ xX]\] +/, listTaskCheckbox: /\[[ xX]\]/, anyLine: /\n.*\n/, hrefBrackets: /^<(.*)>$/, tableDelimiter: /[:|]/, tableAlignChars: /^\||\| *$/g, tableRowBlankLine: /\n[ \t]*$/, tableAlignRight: /^ *-+: *$/, tableAlignCenter: /^ *:-+: *$/, tableAlignLeft: /^ *:-+ *$/, startATag: /^<a /i, endATag: /^<\/a>/i, startPreScriptTag: /^<(pre|code|kbd|script)(\s|>)/i, endPreScriptTag: /^<\/(pre|code|kbd|script)(\s|>)/i, startAngleBracket: /^</, endAngleBracket: />$/, pedanticHrefTitle: /^([^'"]*[^\s])\s+(['"])(.*)\2/, unicodeAlphaNumeric: /[\p{L}\p{N}]/u, escapeTest: /[&<>"']/, escapeReplace: /[&<>"']/g, escapeTestNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/, escapeReplaceNoEncode: /[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g, caret: /(^|[^\[])\^/g, percentDecode: /%25/g, findPipe: /\|/g, splitPipe: / \|/, slashPipe: /\\\|/g, carriageReturn: /\r\n|\r/g, spaceLine: /^ +$/gm, notSpaceStart: /^\S*/, endingNewline: /\n$/, listItemRegex: (l3) => new RegExp(`^( {0,3}${l3})((?:[	 ][^\\n]*)?(?:\\n|$))`), nextBulletRegex: (l3) => new RegExp(`^ {0,${Math.min(3, l3 - 1)}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`), hrRegex: (l3) => new RegExp(`^ {0,${Math.min(3, l3 - 1)}}((?:- *){3,}|(?:_ *){3,}|(?:\\* *){3,})(?:\\n+|$)`), fencesBeginRegex: (l3) => new RegExp(`^ {0,${Math.min(3, l3 - 1)}}(?:\`\`\`|~~~)`), headingBeginRegex: (l3) => new RegExp(`^ {0,${Math.min(3, l3 - 1)}}#`), htmlBeginRegex: (l3) => new RegExp(`^ {0,${Math.min(3, l3 - 1)}}<(?:[a-z].*>|!--)`, "i"), blockquoteBeginRegex: (l3) => new RegExp(`^ {0,${Math.min(3, l3 - 1)}}>`) };
var Te = /^(?:[ \t]*(?:\n|$))+/;
var Oe = /^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/;
var we = /^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}\1[~`]* *(?=\n|$)|$)/;
var I = /^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/;
var ye = /^ {0,3}(#{1,6})(?=\s|$)(.*)(?:\n+|$)/;
var Q = / {0,3}(?:[*+-]|\d{1,9}[.)])/;
var ie = /^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?!\s*?\n|bull |blockCode|fences|blockquote|heading|html|table))+?)\n {0,3}(=+|-+) *(?:\n+|$)/;
var oe = d(ie).replace(/bull/g, Q).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, / {0,3}#{1,6}/).replace(/html/g, / {0,3}<[^\n>]+>\n/).replace(/\|table/g, "").getRegex();
var Pe = d(ie).replace(/bull/g, Q).replace(/blockCode/g, /(?: {4}| {0,3}\t)/).replace(/fences/g, / {0,3}(?:`{3,}|~{3,})/).replace(/blockquote/g, / {0,3}>/).replace(/heading/g, / {0,3}#{1,6}/).replace(/html/g, / {0,3}<[^\n>]+>\n/).replace(/table/g, / {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).getRegex();
var j = /^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table| +\n)[^\n]+)*)/;
var Se = /^[^\n]+/;
var F = /(?!\s*\])(?:\\[\s\S]|[^\[\]\\])+/;
var $e = d(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<.*?>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label", F).replace("title", /(?:"(?:\\"?|[^"\\])*"|'[^'\n]*(?:\n[^'\n]+)*\n?'|\([^()]*\))/).getRegex();
var Le = d(/^(bull)([ \t][^\n]+?)?(?:\n|$)/).replace(/bull/g, Q).getRegex();
var v = "address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul";
var U = /<!--(?:-?>|[\s\S]*?(?:-->|$))/;
var _e = d("^ {0,3}(?:<(script|pre|style|textarea)[\\s>][\\s\\S]*?(?:</\\1>[^\\n]*\\n+|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>\\n*|$)|<![A-Z][\\s\\S]*?(?:>\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>\\n*|$)|</?(tag)(?: +|\\n|/?>)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!script|pre|style|textarea)([a-z][\\w-]*)(?:attribute)*? */?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</(?!script|pre|style|textarea)[a-z][\\w-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))", "i").replace("comment", U).replace("tag", v).replace("attribute", / +[a-zA-Z:_][\w.:-]*(?: *= *"[^"\n]*"| *= *'[^'\n]*'| *= *[^\s"'=<>`]+)?/).getRegex();
var ae = d(j).replace("hr", I).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("|lheading", "").replace("|table", "").replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list", " {0,3}(?:[*+-]|1[.)])[ \\t]").replace("html", "</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag", v).getRegex();
var Me = d(/^( {0,3}> ?(paragraph|[^\n]*)(?:\n|$))+/).replace("paragraph", ae).getRegex();
var K = { blockquote: Me, code: Oe, def: $e, fences: we, heading: ye, hr: I, html: _e, lheading: oe, list: Le, newline: Te, paragraph: ae, table: _, text: Se };
var re = d("^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)").replace("hr", I).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("blockquote", " {0,3}>").replace("code", "(?: {4}| {0,3}	)[^\\n]").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list", " {0,3}(?:[*+-]|1[.)])[ \\t]").replace("html", "</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag", v).getRegex();
var ze = { ...K, lheading: Pe, table: re, paragraph: d(j).replace("hr", I).replace("heading", " {0,3}#{1,6}(?:\\s|$)").replace("|lheading", "").replace("table", re).replace("blockquote", " {0,3}>").replace("fences", " {0,3}(?:`{3,}(?=[^`\\n]*\\n)|~{3,})[^\\n]*\\n").replace("list", " {0,3}(?:[*+-]|1[.)])[ \\t]").replace("html", "</?(?:tag)(?: +|\\n|/?>)|<(?:script|pre|style|textarea|!--)").replace("tag", v).getRegex() };
var Ee = { ...K, html: d(`^ *(?:comment *(?:\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1> *(?:\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?> *(?:\\n{2,}|\\s*$))`).replace("comment", U).replace(/tag/g, "(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(), def: /^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/, heading: /^(#{1,6})(.*)(?:\n+|$)/, fences: _, lheading: /^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/, paragraph: d(j).replace("hr", I).replace("heading", ` *#{1,6} *[^
]`).replace("lheading", oe).replace("|table", "").replace("blockquote", " {0,3}>").replace("|fences", "").replace("|list", "").replace("|html", "").replace("|tag", "").getRegex() };
var Ae = /^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/;
var Ce = /^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/;
var le = /^( {2,}|\\)\n(?!\s*$)/;
var Ie = /^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/;
var E = /[\p{P}\p{S}]/u;
var H = /[\s\p{P}\p{S}]/u;
var W = /[^\s\p{P}\p{S}]/u;
var Be = d(/^((?![*_])punctSpace)/, "u").replace(/punctSpace/g, H).getRegex();
var ue = /(?!~)[\p{P}\p{S}]/u;
var De = /(?!~)[\s\p{P}\p{S}]/u;
var qe = /(?:[^\s\p{P}\p{S}]|~)/u;
var ve = d(/link|precode-code|html/, "g").replace("link", /\[(?:[^\[\]`]|(?<a>`+)[^`]+\k<a>(?!`))*?\]\((?:\\[\s\S]|[^\\\(\)]|\((?:\\[\s\S]|[^\\\(\)])*\))*\)/).replace("precode-", Re ? "(?<!`)()" : "(^^|[^`])").replace("code", /(?<b>`+)[^`]+\k<b>(?!`)/).replace("html", /<(?! )[^<>]*?>/).getRegex();
var pe = /^(?:\*+(?:((?!\*)punct)|([^\s*]))?)|^_+(?:((?!_)punct)|([^\s_]))?/;
var He = d(pe, "u").replace(/punct/g, E).getRegex();
var Ze = d(pe, "u").replace(/punct/g, ue).getRegex();
var ce = "^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)";
var Ge = d(ce, "gu").replace(/notPunctSpace/g, W).replace(/punctSpace/g, H).replace(/punct/g, E).getRegex();
var Ne = d(ce, "gu").replace(/notPunctSpace/g, qe).replace(/punctSpace/g, De).replace(/punct/g, ue).getRegex();
var Qe = d("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)", "gu").replace(/notPunctSpace/g, W).replace(/punctSpace/g, H).replace(/punct/g, E).getRegex();
var je = d(/^~~?(?:((?!~)punct)|[^\s~])/, "u").replace(/punct/g, E).getRegex();
var Fe = "^[^~]+(?=[^~])|(?!~)punct(~~?)(?=[\\s]|$)|notPunctSpace(~~?)(?!~)(?=punctSpace|$)|(?!~)punctSpace(~~?)(?=notPunctSpace)|[\\s](~~?)(?!~)(?=punct)|(?!~)punct(~~?)(?!~)(?=punct)|notPunctSpace(~~?)(?=notPunctSpace)";
var Ue = d(Fe, "gu").replace(/notPunctSpace/g, W).replace(/punctSpace/g, H).replace(/punct/g, E).getRegex();
var Ke = d(/\\(punct)/, "gu").replace(/punct/g, E).getRegex();
var We = d(/^<(scheme:[^\s\x00-\x1f<>]*|email)>/).replace("scheme", /[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email", /[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex();
var Xe = d(U).replace("(?:-->|$)", "-->").getRegex();
var Je = d("^comment|^</[a-zA-Z][\\w:-]*\\s*>|^<[a-zA-Z][\\w-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment", Xe).replace("attribute", /\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex();
var q = /(?:\[(?:\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\])|[^\[\]\\`])*?/;
var Ve = d(/^!?\[(label)\]\(\s*(href)(?:(?:[ \t]+(?:\n[ \t]*)?|\n[ \t]*)(title))?\s*\)/).replace("label", q).replace("href", /<(?:\\.|[^\n<>\\])+>|[^ \t\n\x00-\x1f]*/).replace("title", /"(?:\\"?|[^"\\])*"|'(?:\\'?|[^'\\])*'|\((?:\\\)?|[^)\\])*\)/).getRegex();
var he = d(/^!?\[(label)\]\[(ref)\]/).replace("label", q).replace("ref", F).getRegex();
var ke = d(/^!?\[(ref)\](?:\[\])?/).replace("ref", F).getRegex();
var Ye = d("reflink|nolink(?!\\()", "g").replace("reflink", he).replace("nolink", ke).getRegex();
var se = /[hH][tT][tT][pP][sS]?|[fF][tT][pP]/;
var X = { _backpedal: _, anyPunctuation: Ke, autolink: We, blockSkip: ve, br: le, code: Ce, del: _, delLDelim: _, delRDelim: _, emStrongLDelim: He, emStrongRDelimAst: Ge, emStrongRDelimUnd: Qe, escape: Ae, link: Ve, nolink: ke, punctuation: Be, reflink: he, reflinkSearch: Ye, tag: Je, text: Ie, url: _ };
var et = { ...X, link: d(/^!?\[(label)\]\((.*?)\)/).replace("label", q).getRegex(), reflink: d(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label", q).getRegex() };
var N = { ...X, emStrongRDelimAst: Ne, emStrongLDelim: Ze, delLDelim: je, delRDelim: Ue, url: d(/^((?:protocol):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/).replace("protocol", se).replace("email", /[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![-_])/).getRegex(), _backpedal: /(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/, del: /^(~~?)(?=[^\s~])((?:\\[\s\S]|[^\\])*?(?:\\[\s\S]|[^\s~\\]))\1(?=[^~]|$)/, text: d(/^([`~]+|[^`~])(?:(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|protocol:\/\/|www\.|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)))/).replace("protocol", se).getRegex() };
var tt = { ...N, br: d(le).replace("{2,}", "*").getRegex(), text: d(N.text).replace("\\b_", "\\b_| {2,}\\n").replace(/\{2,\}/g, "*").getRegex() };
var B = { normal: K, gfm: ze, pedantic: Ee };
var A = { normal: X, gfm: N, breaks: tt, pedantic: et };
var nt = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
var de = (l3) => nt[l3];
function O(l3, e) {
  if (e) {
    if (m.escapeTest.test(l3))
      return l3.replace(m.escapeReplace, de);
  } else if (m.escapeTestNoEncode.test(l3))
    return l3.replace(m.escapeReplaceNoEncode, de);
  return l3;
}
function J(l3) {
  try {
    l3 = encodeURI(l3).replace(m.percentDecode, "%");
  } catch {
    return null;
  }
  return l3;
}
function V(l3, e) {
  let t = l3.replace(m.findPipe, (r, i, o) => {
    let u = false, a = i;
    for (; --a >= 0 && o[a] === "\\"; )
      u = !u;
    return u ? "|" : " |";
  }), n = t.split(m.splitPipe), s = 0;
  if (n[0].trim() || n.shift(), n.length > 0 && !n.at(-1)?.trim() && n.pop(), e)
    if (n.length > e)
      n.splice(e);
    else
      for (; n.length < e; )
        n.push("");
  for (; s < n.length; s++)
    n[s] = n[s].trim().replace(m.slashPipe, "|");
  return n;
}
function $(l3, e, t) {
  let n = l3.length;
  if (n === 0)
    return "";
  let s = 0;
  for (; s < n; ) {
    let r = l3.charAt(n - s - 1);
    if (r === e && !t)
      s++;
    else if (r !== e && t)
      s++;
    else
      break;
  }
  return l3.slice(0, n - s);
}
function Y(l3) {
  let e = l3.split(`
`), t = e.length - 1;
  for (; t >= 0 && m.blankLine.test(e[t]); )
    t--;
  return e.length - t <= 2 ? l3 : e.slice(0, t + 1).join(`
`);
}
function ge(l3, e) {
  if (l3.indexOf(e[1]) === -1)
    return -1;
  let t = 0;
  for (let n = 0; n < l3.length; n++)
    if (l3[n] === "\\")
      n++;
    else if (l3[n] === e[0])
      t++;
    else if (l3[n] === e[1] && (t--, t < 0))
      return n;
  return t > 0 ? -2 : -1;
}
function fe(l3, e = 0) {
  let t = e, n = "";
  for (let s of l3)
    if (s === "	") {
      let r = 4 - t % 4;
      n += " ".repeat(r), t += r;
    } else
      n += s, t++;
  return n;
}
function me(l3, e, t, n, s) {
  let r = e.href, i = e.title || null, o = l3[1].replace(s.other.outputLinkReplace, "$1");
  n.state.inLink = true;
  let u = { type: l3[0].charAt(0) === "!" ? "image" : "link", raw: t, href: r, title: i, text: o, tokens: n.inlineTokens(o) };
  return n.state.inLink = false, u;
}
function rt(l3, e, t) {
  let n = l3.match(t.other.indentCodeCompensation);
  if (n === null)
    return e;
  let s = n[1];
  return e.split(`
`).map((r) => {
    let i = r.match(t.other.beginningSpace);
    if (i === null)
      return r;
    let [o] = i;
    return o.length >= s.length ? r.slice(s.length) : r;
  }).join(`
`);
}
var w = class {
  options;
  rules;
  lexer;
  constructor(e) {
    this.options = e || T;
  }
  space(e) {
    let t = this.rules.block.newline.exec(e);
    if (t && t[0].length > 0)
      return { type: "space", raw: t[0] };
  }
  code(e) {
    let t = this.rules.block.code.exec(e);
    if (t) {
      let n = this.options.pedantic ? t[0] : Y(t[0]), s = n.replace(this.rules.other.codeRemoveIndent, "");
      return { type: "code", raw: n, codeBlockStyle: "indented", text: s };
    }
  }
  fences(e) {
    let t = this.rules.block.fences.exec(e);
    if (t) {
      let n = t[0], s = rt(n, t[3] || "", this.rules);
      return { type: "code", raw: n, lang: t[2] ? t[2].trim().replace(this.rules.inline.anyPunctuation, "$1") : t[2], text: s };
    }
  }
  heading(e) {
    let t = this.rules.block.heading.exec(e);
    if (t) {
      let n = t[2].trim();
      if (this.rules.other.endingHash.test(n)) {
        let s = $(n, "#");
        (this.options.pedantic || !s || this.rules.other.endingSpaceChar.test(s)) && (n = s.trim());
      }
      return { type: "heading", raw: $(t[0], `
`), depth: t[1].length, text: n, tokens: this.lexer.inline(n) };
    }
  }
  hr(e) {
    let t = this.rules.block.hr.exec(e);
    if (t)
      return { type: "hr", raw: $(t[0], `
`) };
  }
  blockquote(e) {
    let t = this.rules.block.blockquote.exec(e);
    if (t) {
      let n = $(t[0], `
`).split(`
`), s = "", r = "", i = [];
      for (; n.length > 0; ) {
        let o = false, u = [], a;
        for (a = 0; a < n.length; a++)
          if (this.rules.other.blockquoteStart.test(n[a]))
            u.push(n[a]), o = true;
          else if (!o)
            u.push(n[a]);
          else
            break;
        n = n.slice(a);
        let c = u.join(`
`), p = c.replace(this.rules.other.blockquoteSetextReplace, `
    $1`).replace(this.rules.other.blockquoteSetextReplace2, "");
        s = s ? `${s}
${c}` : c, r = r ? `${r}
${p}` : p;
        let k = this.lexer.state.top;
        if (this.lexer.state.top = true, this.lexer.blockTokens(p, i, true), this.lexer.state.top = k, n.length === 0)
          break;
        let h = i.at(-1);
        if (h?.type === "code")
          break;
        if (h?.type === "blockquote") {
          let R = h, f = R.raw + `
` + n.join(`
`), S = this.blockquote(f);
          i[i.length - 1] = S, s = s.substring(0, s.length - R.raw.length) + S.raw, r = r.substring(0, r.length - R.text.length) + S.text;
          break;
        } else if (h?.type === "list") {
          let R = h, f = R.raw + `
` + n.join(`
`), S = this.list(f);
          i[i.length - 1] = S, s = s.substring(0, s.length - h.raw.length) + S.raw, r = r.substring(0, r.length - R.raw.length) + S.raw, n = f.substring(i.at(-1).raw.length).split(`
`);
          continue;
        }
      }
      return { type: "blockquote", raw: s, tokens: i, text: r };
    }
  }
  list(e) {
    let t = this.rules.block.list.exec(e);
    if (t) {
      let n = t[1].trim(), s = n.length > 1, r = { type: "list", raw: "", ordered: s, start: s ? +n.slice(0, -1) : "", loose: false, items: [] };
      n = s ? `\\d{1,9}\\${n.slice(-1)}` : `\\${n}`, this.options.pedantic && (n = s ? n : "[*+-]");
      let i = this.rules.other.listItemRegex(n), o = false;
      for (; e; ) {
        let a = false, c = "", p = "";
        if (!(t = i.exec(e)) || this.rules.block.hr.test(e))
          break;
        c = t[0], e = e.substring(c.length);
        let k = fe(t[2].split(`
`, 1)[0], t[1].length), h = e.split(`
`, 1)[0], R = !k.trim(), f = 0;
        if (this.options.pedantic ? (f = 2, p = k.trimStart()) : R ? f = t[1].length + 1 : (f = k.search(this.rules.other.nonSpaceChar), f = f > 4 ? 1 : f, p = k.slice(f), f += t[1].length), R && this.rules.other.blankLine.test(h) && (c += h + `
`, e = e.substring(h.length + 1), a = true), !a) {
          let S = this.rules.other.nextBulletRegex(f), ee = this.rules.other.hrRegex(f), te = this.rules.other.fencesBeginRegex(f), ne = this.rules.other.headingBeginRegex(f), xe = this.rules.other.htmlBeginRegex(f), be = this.rules.other.blockquoteBeginRegex(f);
          for (; e; ) {
            let Z = e.split(`
`, 1)[0], C;
            if (h = Z, this.options.pedantic ? (h = h.replace(this.rules.other.listReplaceNesting, "  "), C = h) : C = h.replace(this.rules.other.tabCharGlobal, "    "), te.test(h) || ne.test(h) || xe.test(h) || be.test(h) || S.test(h) || ee.test(h))
              break;
            if (C.search(this.rules.other.nonSpaceChar) >= f || !h.trim())
              p += `
` + C.slice(f);
            else {
              if (R || k.replace(this.rules.other.tabCharGlobal, "    ").search(this.rules.other.nonSpaceChar) >= 4 || te.test(k) || ne.test(k) || ee.test(k))
                break;
              p += `
` + h;
            }
            R = !h.trim(), c += Z + `
`, e = e.substring(Z.length + 1), k = C.slice(f);
          }
        }
        r.loose || (o ? r.loose = true : this.rules.other.doubleBlankLine.test(c) && (o = true)), r.items.push({ type: "list_item", raw: c, task: !!this.options.gfm && this.rules.other.listIsTask.test(p), loose: false, text: p, tokens: [] }), r.raw += c;
      }
      let u = r.items.at(-1);
      if (u)
        u.raw = u.raw.trimEnd(), u.text = u.text.trimEnd();
      else
        return;
      r.raw = r.raw.trimEnd();
      for (let a of r.items) {
        this.lexer.state.top = false, a.tokens = this.lexer.blockTokens(a.text, []);
        let c = a.tokens[0];
        if (a.task && (c?.type === "text" || c?.type === "paragraph")) {
          a.text = a.text.replace(this.rules.other.listReplaceTask, ""), c.raw = c.raw.replace(this.rules.other.listReplaceTask, ""), c.text = c.text.replace(this.rules.other.listReplaceTask, "");
          for (let k = this.lexer.inlineQueue.length - 1; k >= 0; k--)
            if (this.rules.other.listIsTask.test(this.lexer.inlineQueue[k].src)) {
              this.lexer.inlineQueue[k].src = this.lexer.inlineQueue[k].src.replace(this.rules.other.listReplaceTask, "");
              break;
            }
          let p = this.rules.other.listTaskCheckbox.exec(a.raw);
          if (p) {
            let k = { type: "checkbox", raw: p[0] + " ", checked: p[0] !== "[ ]" };
            a.checked = k.checked, r.loose ? a.tokens[0] && ["paragraph", "text"].includes(a.tokens[0].type) && "tokens" in a.tokens[0] && a.tokens[0].tokens ? (a.tokens[0].raw = k.raw + a.tokens[0].raw, a.tokens[0].text = k.raw + a.tokens[0].text, a.tokens[0].tokens.unshift(k)) : a.tokens.unshift({ type: "paragraph", raw: k.raw, text: k.raw, tokens: [k] }) : a.tokens.unshift(k);
          }
        } else
          a.task && (a.task = false);
        if (!r.loose) {
          let p = a.tokens.filter((h) => h.type === "space"), k = p.length > 0 && p.some((h) => this.rules.other.anyLine.test(h.raw));
          r.loose = k;
        }
      }
      if (r.loose)
        for (let a of r.items) {
          a.loose = true;
          for (let c of a.tokens)
            c.type === "text" && (c.type = "paragraph");
        }
      return r;
    }
  }
  html(e) {
    let t = this.rules.block.html.exec(e);
    if (t) {
      let n = Y(t[0]);
      return { type: "html", block: true, raw: n, pre: t[1] === "pre" || t[1] === "script" || t[1] === "style", text: n };
    }
  }
  def(e) {
    let t = this.rules.block.def.exec(e);
    if (t) {
      let n = t[1].toLowerCase().replace(this.rules.other.multipleSpaceGlobal, " "), s = t[2] ? t[2].replace(this.rules.other.hrefBrackets, "$1").replace(this.rules.inline.anyPunctuation, "$1") : "", r = t[3] ? t[3].substring(1, t[3].length - 1).replace(this.rules.inline.anyPunctuation, "$1") : t[3];
      return { type: "def", tag: n, raw: $(t[0], `
`), href: s, title: r };
    }
  }
  table(e) {
    let t = this.rules.block.table.exec(e);
    if (!t || !this.rules.other.tableDelimiter.test(t[2]))
      return;
    let n = V(t[1]), s = t[2].replace(this.rules.other.tableAlignChars, "").split("|"), r = t[3]?.trim() ? t[3].replace(this.rules.other.tableRowBlankLine, "").split(`
`) : [], i = { type: "table", raw: $(t[0], `
`), header: [], align: [], rows: [] };
    if (n.length === s.length) {
      for (let o of s)
        this.rules.other.tableAlignRight.test(o) ? i.align.push("right") : this.rules.other.tableAlignCenter.test(o) ? i.align.push("center") : this.rules.other.tableAlignLeft.test(o) ? i.align.push("left") : i.align.push(null);
      for (let o = 0; o < n.length; o++)
        i.header.push({ text: n[o], tokens: this.lexer.inline(n[o]), header: true, align: i.align[o] });
      for (let o of r)
        i.rows.push(V(o, i.header.length).map((u, a) => ({ text: u, tokens: this.lexer.inline(u), header: false, align: i.align[a] })));
      return i;
    }
  }
  lheading(e) {
    let t = this.rules.block.lheading.exec(e);
    if (t) {
      let n = t[1].trim();
      return { type: "heading", raw: $(t[0], `
`), depth: t[2].charAt(0) === "=" ? 1 : 2, text: n, tokens: this.lexer.inline(n) };
    }
  }
  paragraph(e) {
    let t = this.rules.block.paragraph.exec(e);
    if (t) {
      let n = t[1].charAt(t[1].length - 1) === `
` ? t[1].slice(0, -1) : t[1];
      return { type: "paragraph", raw: t[0], text: n, tokens: this.lexer.inline(n) };
    }
  }
  text(e) {
    let t = this.rules.block.text.exec(e);
    if (t)
      return { type: "text", raw: t[0], text: t[0], tokens: this.lexer.inline(t[0]) };
  }
  escape(e) {
    let t = this.rules.inline.escape.exec(e);
    if (t)
      return { type: "escape", raw: t[0], text: t[1] };
  }
  tag(e) {
    let t = this.rules.inline.tag.exec(e);
    if (t)
      return !this.lexer.state.inLink && this.rules.other.startATag.test(t[0]) ? this.lexer.state.inLink = true : this.lexer.state.inLink && this.rules.other.endATag.test(t[0]) && (this.lexer.state.inLink = false), !this.lexer.state.inRawBlock && this.rules.other.startPreScriptTag.test(t[0]) ? this.lexer.state.inRawBlock = true : this.lexer.state.inRawBlock && this.rules.other.endPreScriptTag.test(t[0]) && (this.lexer.state.inRawBlock = false), { type: "html", raw: t[0], inLink: this.lexer.state.inLink, inRawBlock: this.lexer.state.inRawBlock, block: false, text: t[0] };
  }
  link(e) {
    let t = this.rules.inline.link.exec(e);
    if (t) {
      let n = t[2].trim();
      if (!this.options.pedantic && this.rules.other.startAngleBracket.test(n)) {
        if (!this.rules.other.endAngleBracket.test(n))
          return;
        let i = $(n.slice(0, -1), "\\");
        if ((n.length - i.length) % 2 === 0)
          return;
      } else {
        let i = ge(t[2], "()");
        if (i === -2)
          return;
        if (i > -1) {
          let u = (t[0].indexOf("!") === 0 ? 5 : 4) + t[1].length + i;
          t[2] = t[2].substring(0, i), t[0] = t[0].substring(0, u).trim(), t[3] = "";
        }
      }
      let s = t[2], r = "";
      if (this.options.pedantic) {
        let i = this.rules.other.pedanticHrefTitle.exec(s);
        i && (s = i[1], r = i[3]);
      } else
        r = t[3] ? t[3].slice(1, -1) : "";
      return s = s.trim(), this.rules.other.startAngleBracket.test(s) && (this.options.pedantic && !this.rules.other.endAngleBracket.test(n) ? s = s.slice(1) : s = s.slice(1, -1)), me(t, { href: s && s.replace(this.rules.inline.anyPunctuation, "$1"), title: r && r.replace(this.rules.inline.anyPunctuation, "$1") }, t[0], this.lexer, this.rules);
    }
  }
  reflink(e, t) {
    let n;
    if ((n = this.rules.inline.reflink.exec(e)) || (n = this.rules.inline.nolink.exec(e))) {
      let s = (n[2] || n[1]).replace(this.rules.other.multipleSpaceGlobal, " "), r = t[s.toLowerCase()];
      if (!r) {
        let i = n[0].charAt(0);
        return { type: "text", raw: i, text: i };
      }
      return me(n, r, n[0], this.lexer, this.rules);
    }
  }
  emStrong(e, t, n = "") {
    let s = this.rules.inline.emStrongLDelim.exec(e);
    if (!s || !s[1] && !s[2] && !s[3] && !s[4] || s[4] && n.match(this.rules.other.unicodeAlphaNumeric))
      return;
    if (!(s[1] || s[3] || "") || !n || this.rules.inline.punctuation.exec(n)) {
      let i = [...s[0]].length - 1, o, u, a = i, c = 0, p = s[0][0] === "*" ? this.rules.inline.emStrongRDelimAst : this.rules.inline.emStrongRDelimUnd;
      for (p.lastIndex = 0, t = t.slice(-1 * e.length + i); (s = p.exec(t)) !== null; ) {
        if (o = s[1] || s[2] || s[3] || s[4] || s[5] || s[6], !o)
          continue;
        if (u = [...o].length, s[3] || s[4]) {
          a += u;
          continue;
        } else if ((s[5] || s[6]) && i % 3 && !((i + u) % 3)) {
          c += u;
          continue;
        }
        if (a -= u, a > 0)
          continue;
        u = Math.min(u, u + a + c);
        let k = [...s[0]][0].length, h = e.slice(0, i + s.index + k + u);
        if (Math.min(i, u) % 2) {
          let f = h.slice(1, -1);
          return { type: "em", raw: h, text: f, tokens: this.lexer.inlineTokens(f) };
        }
        let R = h.slice(2, -2);
        return { type: "strong", raw: h, text: R, tokens: this.lexer.inlineTokens(R) };
      }
    }
  }
  codespan(e) {
    let t = this.rules.inline.code.exec(e);
    if (t) {
      let n = t[2].replace(this.rules.other.newLineCharGlobal, " "), s = this.rules.other.nonSpaceChar.test(n), r = this.rules.other.startingSpaceChar.test(n) && this.rules.other.endingSpaceChar.test(n);
      return s && r && (n = n.substring(1, n.length - 1)), { type: "codespan", raw: t[0], text: n };
    }
  }
  br(e) {
    let t = this.rules.inline.br.exec(e);
    if (t)
      return { type: "br", raw: t[0] };
  }
  del(e, t, n = "") {
    let s = this.rules.inline.delLDelim.exec(e);
    if (!s)
      return;
    if (!(s[1] || "") || !n || this.rules.inline.punctuation.exec(n)) {
      let i = [...s[0]].length - 1, o, u, a = i, c = this.rules.inline.delRDelim;
      for (c.lastIndex = 0, t = t.slice(-1 * e.length + i); (s = c.exec(t)) !== null; ) {
        if (o = s[1] || s[2] || s[3] || s[4] || s[5] || s[6], !o || (u = [...o].length, u !== i))
          continue;
        if (s[3] || s[4]) {
          a += u;
          continue;
        }
        if (a -= u, a > 0)
          continue;
        u = Math.min(u, u + a);
        let p = [...s[0]][0].length, k = e.slice(0, i + s.index + p + u), h = k.slice(i, -i);
        return { type: "del", raw: k, text: h, tokens: this.lexer.inlineTokens(h) };
      }
    }
  }
  autolink(e) {
    let t = this.rules.inline.autolink.exec(e);
    if (t) {
      let n, s;
      return t[2] === "@" ? (n = t[1], s = "mailto:" + n) : (n = t[1], s = n), { type: "link", raw: t[0], text: n, href: s, tokens: [{ type: "text", raw: n, text: n }] };
    }
  }
  url(e) {
    let t;
    if (t = this.rules.inline.url.exec(e)) {
      let n, s;
      if (t[2] === "@")
        n = t[0], s = "mailto:" + n;
      else {
        let r;
        do
          r = t[0], t[0] = this.rules.inline._backpedal.exec(t[0])?.[0] ?? "";
        while (r !== t[0]);
        n = t[0], t[1] === "www." ? s = "http://" + t[0] : s = t[0];
      }
      return { type: "link", raw: t[0], text: n, href: s, tokens: [{ type: "text", raw: n, text: n }] };
    }
  }
  inlineText(e) {
    let t = this.rules.inline.text.exec(e);
    if (t) {
      let n = this.lexer.state.inRawBlock;
      return { type: "text", raw: t[0], text: t[0], escaped: n };
    }
  }
};
var x = class l {
  tokens;
  options;
  state;
  inlineQueue;
  tokenizer;
  constructor(e) {
    this.tokens = [], this.tokens.links = /* @__PURE__ */ Object.create(null), this.options = e || T, this.options.tokenizer = this.options.tokenizer || new w(), this.tokenizer = this.options.tokenizer, this.tokenizer.options = this.options, this.tokenizer.lexer = this, this.inlineQueue = [], this.state = { inLink: false, inRawBlock: false, top: true };
    let t = { other: m, block: B.normal, inline: A.normal };
    this.options.pedantic ? (t.block = B.pedantic, t.inline = A.pedantic) : this.options.gfm && (t.block = B.gfm, this.options.breaks ? t.inline = A.breaks : t.inline = A.gfm), this.tokenizer.rules = t;
  }
  static get rules() {
    return { block: B, inline: A };
  }
  static lex(e, t) {
    return new l(t).lex(e);
  }
  static lexInline(e, t) {
    return new l(t).inlineTokens(e);
  }
  lex(e) {
    e = e.replace(m.carriageReturn, `
`), this.blockTokens(e, this.tokens);
    for (let t = 0; t < this.inlineQueue.length; t++) {
      let n = this.inlineQueue[t];
      this.inlineTokens(n.src, n.tokens);
    }
    return this.inlineQueue = [], this.tokens;
  }
  blockTokens(e, t = [], n = false) {
    this.tokenizer.lexer = this, this.options.pedantic && (e = e.replace(m.tabCharGlobal, "    ").replace(m.spaceLine, ""));
    let s = 1 / 0;
    for (; e; ) {
      if (e.length < s)
        s = e.length;
      else {
        this.infiniteLoopError(e.charCodeAt(0));
        break;
      }
      let r;
      if (this.options.extensions?.block?.some((o) => (r = o.call({ lexer: this }, e, t)) ? (e = e.substring(r.raw.length), t.push(r), true) : false))
        continue;
      if (r = this.tokenizer.space(e)) {
        e = e.substring(r.raw.length);
        let o = t.at(-1);
        r.raw.length === 1 && o !== void 0 ? o.raw += `
` : t.push(r);
        continue;
      }
      if (r = this.tokenizer.code(e)) {
        e = e.substring(r.raw.length);
        let o = t.at(-1);
        o?.type === "paragraph" || o?.type === "text" ? (o.raw += (o.raw.endsWith(`
`) ? "" : `
`) + r.raw, o.text += `
` + r.text, this.inlineQueue.at(-1).src = o.text) : t.push(r);
        continue;
      }
      if (r = this.tokenizer.fences(e)) {
        e = e.substring(r.raw.length), t.push(r);
        continue;
      }
      if (r = this.tokenizer.heading(e)) {
        e = e.substring(r.raw.length), t.push(r);
        continue;
      }
      if (r = this.tokenizer.hr(e)) {
        e = e.substring(r.raw.length), t.push(r);
        continue;
      }
      if (r = this.tokenizer.blockquote(e)) {
        e = e.substring(r.raw.length), t.push(r);
        continue;
      }
      if (r = this.tokenizer.list(e)) {
        e = e.substring(r.raw.length), t.push(r);
        continue;
      }
      if (r = this.tokenizer.html(e)) {
        e = e.substring(r.raw.length), t.push(r);
        continue;
      }
      if (r = this.tokenizer.def(e)) {
        e = e.substring(r.raw.length);
        let o = t.at(-1);
        o?.type === "paragraph" || o?.type === "text" ? (o.raw += (o.raw.endsWith(`
`) ? "" : `
`) + r.raw, o.text += `
` + r.raw, this.inlineQueue.at(-1).src = o.text) : this.tokens.links[r.tag] || (this.tokens.links[r.tag] = { href: r.href, title: r.title }, t.push(r));
        continue;
      }
      if (r = this.tokenizer.table(e)) {
        e = e.substring(r.raw.length), t.push(r);
        continue;
      }
      if (r = this.tokenizer.lheading(e)) {
        e = e.substring(r.raw.length), t.push(r);
        continue;
      }
      let i = e;
      if (this.options.extensions?.startBlock) {
        let o = 1 / 0, u = e.slice(1), a;
        this.options.extensions.startBlock.forEach((c) => {
          a = c.call({ lexer: this }, u), typeof a == "number" && a >= 0 && (o = Math.min(o, a));
        }), o < 1 / 0 && o >= 0 && (i = e.substring(0, o + 1));
      }
      if (this.state.top && (r = this.tokenizer.paragraph(i))) {
        let o = t.at(-1);
        n && o?.type === "paragraph" ? (o.raw += (o.raw.endsWith(`
`) ? "" : `
`) + r.raw, o.text += `
` + r.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = o.text) : t.push(r), n = i.length !== e.length, e = e.substring(r.raw.length);
        continue;
      }
      if (r = this.tokenizer.text(e)) {
        e = e.substring(r.raw.length);
        let o = t.at(-1);
        o?.type === "text" ? (o.raw += (o.raw.endsWith(`
`) ? "" : `
`) + r.raw, o.text += `
` + r.text, this.inlineQueue.pop(), this.inlineQueue.at(-1).src = o.text) : t.push(r);
        continue;
      }
      if (e) {
        this.infiniteLoopError(e.charCodeAt(0));
        break;
      }
    }
    return this.state.top = true, t;
  }
  inline(e, t = []) {
    return this.inlineQueue.push({ src: e, tokens: t }), t;
  }
  inlineTokens(e, t = []) {
    this.tokenizer.lexer = this;
    let n = e, s = null;
    if (this.tokens.links) {
      let a = Object.keys(this.tokens.links);
      if (a.length > 0)
        for (; (s = this.tokenizer.rules.inline.reflinkSearch.exec(n)) !== null; )
          a.includes(s[0].slice(s[0].lastIndexOf("[") + 1, -1)) && (n = n.slice(0, s.index) + "[" + "a".repeat(s[0].length - 2) + "]" + n.slice(this.tokenizer.rules.inline.reflinkSearch.lastIndex));
    }
    for (; (s = this.tokenizer.rules.inline.anyPunctuation.exec(n)) !== null; )
      n = n.slice(0, s.index) + "++" + n.slice(this.tokenizer.rules.inline.anyPunctuation.lastIndex);
    let r;
    for (; (s = this.tokenizer.rules.inline.blockSkip.exec(n)) !== null; )
      r = s[2] ? s[2].length : 0, n = n.slice(0, s.index + r) + "[" + "a".repeat(s[0].length - r - 2) + "]" + n.slice(this.tokenizer.rules.inline.blockSkip.lastIndex);
    n = this.options.hooks?.emStrongMask?.call({ lexer: this }, n) ?? n;
    let i = false, o = "", u = 1 / 0;
    for (; e; ) {
      if (e.length < u)
        u = e.length;
      else {
        this.infiniteLoopError(e.charCodeAt(0));
        break;
      }
      i || (o = ""), i = false;
      let a;
      if (this.options.extensions?.inline?.some((p) => (a = p.call({ lexer: this }, e, t)) ? (e = e.substring(a.raw.length), t.push(a), true) : false))
        continue;
      if (a = this.tokenizer.escape(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.tag(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.link(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.reflink(e, this.tokens.links)) {
        e = e.substring(a.raw.length);
        let p = t.at(-1);
        a.type === "text" && p?.type === "text" ? (p.raw += a.raw, p.text += a.text) : t.push(a);
        continue;
      }
      if (a = this.tokenizer.emStrong(e, n, o)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.codespan(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.br(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.del(e, n, o)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (a = this.tokenizer.autolink(e)) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      if (!this.state.inLink && (a = this.tokenizer.url(e))) {
        e = e.substring(a.raw.length), t.push(a);
        continue;
      }
      let c = e;
      if (this.options.extensions?.startInline) {
        let p = 1 / 0, k = e.slice(1), h;
        this.options.extensions.startInline.forEach((R) => {
          h = R.call({ lexer: this }, k), typeof h == "number" && h >= 0 && (p = Math.min(p, h));
        }), p < 1 / 0 && p >= 0 && (c = e.substring(0, p + 1));
      }
      if (a = this.tokenizer.inlineText(c)) {
        e = e.substring(a.raw.length), a.raw.slice(-1) !== "_" && (o = a.raw.slice(-1)), i = true;
        let p = t.at(-1);
        p?.type === "text" ? (p.raw += a.raw, p.text += a.text) : t.push(a);
        continue;
      }
      if (e) {
        this.infiniteLoopError(e.charCodeAt(0));
        break;
      }
    }
    return t;
  }
  infiniteLoopError(e) {
    let t = "Infinite loop on byte: " + e;
    if (this.options.silent)
      console.error(t);
    else
      throw new Error(t);
  }
};
var y = class {
  options;
  parser;
  constructor(e) {
    this.options = e || T;
  }
  space(e) {
    return "";
  }
  code({ text: e, lang: t, escaped: n }) {
    let s = (t || "").match(m.notSpaceStart)?.[0], r = e.replace(m.endingNewline, "") + `
`;
    return s ? '<pre><code class="language-' + O(s) + '">' + (n ? r : O(r, true)) + `</code></pre>
` : "<pre><code>" + (n ? r : O(r, true)) + `</code></pre>
`;
  }
  blockquote({ tokens: e }) {
    return `<blockquote>
${this.parser.parse(e)}</blockquote>
`;
  }
  html({ text: e }) {
    return e;
  }
  def(e) {
    return "";
  }
  heading({ tokens: e, depth: t }) {
    return `<h${t}>${this.parser.parseInline(e)}</h${t}>
`;
  }
  hr(e) {
    return `<hr>
`;
  }
  list(e) {
    let t = e.ordered, n = e.start, s = "";
    for (let o = 0; o < e.items.length; o++) {
      let u = e.items[o];
      s += this.listitem(u);
    }
    let r = t ? "ol" : "ul", i = t && n !== 1 ? ' start="' + n + '"' : "";
    return "<" + r + i + `>
` + s + "</" + r + `>
`;
  }
  listitem(e) {
    return `<li>${this.parser.parse(e.tokens)}</li>
`;
  }
  checkbox({ checked: e }) {
    return "<input " + (e ? 'checked="" ' : "") + 'disabled="" type="checkbox"> ';
  }
  paragraph({ tokens: e }) {
    return `<p>${this.parser.parseInline(e)}</p>
`;
  }
  table(e) {
    let t = "", n = "";
    for (let r = 0; r < e.header.length; r++)
      n += this.tablecell(e.header[r]);
    t += this.tablerow({ text: n });
    let s = "";
    for (let r = 0; r < e.rows.length; r++) {
      let i = e.rows[r];
      n = "";
      for (let o = 0; o < i.length; o++)
        n += this.tablecell(i[o]);
      s += this.tablerow({ text: n });
    }
    return s && (s = `<tbody>${s}</tbody>`), `<table>
<thead>
` + t + `</thead>
` + s + `</table>
`;
  }
  tablerow({ text: e }) {
    return `<tr>
${e}</tr>
`;
  }
  tablecell(e) {
    let t = this.parser.parseInline(e.tokens), n = e.header ? "th" : "td";
    return (e.align ? `<${n} align="${e.align}">` : `<${n}>`) + t + `</${n}>
`;
  }
  strong({ tokens: e }) {
    return `<strong>${this.parser.parseInline(e)}</strong>`;
  }
  em({ tokens: e }) {
    return `<em>${this.parser.parseInline(e)}</em>`;
  }
  codespan({ text: e }) {
    return `<code>${O(e, true)}</code>`;
  }
  br(e) {
    return "<br>";
  }
  del({ tokens: e }) {
    return `<del>${this.parser.parseInline(e)}</del>`;
  }
  link({ href: e, title: t, tokens: n }) {
    let s = this.parser.parseInline(n), r = J(e);
    if (r === null)
      return s;
    e = r;
    let i = '<a href="' + e + '"';
    return t && (i += ' title="' + O(t) + '"'), i += ">" + s + "</a>", i;
  }
  image({ href: e, title: t, text: n, tokens: s }) {
    s && (n = this.parser.parseInline(s, this.parser.textRenderer));
    let r = J(e);
    if (r === null)
      return O(n);
    e = r;
    let i = `<img src="${e}" alt="${O(n)}"`;
    return t && (i += ` title="${O(t)}"`), i += ">", i;
  }
  text(e) {
    return "tokens" in e && e.tokens ? this.parser.parseInline(e.tokens) : "escaped" in e && e.escaped ? e.text : O(e.text);
  }
};
var L = class {
  strong({ text: e }) {
    return e;
  }
  em({ text: e }) {
    return e;
  }
  codespan({ text: e }) {
    return e;
  }
  del({ text: e }) {
    return e;
  }
  html({ text: e }) {
    return e;
  }
  text({ text: e }) {
    return e;
  }
  link({ text: e }) {
    return "" + e;
  }
  image({ text: e }) {
    return "" + e;
  }
  br() {
    return "";
  }
  checkbox({ raw: e }) {
    return e;
  }
};
var b = class l2 {
  options;
  renderer;
  textRenderer;
  constructor(e) {
    this.options = e || T, this.options.renderer = this.options.renderer || new y(), this.renderer = this.options.renderer, this.renderer.options = this.options, this.renderer.parser = this, this.textRenderer = new L();
  }
  static parse(e, t) {
    return new l2(t).parse(e);
  }
  static parseInline(e, t) {
    return new l2(t).parseInline(e);
  }
  parse(e) {
    this.renderer.parser = this;
    let t = "";
    for (let n = 0; n < e.length; n++) {
      let s = e[n];
      if (this.options.extensions?.renderers?.[s.type]) {
        let i = s, o = this.options.extensions.renderers[i.type].call({ parser: this }, i);
        if (o !== false || !["space", "hr", "heading", "code", "table", "blockquote", "list", "html", "def", "paragraph", "text"].includes(i.type)) {
          t += o || "";
          continue;
        }
      }
      let r = s;
      switch (r.type) {
        case "space": {
          t += this.renderer.space(r);
          break;
        }
        case "hr": {
          t += this.renderer.hr(r);
          break;
        }
        case "heading": {
          t += this.renderer.heading(r);
          break;
        }
        case "code": {
          t += this.renderer.code(r);
          break;
        }
        case "table": {
          t += this.renderer.table(r);
          break;
        }
        case "blockquote": {
          t += this.renderer.blockquote(r);
          break;
        }
        case "list": {
          t += this.renderer.list(r);
          break;
        }
        case "checkbox": {
          t += this.renderer.checkbox(r);
          break;
        }
        case "html": {
          t += this.renderer.html(r);
          break;
        }
        case "def": {
          t += this.renderer.def(r);
          break;
        }
        case "paragraph": {
          t += this.renderer.paragraph(r);
          break;
        }
        case "text": {
          t += this.renderer.text(r);
          break;
        }
        default: {
          let i = 'Token with "' + r.type + '" type was not found.';
          if (this.options.silent)
            return console.error(i), "";
          throw new Error(i);
        }
      }
    }
    return t;
  }
  parseInline(e, t = this.renderer) {
    this.renderer.parser = this;
    let n = "";
    for (let s = 0; s < e.length; s++) {
      let r = e[s];
      if (this.options.extensions?.renderers?.[r.type]) {
        let o = this.options.extensions.renderers[r.type].call({ parser: this }, r);
        if (o !== false || !["escape", "html", "link", "image", "strong", "em", "codespan", "br", "del", "text"].includes(r.type)) {
          n += o || "";
          continue;
        }
      }
      let i = r;
      switch (i.type) {
        case "escape": {
          n += t.text(i);
          break;
        }
        case "html": {
          n += t.html(i);
          break;
        }
        case "link": {
          n += t.link(i);
          break;
        }
        case "image": {
          n += t.image(i);
          break;
        }
        case "checkbox": {
          n += t.checkbox(i);
          break;
        }
        case "strong": {
          n += t.strong(i);
          break;
        }
        case "em": {
          n += t.em(i);
          break;
        }
        case "codespan": {
          n += t.codespan(i);
          break;
        }
        case "br": {
          n += t.br(i);
          break;
        }
        case "del": {
          n += t.del(i);
          break;
        }
        case "text": {
          n += t.text(i);
          break;
        }
        default: {
          let o = 'Token with "' + i.type + '" type was not found.';
          if (this.options.silent)
            return console.error(o), "";
          throw new Error(o);
        }
      }
    }
    return n;
  }
};
var P = class {
  options;
  block;
  constructor(e) {
    this.options = e || T;
  }
  static passThroughHooks = /* @__PURE__ */ new Set(["preprocess", "postprocess", "processAllTokens", "emStrongMask"]);
  static passThroughHooksRespectAsync = /* @__PURE__ */ new Set(["preprocess", "postprocess", "processAllTokens"]);
  preprocess(e) {
    return e;
  }
  postprocess(e) {
    return e;
  }
  processAllTokens(e) {
    return e;
  }
  emStrongMask(e) {
    return e;
  }
  provideLexer(e = this.block) {
    return e ? x.lex : x.lexInline;
  }
  provideParser(e = this.block) {
    return e ? b.parse : b.parseInline;
  }
};
var D = class {
  defaults = z();
  options = this.setOptions;
  parse = this.parseMarkdown(true);
  parseInline = this.parseMarkdown(false);
  Parser = b;
  Renderer = y;
  TextRenderer = L;
  Lexer = x;
  Tokenizer = w;
  Hooks = P;
  constructor(...e) {
    this.use(...e);
  }
  walkTokens(e, t) {
    let n = [];
    for (let s of e)
      switch (n = n.concat(t.call(this, s)), s.type) {
        case "table": {
          let r = s;
          for (let i of r.header)
            n = n.concat(this.walkTokens(i.tokens, t));
          for (let i of r.rows)
            for (let o of i)
              n = n.concat(this.walkTokens(o.tokens, t));
          break;
        }
        case "list": {
          let r = s;
          n = n.concat(this.walkTokens(r.items, t));
          break;
        }
        default: {
          let r = s;
          this.defaults.extensions?.childTokens?.[r.type] ? this.defaults.extensions.childTokens[r.type].forEach((i) => {
            let o = r[i].flat(1 / 0);
            n = n.concat(this.walkTokens(o, t));
          }) : r.tokens && (n = n.concat(this.walkTokens(r.tokens, t)));
        }
      }
    return n;
  }
  use(...e) {
    let t = this.defaults.extensions || { renderers: {}, childTokens: {} };
    return e.forEach((n) => {
      let s = { ...n };
      if (s.async = this.defaults.async || s.async || false, n.extensions && (n.extensions.forEach((r) => {
        if (!r.name)
          throw new Error("extension name required");
        if ("renderer" in r) {
          let i = t.renderers[r.name];
          i ? t.renderers[r.name] = function(...o) {
            let u = r.renderer.apply(this, o);
            return u === false && (u = i.apply(this, o)), u;
          } : t.renderers[r.name] = r.renderer;
        }
        if ("tokenizer" in r) {
          if (!r.level || r.level !== "block" && r.level !== "inline")
            throw new Error("extension level must be 'block' or 'inline'");
          let i = t[r.level];
          i ? i.unshift(r.tokenizer) : t[r.level] = [r.tokenizer], r.start && (r.level === "block" ? t.startBlock ? t.startBlock.push(r.start) : t.startBlock = [r.start] : r.level === "inline" && (t.startInline ? t.startInline.push(r.start) : t.startInline = [r.start]));
        }
        "childTokens" in r && r.childTokens && (t.childTokens[r.name] = r.childTokens);
      }), s.extensions = t), n.renderer) {
        let r = this.defaults.renderer || new y(this.defaults);
        for (let i in n.renderer) {
          if (!(i in r))
            throw new Error(`renderer '${i}' does not exist`);
          if (["options", "parser"].includes(i))
            continue;
          let o = i, u = n.renderer[o], a = r[o];
          r[o] = (...c) => {
            let p = u.apply(r, c);
            return p === false && (p = a.apply(r, c)), p || "";
          };
        }
        s.renderer = r;
      }
      if (n.tokenizer) {
        let r = this.defaults.tokenizer || new w(this.defaults);
        for (let i in n.tokenizer) {
          if (!(i in r))
            throw new Error(`tokenizer '${i}' does not exist`);
          if (["options", "rules", "lexer"].includes(i))
            continue;
          let o = i, u = n.tokenizer[o], a = r[o];
          r[o] = (...c) => {
            let p = u.apply(r, c);
            return p === false && (p = a.apply(r, c)), p;
          };
        }
        s.tokenizer = r;
      }
      if (n.hooks) {
        let r = this.defaults.hooks || new P();
        for (let i in n.hooks) {
          if (!(i in r))
            throw new Error(`hook '${i}' does not exist`);
          if (["options", "block"].includes(i))
            continue;
          let o = i, u = n.hooks[o], a = r[o];
          P.passThroughHooks.has(i) ? r[o] = (c) => {
            if (this.defaults.async && P.passThroughHooksRespectAsync.has(i))
              return (async () => {
                let k = await u.call(r, c);
                return a.call(r, k);
              })();
            let p = u.call(r, c);
            return a.call(r, p);
          } : r[o] = (...c) => {
            if (this.defaults.async)
              return (async () => {
                let k = await u.apply(r, c);
                return k === false && (k = await a.apply(r, c)), k;
              })();
            let p = u.apply(r, c);
            return p === false && (p = a.apply(r, c)), p;
          };
        }
        s.hooks = r;
      }
      if (n.walkTokens) {
        let r = this.defaults.walkTokens, i = n.walkTokens;
        s.walkTokens = function(o) {
          let u = [];
          return u.push(i.call(this, o)), r && (u = u.concat(r.call(this, o))), u;
        };
      }
      this.defaults = { ...this.defaults, ...s };
    }), this;
  }
  setOptions(e) {
    return this.defaults = { ...this.defaults, ...e }, this;
  }
  lexer(e, t) {
    return x.lex(e, t ?? this.defaults);
  }
  parser(e, t) {
    return b.parse(e, t ?? this.defaults);
  }
  parseMarkdown(e) {
    return (n, s) => {
      let r = { ...s }, i = { ...this.defaults, ...r }, o = this.onError(!!i.silent, !!i.async);
      if (this.defaults.async === true && r.async === false)
        return o(new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));
      if (typeof n > "u" || n === null)
        return o(new Error("marked(): input parameter is undefined or null"));
      if (typeof n != "string")
        return o(new Error("marked(): input parameter is of type " + Object.prototype.toString.call(n) + ", string expected"));
      if (i.hooks && (i.hooks.options = i, i.hooks.block = e), i.async)
        return (async () => {
          let u = i.hooks ? await i.hooks.preprocess(n) : n, c = await (i.hooks ? await i.hooks.provideLexer(e) : e ? x.lex : x.lexInline)(u, i), p = i.hooks ? await i.hooks.processAllTokens(c) : c;
          i.walkTokens && await Promise.all(this.walkTokens(p, i.walkTokens));
          let h = await (i.hooks ? await i.hooks.provideParser(e) : e ? b.parse : b.parseInline)(p, i);
          return i.hooks ? await i.hooks.postprocess(h) : h;
        })().catch(o);
      try {
        i.hooks && (n = i.hooks.preprocess(n));
        let a = (i.hooks ? i.hooks.provideLexer(e) : e ? x.lex : x.lexInline)(n, i);
        i.hooks && (a = i.hooks.processAllTokens(a)), i.walkTokens && this.walkTokens(a, i.walkTokens);
        let p = (i.hooks ? i.hooks.provideParser(e) : e ? b.parse : b.parseInline)(a, i);
        return i.hooks && (p = i.hooks.postprocess(p)), p;
      } catch (u) {
        return o(u);
      }
    };
  }
  onError(e, t) {
    return (n) => {
      if (n.message += `
Please report this to https://github.com/markedjs/marked.`, e) {
        let s = "<p>An error occurred:</p><pre>" + O(n.message + "", true) + "</pre>";
        return t ? Promise.resolve(s) : s;
      }
      if (t)
        return Promise.reject(n);
      throw n;
    };
  }
};
var M = new D();
function g(l3, e) {
  return M.parse(l3, e);
}
g.options = g.setOptions = function(l3) {
  return M.setOptions(l3), g.defaults = M.defaults, G(g.defaults), g;
};
g.getDefaults = z;
g.defaults = T;
g.use = function(...l3) {
  return M.use(...l3), g.defaults = M.defaults, G(g.defaults), g;
};
g.walkTokens = function(l3, e) {
  return M.walkTokens(l3, e);
};
g.parseInline = M.parseInline;
g.Parser = b;
g.parser = b.parse;
g.Renderer = y;
g.TextRenderer = L;
g.Lexer = x;
g.lexer = x.lex;
g.Tokenizer = w;
g.Hooks = P;
g.parse = g;
var jt = g.options;
var Ft = g.setOptions;
var Ut = g.use;
var Kt = g.walkTokens;
var Wt = g.parseInline;
var Jt = b.parse;
var Vt = x.lex;

// src/obsidian/exportTools.ts
function collectAllStyles() {
  const parts = [];
  for (let i = 0; i < document.styleSheets.length; i++) {
    try {
      const ss = document.styleSheets[i];
      if (!ss.cssRules)
        continue;
      const rules = Array.from(ss.cssRules, (rule) => rule.cssText + "\n").join("");
      if (rules.trim())
        parts.push(rules);
    } catch {
    }
  }
  return parts.join("\n");
}
function collectThemeVars() {
  const styles = getComputedStyle(document.body);
  const vars = [];
  for (let i = 0; i < styles.length; i++) {
    const prop = styles[i];
    if (prop.startsWith("--")) {
      vars.push(`${prop}: ${styles.getPropertyValue(prop)};`);
    }
  }
  return `:root {
${vars.join("\n")}
}`;
}
var INLINE_PROPS = [
  "color",
  "background-color",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "text-decoration",
  "text-align",
  "line-height",
  "letter-spacing",
  "word-spacing",
  "white-space",
  "word-break",
  "overflow-wrap",
  "margin-top",
  "margin-bottom",
  "margin-left",
  "margin-right",
  "padding-top",
  "padding-bottom",
  "padding-left",
  "padding-right",
  "border-top-width",
  "border-bottom-width",
  "border-left-width",
  "border-right-width",
  "border-top-color",
  "border-bottom-color",
  "border-left-color",
  "border-right-color",
  "border-top-style",
  "border-bottom-style",
  "border-left-style",
  "border-right-style",
  "border-radius",
  "display",
  "vertical-align",
  "opacity",
  "width",
  "max-width",
  "min-width",
  "height",
  "max-height",
  "min-height",
  "overflow",
  "overflow-x",
  "overflow-y",
  "text-overflow",
  "white-space",
  "list-style-type",
  "list-style-position",
  "text-indent",
  "text-transform",
  "font-variant",
  "box-shadow",
  "text-shadow",
  "background-image",
  "background-size",
  "background-position",
  "background-repeat"
];
function inlineComputedStyles(root) {
  const computed = window.getComputedStyle(root);
  const rules = [];
  for (const prop of INLINE_PROPS) {
    const value = computed.getPropertyValue(prop);
    if (value && value !== "initial" && value !== "normal" && value !== "auto") {
      rules.push(`${prop}: ${value}`);
    }
  }
  if (rules.length > 0) {
    root.setAttribute("style", rules.join("; ") + ";");
  }
  for (let i = 0; i < root.children.length; i++) {
    inlineComputedStyles(root.children[i]);
  }
}
function resolveImageFile(app, linktext, sourcePath) {
  const dest = app.metadataCache.getFirstLinkpathDest(linktext, sourcePath);
  if (dest instanceof import_obsidian6.TFile)
    return dest;
  const filename = linktext.includes("/") ? linktext.split("/").pop() : linktext;
  const imageExts = ["png", "jpg", "jpeg", "gif", "svg", "webp", "bmp", "ico"];
  const match = app.vault.getFiles().find((f) => f.name === filename && imageExts.includes(f.extension));
  return match ?? null;
}
async function renderNoteAsHtml(app, file) {
  const markdown = await app.vault.read(file);
  const container = document.createElement("div");
  container.className = "markdown-rendered";
  container.style.position = "absolute";
  container.style.left = "-9999px";
  container.style.top = "0";
  container.style.width = "800px";
  document.body.appendChild(container);
  const component = new import_obsidian6.Component();
  try {
    component.load();
    await import_obsidian6.MarkdownRenderer.render(
      app,
      markdown,
      container,
      file.path,
      component
    );
    await new Promise((r) => setTimeout(r, 150));
    inlineComputedStyles(container);
    const themeVars = collectThemeVars();
    const allStyles = collectAllStyles();
    const bodyHtml = container.innerHTML;
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${file.basename}</title>
<style>
/* \u2500\u2500 CSS \u53D8\u91CF (\u4E3B\u9898) \u2500\u2500 */
${themeVars}
</style>
<style>
/* \u2500\u2500 \u5E94\u7528\u6837\u5F0F\u8868 \u2500\u2500 */
${allStyles}
</style>
</head>
<body class="theme-dark" style="background-color: var(--background-primary, #1e1e1e); color: var(--text-normal, #dcdcdc); font-family: var(--font-text, sans-serif); padding: 40px; max-width: 800px; margin: 0 auto;">
${bodyHtml}
</body>
</html>`;
    return html;
  } finally {
    component.unload();
    container.remove();
  }
}
var CLEAN_CSS = `body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans SC",sans-serif;max-width:820px;margin:0 auto;padding:20px 24px;line-height:1.7;color:#24292e;background:#fff}h1,h2,h3,h4{color:#1a1a2e;margin-top:1.5em;margin-bottom:0.5em}h1{font-size:1.8em;border-bottom:1px solid #e1e4e8;padding-bottom:0.3em}h2{font-size:1.4em;border-bottom:1px solid #e1e4e8;padding-bottom:0.3em}h3{font-size:1.15em}h4{font-size:1em}p{margin:0.8em 0}a{color:#0969da;text-decoration:none}a:hover{text-decoration:underline}code{background:#f1f3f5;padding:0.2em 0.4em;border-radius:3px;font-size:0.88em;font-family:"Cascadia Code",Consolas,monospace;color:#d63384}pre{background:#f6f8fa;padding:16px;border-radius:6px;overflow-x:auto;line-height:1.45;border:1px solid #e1e4e8}pre code{background:none;padding:0;font-size:0.85em;color:#24292e}table{border-collapse:collapse;width:100%;margin:1em 0;font-size:0.95em}th,td{border:1px solid #d1d5da;padding:8px 12px;text-align:left}th{background:#f6f8fa;font-weight:600}tr:nth-child(even){background:#fafbfc}blockquote{border-left:4px solid #0969da;padding:0.5em 1em;margin:1em 0;color:#57606a;background:#f6f8fa;border-radius:0 4px 4px 0}blockquote strong{color:#1a1a2e}hr{border:none;border-top:1px solid #e1e4e8;margin:2em 0}img{max-width:100%;border-radius:4px}ul,ol{padding-left:1.8em}li{margin:0.3em 0}strong{color:#1a1a2e}em{color:#57606a}del{color:#cf222e;background:#ffebe9;padding:0.1em 0.3em;border-radius:2px;text-decoration:line-through}mark{background:#fff3cd;padding:0.1em 0.3em;border-radius:2px;color:#856404}.task-list-item{list-style:none;margin-left:-1.2em}.task-list-item input{margin-right:0.4em}.footnote-backref{font-size:0.85em;margin-left:0.2em}.footnotes-sep{margin:2em 0;border:none;border-top:2px solid #e1e4e8}.footnotes{font-size:0.9em;color:#57606a}.footnotes ol{padding-left:1.5em}`;
function markdownToCleanHtml(app, md, sourcePath, title) {
  let cleaned = md.replace(/==([^=]+)==/g, "<mark>$1</mark>").replace(/%%[\s\S]*?%%/g, "").replace(/ \^[a-zA-Z0-9_-]+$/gm, "").replace(/!\[\[([^\]|]+?)(?:\|[^\]]*)?\]\]/g, (_m, ref) => {
    if (!sourcePath)
      return `![](${ref})`;
    const imageFile = resolveImageFile(app, ref.trim(), sourcePath);
    return imageFile ? `![](${imageFile.path})` : `![](${ref})`;
  }).replace(/^> \[!(\w+)\][+-]?\s*(.*)$/gm, "> **$1:** $2").replace(/\[\[([^\]|#]+?)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]/g, (_m, page, alias) => alias || page).replace(/\[\[#([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, heading, alias) => alias || heading);
  const bodyHtml = g.parse(cleaned, {
    gfm: true,
    breaks: false
  });
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title || "Markdown"}</title>
<style>${CLEAN_CSS}</style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
}
async function renderNoteAsCleanHtml(app, file) {
  const md = await app.vault.read(file);
  return markdownToCleanHtml(app, md, file.path, file.basename);
}
async function captureElementAsPng(element) {
  const rect = element.getBoundingClientRect();
  const width = Math.ceil(rect.width) || 800;
  const height = Math.ceil(rect.height) || 600;
  const clone = element.cloneNode(true);
  inlineComputedStyles(clone);
  const svgNs = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNs, "svg");
  svg.setAttribute("xmlns", svgNs);
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));
  const fo = document.createElementNS(svgNs, "foreignObject");
  fo.setAttribute("width", "100%");
  fo.setAttribute("height", "100%");
  fo.appendChild(clone);
  svg.appendChild(fo);
  const svgStr = new XMLSerializer().serializeToString(svg);
  const svgBlob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = width * 2;
    canvas.height = height * 2;
    const ctx = canvas.getContext("2d");
    ctx.scale(2, 2);
    await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(url);
        resolve();
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Canvas \u622A\u56FE: SVG \u56FE\u50CF\u52A0\u8F7D\u5931\u8D25"));
      };
      img.src = url;
    });
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("Canvas \u622A\u56FE: toBlob \u5931\u8D25"));
            return;
          }
          blob.arrayBuffer().then(resolve).catch(reject);
        },
        "image/png"
      );
    });
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}
function resolveExportFile(app, outputPath, defaultName) {
  if (outputPath) {
    return (0, import_obsidian6.normalizePath)(outputPath);
  }
  return (0, import_obsidian6.normalizePath)(`${defaultName}`);
}
async function ensureFolder(app, filePath) {
  const parts = filePath.split("/");
  parts.pop();
  const dirPath = parts.join("/");
  if (!dirPath)
    return;
  const existing = app.vault.getAbstractFileByPath(dirPath);
  if (existing)
    return;
  const segments = dirPath.split("/");
  let current = "";
  for (const seg of segments) {
    current += (current ? "/" : "") + seg;
    if (!app.vault.getAbstractFileByPath(current)) {
      await app.vault.createFolder(current);
    }
  }
}
function getActiveCanvasView(app) {
  const activeLeaf = app.workspace.activeLeaf;
  if (!activeLeaf)
    return null;
  const view = activeLeaf.view;
  if (view.getViewType() !== "canvas")
    return null;
  const canvasEl = view.contentEl.querySelector(".canvas-wrapper") ?? view.contentEl;
  return { view, canvasEl };
}
async function htmlToPdf(html) {
  try {
    const electronWindow = window.electron;
    if (electronWindow?.remote) {
      const iframe = document.createElement("iframe");
      iframe.style.display = "none";
      document.body.appendChild(iframe);
      try {
        const doc = iframe.contentDocument;
        doc.open();
        doc.write(html);
        doc.close();
        await new Promise((r) => setTimeout(r, 300));
        const bw = electronWindow.remote.getCurrentWindow();
        if (bw?.webContents?.printToPDF) {
          const pdfBuffer = await bw.webContents.printToPDF({
            printBackground: true,
            preferCSSPageSize: true
          });
          return pdfBuffer.buffer;
        }
      } finally {
        iframe.remove();
      }
    }
  } catch {
  }
  throw new Error(
    "\u65E0\u6CD5\u76F4\u63A5\u751F\u6210 PDF: Electron printToPDF API \u4E0D\u53EF\u7528\u3002\u8BF7\u4F7F\u7528 ob_export_note_html \u5BFC\u51FA HTML \u540E\u624B\u52A8\u8F6C\u6362\u4E3A PDF\uFF0C\u6216\u5728 Obsidian \u4E2D\u9009\u4E2D\u7B14\u8BB0\u4F7F\u7528\u83DC\u5355 '\u5BFC\u51FA\u4E3A PDF'\u3002"
  );
}
function createExportTools(app) {
  return [
    // ═══════════════════════════════════════════════════════════════════════════
    // ob_export_note_html — 导出笔记为自包含 HTML
    // ═══════════════════════════════════════════════════════════════════════════
    {
      descriptor: {
        name: "ob_export_note_html",
        description: 'Export a note or raw Markdown to self-contained HTML. Provide EITHER "content" (raw markdown string) OR "path" (vault note path), not both. clean:true (default) = lightweight CSS (~20KB); clean:false = full Obsidian theme rendering (path mode only). returnContent:true returns the HTML string directly (no file written), ideal for pipe workflows. Images ![[img.png]] are resolved to vault-relative paths (use sourcePath in content mode to help resolution). Returns { success, source, sizeBytes, mode, path?, content?, contentReturned? }.',
        inputSchema: {
          type: "object",
          properties: {
            content: {
              type: "string",
              description: "Raw Markdown string to convert. Mutually exclusive with path \u2014 provide exactly one. Takes priority over path if both provided."
            },
            path: {
              type: "string",
              description: "Vault note path to export. Mutually exclusive with content. Defaults to active note if neither is provided."
            },
            sourcePath: {
              type: "string",
              description: "\u53EF\u9009\u3002content \u6A21\u5F0F\u4E0B\u8F85\u52A9\u89E3\u6790 ![[\u56FE\u7247]] wikilink \u7684\u6E90\u8DEF\u5F84\uFF0C\u9ED8\u8BA4 vault \u6839\u3002"
            },
            outputPath: {
              type: "string",
              description: "\u53EF\u9009\u3002\u8F93\u51FA .html \u6587\u4EF6\u8DEF\u5F84\uFF08Vault \u5185\uFF09\uFF0C\u9ED8\u8BA4 {\u7B14\u8BB0\u540D}.html\u3002returnContent \u6A21\u5F0F\u4E0B\u53EF\u9009\u3002"
            },
            clean: {
              type: "boolean",
              description: "\u53EF\u9009\uFF0C\u9ED8\u8BA4 true\u3002true=\u8F7B\u91CF HTML\uFF1Bfalse=\u5B8C\u6574 Obsidian \u4E3B\u9898\u6E32\u67D3\u3002content \u6A21\u5F0F\u5F3A\u5236\u8F7B\u91CF\u3002"
            },
            returnContent: {
              type: "boolean",
              description: "\u53EF\u9009\uFF0C\u9ED8\u8BA4 false\u3002true=\u76F4\u63A5\u8FD4\u56DE HTML \u5185\u5BB9\uFF08\u4E0D\u5199\u6587\u4EF6\uFF09\uFF0C\u9002\u5408 pipe \u6D41\u6C34\u7EBF\u3002"
            }
          }
        }
      },
      handler: async (args) => {
        const rawContent = args["content"]?.trim();
        const filePath = args["path"]?.trim();
        const clean = args["clean"] !== false;
        const returnContent = args["returnContent"] === true;
        const sourcePath = args["sourcePath"]?.trim() || "";
        if (rawContent) {
          const html2 = markdownToCleanHtml(app, rawContent, sourcePath);
          const result2 = {
            success: true,
            source: "content",
            sizeBytes: new Blob([html2]).size,
            mode: "content"
          };
          if (returnContent) {
            result2.content = html2;
            result2.contentReturned = true;
            return result2;
          }
          const outPath2 = args["outputPath"]?.trim() || "markdown-export.html";
          const normalizedOut2 = resolveExportFile(app, outPath2, "markdown-export.html");
          await ensureFolder(app, normalizedOut2);
          const existing2 = app.vault.getAbstractFileByPath(normalizedOut2);
          if (existing2 instanceof import_obsidian6.TFile) {
            await app.vault.modify(existing2, html2);
          } else {
            await app.vault.create(normalizedOut2, html2);
          }
          result2.path = normalizedOut2;
          return result2;
        }
        let file = null;
        if (filePath) {
          const f = app.vault.getAbstractFileByPath((0, import_obsidian6.normalizePath)(filePath));
          if (!(f instanceof import_obsidian6.TFile) || f.extension !== "md") {
            throw new Error(`\u672A\u627E\u5230 Markdown \u7B14\u8BB0: "${filePath}"`);
          }
          file = f;
        } else {
          file = app.workspace.getActiveFile();
          if (!file) {
            throw new Error("\u6CA1\u6709\u6D3B\u52A8\u7B14\u8BB0\u4E14\u672A\u6307\u5B9A path \u6216 content \u53C2\u6570\u3002");
          }
        }
        const html = clean ? await renderNoteAsCleanHtml(app, file) : await renderNoteAsHtml(app, file);
        const result = {
          success: true,
          source: file.path,
          sizeBytes: new Blob([html]).size,
          mode: clean ? "clean" : "full"
        };
        if (returnContent) {
          result.content = html;
          result.contentReturned = true;
          return result;
        }
        const outPath = args["outputPath"]?.trim() || `${file.basename}.html`;
        const normalizedOut = resolveExportFile(app, outPath, `${file.basename}.html`);
        await ensureFolder(app, normalizedOut);
        const existing = app.vault.getAbstractFileByPath(normalizedOut);
        if (existing instanceof import_obsidian6.TFile) {
          await app.vault.modify(existing, html);
        } else {
          await app.vault.create(normalizedOut, html);
        }
        result.path = normalizedOut;
        return result;
      }
    },
    // ═══════════════════════════════════════════════════════════════════════════
    // ob_export_canvas_image — 导出画布为 PNG 图片
    // ═══════════════════════════════════════════════════════════════════════════
    {
      descriptor: {
        name: "ob_export_canvas_image",
        description: 'Capture the currently active Canvas view as a PNG screenshot. Requires a .canvas file to be the active tab in Obsidian. Rendered at 2x resolution. Returns { success:true, path, sizeBytes, format:"image/png" }. Throws if the active tab is not a Canvas view.',
        inputSchema: {
          type: "object",
          properties: {
            outputPath: {
              type: "string",
              description: "\u53EF\u9009\u3002\u8F93\u51FA\u7684 .png \u6587\u4EF6\u8DEF\u5F84\uFF08Vault \u5185\uFF09\uFF0C\u9ED8\u8BA4\u8F93\u51FA\u5230\u6839\u76EE\u5F55\u4E0B canvas-export.png\u3002"
            }
          }
        }
      },
      handler: async (args) => {
        const canvasInfo = getActiveCanvasView(app);
        if (!canvasInfo) {
          throw new Error(
            "\u5F53\u524D\u6D3B\u52A8\u6807\u7B7E\u9875\u4E0D\u662F Canvas \u89C6\u56FE\u3002\u8BF7\u5148\u5728 Obsidian \u4E2D\u6253\u5F00 .canvas \u6587\u4EF6\u3002"
          );
        }
        const outPath = args["outputPath"]?.trim() || "canvas-export.png";
        const normalizedOut = (0, import_obsidian6.normalizePath)(outPath.endsWith(".png") ? outPath : outPath + ".png");
        const pngBuffer = await captureElementAsPng(canvasInfo.canvasEl);
        await ensureFolder(app, normalizedOut);
        const existing = app.vault.getAbstractFileByPath(normalizedOut);
        if (existing instanceof import_obsidian6.TFile) {
          await app.vault.modifyBinary(existing, pngBuffer);
        } else {
          await app.vault.createBinary(normalizedOut, pngBuffer);
        }
        return {
          success: true,
          path: normalizedOut,
          sizeBytes: pngBuffer.byteLength,
          format: "image/png"
        };
      }
    },
    // ═══════════════════════════════════════════════════════════════════════════
    // ob_export_note_pdf — 导出笔记为 PDF
    // ═══════════════════════════════════════════════════════════════════════════
    {
      descriptor: {
        name: "ob_export_note_pdf",
        description: "Export a note as PDF. Tries Electron printToPDF first; falls back to saving the rendered HTML and prompting manual conversion. Path is optional \u2014 uses the active note if omitted. Returns { success:true, path, source, sizeBytes } on success, or { success:false, reason, message, htmlPath, hint } on fallback.",
        inputSchema: {
          type: "object",
          properties: {
            path: {
              type: "string",
              description: "\u53EF\u9009\u3002\u7B14\u8BB0\u7684 Vault \u5185\u8DEF\u5F84\uFF0C\u4E0D\u4F20\u5219\u4F7F\u7528\u5F53\u524D\u6D3B\u52A8\u7B14\u8BB0\u3002"
            },
            outputPath: {
              type: "string",
              description: "\u53EF\u9009\u3002\u8F93\u51FA\u7684 .pdf \u6587\u4EF6\u8DEF\u5F84\uFF08Vault \u5185\uFF09\uFF0C\u9ED8\u8BA4\u8F93\u51FA\u5230\u6839\u76EE\u5F55\u4E0B {\u7B14\u8BB0\u540D}.pdf\u3002"
            }
          }
        }
      },
      handler: async (args) => {
        const filePath = args["path"]?.trim();
        let file = null;
        if (filePath) {
          const f = app.vault.getAbstractFileByPath((0, import_obsidian6.normalizePath)(filePath));
          if (!(f instanceof import_obsidian6.TFile) || f.extension !== "md") {
            throw new Error(`\u672A\u627E\u5230 Markdown \u7B14\u8BB0: "${filePath}"`);
          }
          file = f;
        } else {
          file = app.workspace.getActiveFile();
          if (!file) {
            throw new Error("\u6CA1\u6709\u6D3B\u52A8\u7B14\u8BB0\u4E14\u672A\u6307\u5B9A path \u53C2\u6570\u3002");
          }
        }
        const html = await renderNoteAsHtml(app, file);
        let pdfBuffer;
        try {
          pdfBuffer = await htmlToPdf(html);
        } catch (pdfError) {
          const htmlPath = (0, import_obsidian6.normalizePath)(
            `${file.basename}.export.html`
          );
          await ensureFolder(app, htmlPath);
          const existing2 = app.vault.getAbstractFileByPath(htmlPath);
          if (existing2 instanceof import_obsidian6.TFile) {
            await app.vault.modify(existing2, html);
          } else {
            await app.vault.create(htmlPath, html);
          }
          return {
            success: false,
            reason: "electron_pdf_unavailable",
            message: "Electron printToPDF API \u4E0D\u53EF\u7528\uFF0C\u5DF2\u5C06\u7B14\u8BB0\u6E32\u67D3\u4E3A HTML \u4FDD\u5B58\u3002\u8BF7\u5728 Obsidian \u4E2D\u6253\u5F00\u6B64\u6587\u4EF6\u5E76\u4F7F\u7528\u83DC\u5355 '\u5BFC\u51FA\u4E3A PDF'\uFF0C\u6216\u7528\u6D4F\u89C8\u5668\u6253\u5F00 HTML \u6587\u4EF6\u6253\u5370\u4E3A PDF\u3002",
            htmlPath,
            hint: pdfError.message
          };
        }
        const outPath = args["outputPath"]?.trim() || `${file.basename}.pdf`;
        const normalizedOut = (0, import_obsidian6.normalizePath)(
          outPath.endsWith(".pdf") ? outPath : outPath + ".pdf"
        );
        await ensureFolder(app, normalizedOut);
        const existing = app.vault.getAbstractFileByPath(normalizedOut);
        if (existing instanceof import_obsidian6.TFile) {
          await app.vault.modifyBinary(existing, pdfBuffer);
        } else {
          await app.vault.createBinary(normalizedOut, pdfBuffer);
        }
        return {
          success: true,
          path: normalizedOut,
          source: file.path,
          sizeBytes: pdfBuffer.byteLength
        };
      }
    }
  ];
}

// src/core/expr.ts
var KEYWORDS = { true: "true", false: "false", null: "null" };
function tokenize(src) {
  const toks = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/\d/.test(ch) || ch === "." && i + 1 < src.length && /\d/.test(src[i + 1])) {
      const start = i;
      while (i < src.length && /[\d.]/.test(src[i]))
        i++;
      toks.push({ kind: "number", lexeme: src.slice(start, i), value: parseFloat(src.slice(start, i)), pos: start });
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      const start = i;
      i++;
      let s = "";
      while (i < src.length && src[i] !== quote) {
        if (src[i] === "\\" && i + 1 < src.length) {
          i++;
          s += src[i];
        } else
          s += src[i];
        i++;
      }
      if (i < src.length)
        i++;
      toks.push({ kind: "string", lexeme: src.slice(start, i), value: s, pos: start });
      continue;
    }
    if (/[a-zA-Z_$]/.test(ch)) {
      const start = i;
      while (i < src.length && /[\w$]/.test(src[i]))
        i++;
      const name = src.slice(start, i);
      const kw = KEYWORDS[name];
      toks.push(kw ? { kind: kw, lexeme: name, value: name === "true" ? true : name === "false" ? false : null, pos: start } : { kind: "ident", lexeme: name, pos: start });
      continue;
    }
    const two = src.slice(i, i + 2);
    if (two === "==") {
      toks.push({ kind: "eqeq", lexeme: "==", pos: i });
      i += 2;
      continue;
    }
    if (two === "!=") {
      toks.push({ kind: "noteq", lexeme: "!=", pos: i });
      i += 2;
      continue;
    }
    if (two === ">=") {
      toks.push({ kind: "gte", lexeme: ">=", pos: i });
      i += 2;
      continue;
    }
    if (two === "<=") {
      toks.push({ kind: "lte", lexeme: "<=", pos: i });
      i += 2;
      continue;
    }
    if (two === "&&") {
      toks.push({ kind: "andand", lexeme: "&&", pos: i });
      i += 2;
      continue;
    }
    if (two === "||") {
      toks.push({ kind: "oror", lexeme: "||", pos: i });
      i += 2;
      continue;
    }
    switch (ch) {
      case ".":
        toks.push({ kind: "dot", lexeme: ".", pos: i });
        i++;
        break;
      case "(":
        toks.push({ kind: "lparen", lexeme: "(", pos: i });
        i++;
        break;
      case ")":
        toks.push({ kind: "rparen", lexeme: ")", pos: i });
        i++;
        break;
      case "[":
        toks.push({ kind: "lbracket", lexeme: "[", pos: i });
        i++;
        break;
      case "]":
        toks.push({ kind: "rbracket", lexeme: "]", pos: i });
        i++;
        break;
      case ",":
        toks.push({ kind: "comma", lexeme: ",", pos: i });
        i++;
        break;
      case "+":
        toks.push({ kind: "plus", lexeme: "+", pos: i });
        i++;
        break;
      case "-":
        toks.push({ kind: "minus", lexeme: "-", pos: i });
        i++;
        break;
      case "*":
        toks.push({ kind: "star", lexeme: "*", pos: i });
        i++;
        break;
      case "/":
        toks.push({ kind: "slash", lexeme: "/", pos: i });
        i++;
        break;
      case "%":
        toks.push({ kind: "percent", lexeme: "%", pos: i });
        i++;
        break;
      case "!":
        toks.push({ kind: "bang", lexeme: "!", pos: i });
        i++;
        break;
      case ">":
        toks.push({ kind: "gt", lexeme: ">", pos: i });
        i++;
        break;
      case "<":
        toks.push({ kind: "lt", lexeme: "<", pos: i });
        i++;
        break;
      case "?":
        toks.push({ kind: "question", lexeme: "?", pos: i });
        i++;
        break;
      case ":":
        toks.push({ kind: "colon", lexeme: ":", pos: i });
        i++;
        break;
      default:
        throw new ExprError(`Unexpected character '${ch}'`, i);
    }
  }
  toks.push({ kind: "eof", lexeme: "", pos: src.length });
  return toks;
}
var ExprError = class extends Error {
  constructor(msg, pos) {
    super(`\u8868\u8FBE\u5F0F\u9519\u8BEF @${pos}: ${msg}`);
    this.pos = pos;
  }
};
var Parser = class {
  constructor(toks) {
    this.toks = toks;
  }
  i = 0;
  peek() {
    return this.toks[this.i];
  }
  advance() {
    return this.toks[this.i++];
  }
  expect(kind) {
    const t = this.advance();
    if (t.kind !== kind)
      throw new ExprError(`\u671F\u671B ${kind}\uFF0C\u5B9E\u9645 ${t.kind}("${t.lexeme}")`, t.pos);
    return t;
  }
  // expr → ternary
  expr() {
    return this.ternary();
  }
  // ternary → logic ("?" expr ":" expr)?
  ternary() {
    let node = this.logic();
    if (this.peek().kind === "question") {
      this.advance();
      const then = this.expr();
      this.expect("colon");
      const else_ = this.expr();
      node = { kind: "ternary", cond: node, then, else_ };
    }
    return node;
  }
  // logic → comparison (("&&" | "||") comparison)*
  logic() {
    let node = this.comparison();
    while (this.peek().kind === "andand" || this.peek().kind === "oror") {
      const op = this.advance().lexeme;
      node = { kind: "binary", op, left: node, right: this.comparison() };
    }
    return node;
  }
  // comparison → additive (("=="|"!="|">"|">="|"<"|"<=") additive)?
  comparison() {
    let node = this.additive();
    const opKinds = ["eqeq", "noteq", "gt", "gte", "lt", "lte"];
    if (opKinds.includes(this.peek().kind)) {
      const op = this.advance().lexeme;
      node = { kind: "binary", op, left: node, right: this.additive() };
    }
    return node;
  }
  // additive → multiplicative (("+" | "-") multiplicative)*
  additive() {
    let node = this.multiplicative();
    while (this.peek().kind === "plus" || this.peek().kind === "minus") {
      const op = this.advance().lexeme;
      node = { kind: "binary", op, left: node, right: this.multiplicative() };
    }
    return node;
  }
  // multiplicative → unary (("*" | "/" | "%") unary)*
  multiplicative() {
    let node = this.unary();
    while (this.peek().kind === "star" || this.peek().kind === "slash" || this.peek().kind === "percent") {
      const op = this.advance().lexeme;
      node = { kind: "binary", op, left: node, right: this.unary() };
    }
    return node;
  }
  // unary → ("!" | "-")? member
  unary() {
    if (this.peek().kind === "bang" || this.peek().kind === "minus") {
      const op = this.advance().lexeme;
      return { kind: "unary", op, arg: this.member() };
    }
    return this.member();
  }
  // member → primary ("." IDENT ("(" args? ")")? | "[" expr "]")*
  member() {
    let node = this.primary();
    while (true) {
      if (this.peek().kind === "dot") {
        this.advance();
        const prop = this.expect("ident");
        if (this.peek().kind === "lparen") {
          this.advance();
          const args = this.peek().kind === "rparen" ? [] : this.args();
          this.expect("rparen");
          node = { kind: "call", obj: node, method: prop.lexeme, args };
        } else {
          node = { kind: "member", obj: node, prop: prop.lexeme, opt: false };
        }
      } else if (this.peek().kind === "lbracket") {
        this.advance();
        const idx = this.expr();
        this.expect("rbracket");
        node = { kind: "index", obj: node, idx };
      } else {
        break;
      }
    }
    return node;
  }
  // primary → IDENT | NUMBER | STRING | true | false | null | "(" expr ")"
  primary() {
    const t = this.advance();
    switch (t.kind) {
      case "ident":
        return { kind: "ident", name: t.lexeme };
      case "number":
      case "string":
      case "true":
      case "false":
      case "null":
        return { kind: "literal", value: t.value };
      case "lparen": {
        const node = this.expr();
        this.expect("rparen");
        return node;
      }
      default:
        throw new ExprError(`\u610F\u5916\u7684 token: "${t.lexeme}"`, t.pos);
    }
  }
  args() {
    const args = [this.expr()];
    while (this.peek().kind === "comma") {
      this.advance();
      args.push(this.expr());
    }
    return args;
  }
};
function fieldValues(obj, field) {
  const nums = [];
  for (const item of obj) {
    const v2 = field ? item && typeof item === "object" ? item[field] : void 0 : item;
    if (typeof v2 === "number" && !isNaN(v2))
      nums.push(v2);
  }
  return nums;
}
var METHODS = {
  first(obj) {
    return Array.isArray(obj) ? obj[0] : void 0;
  },
  last(obj) {
    return Array.isArray(obj) ? obj[obj.length - 1] : void 0;
  },
  take(obj, [n]) {
    if (!Array.isArray(obj))
      return void 0;
    return obj.slice(0, Number(n));
  },
  skip(obj, [n]) {
    if (!Array.isArray(obj))
      return void 0;
    return obj.slice(Number(n));
  },
  slice(obj, [start, end]) {
    if (!Array.isArray(obj))
      return void 0;
    const a = Number(start);
    return end === void 0 ? obj.slice(a) : obj.slice(a, Number(end));
  },
  pluck(obj, [field]) {
    if (!Array.isArray(obj))
      return void 0;
    const f = String(field);
    return obj.map((item) => item && typeof item === "object" ? item[f] : void 0);
  },
  where(obj, [field, op, val]) {
    if (!Array.isArray(obj))
      return void 0;
    const f = String(field);
    return obj.filter((item) => {
      const v2 = item && typeof item === "object" ? item[f] : void 0;
      return compare(v2, String(op), val);
    });
  },
  includes(obj, args) {
    if (!Array.isArray(obj))
      return false;
    if (args.length === 1)
      return obj.includes(args[0]);
    const f = String(args[0]);
    return obj.some((item) => {
      const v2 = item && typeof item === "object" ? item[f] : void 0;
      return v2 === args[1];
    });
  },
  join(obj, [sep]) {
    if (!Array.isArray(obj))
      return String(obj);
    return obj.map(String).join(sep !== void 0 ? String(sep) : ",");
  },
  length(obj) {
    return Array.isArray(obj) ? obj.length : typeof obj === "string" ? obj.length : void 0;
  },
  concat(obj, args) {
    const left = Array.isArray(obj) ? obj : [];
    const right = args.flatMap((arg) => Array.isArray(arg) ? arg : [arg]);
    return left.concat(right);
  },
  compact(obj) {
    if (!Array.isArray(obj))
      return void 0;
    return obj.filter((item) => item !== null && item !== void 0);
  },
  uniqueBy(obj, [field]) {
    if (!Array.isArray(obj))
      return void 0;
    const seen = /* @__PURE__ */ new Set();
    const f = String(field);
    return obj.filter((item) => {
      const key = item && typeof item === "object" ? item[f] : item;
      if (seen.has(key))
        return false;
      seen.add(key);
      return true;
    });
  },
  sortBy(obj, [field, direction]) {
    if (!Array.isArray(obj))
      return void 0;
    const f = String(field);
    const multiplier = String(direction ?? "asc").toLowerCase() === "desc" ? -1 : 1;
    return [...obj].sort((left, right) => {
      const leftValue = left && typeof left === "object" ? left[f] : left;
      const rightValue = right && typeof right === "object" ? right[f] : right;
      return compareSortValues(leftValue, rightValue) * multiplier;
    });
  },
  flat(obj) {
    if (!Array.isArray(obj))
      return void 0;
    return obj.flat(1);
  },
  groupBy(obj, [field]) {
    if (!Array.isArray(obj))
      return void 0;
    const f = String(field);
    const groups = {};
    for (const item of obj) {
      const key = item && typeof item === "object" ? String(item[f] ?? "") : String(item);
      (groups[key] ??= []).push(item);
    }
    return groups;
  },
  keys(obj) {
    if (obj === null || obj === void 0)
      return [];
    return Object.keys(obj);
  },
  values(obj) {
    if (obj === null || obj === void 0)
      return [];
    return Object.values(obj);
  },
  // ── 聚合方法 ──────────────────────────────────────────────────────────
  sum(obj, [field]) {
    if (!Array.isArray(obj))
      return void 0;
    const nums = fieldValues(obj, field ? String(field) : void 0);
    return nums.reduce((a, b2) => a + b2, 0);
  },
  avg(obj, [field]) {
    if (!Array.isArray(obj))
      return void 0;
    const nums = fieldValues(obj, field ? String(field) : void 0);
    return nums.length ? nums.reduce((a, b2) => a + b2, 0) / nums.length : null;
  },
  min(obj, [field]) {
    if (!Array.isArray(obj))
      return void 0;
    const nums = fieldValues(obj, field ? String(field) : void 0);
    return nums.length ? Math.min(...nums) : null;
  },
  max(obj, [field]) {
    if (!Array.isArray(obj))
      return void 0;
    const nums = fieldValues(obj, field ? String(field) : void 0);
    return nums.length ? Math.max(...nums) : null;
  },
  // ── 字符串方法 ──────────────────────────────────────────────────────────
  replace(obj, [pat, repl]) {
    if (typeof obj !== "string")
      return obj;
    try {
      return obj.replace(new RegExp(String(pat), "g"), String(repl ?? ""));
    } catch {
      return obj.replace(String(pat), String(repl ?? ""));
    }
  },
  split(obj, [sep]) {
    if (typeof obj !== "string")
      return [];
    return obj.split(String(sep ?? ","));
  },
  trim(obj) {
    return typeof obj === "string" ? obj.trim() : obj;
  },
  toLowerCase(obj) {
    return typeof obj === "string" ? obj.toLowerCase() : obj;
  },
  toUpperCase(obj) {
    return typeof obj === "string" ? obj.toUpperCase() : obj;
  },
  format(obj, args) {
    if (typeof obj !== "string")
      return obj;
    return obj.replace(/\{(\d+)\}/g, (_2, idx) => String(args[Number(idx)] ?? ""));
  },
  // ── 数学方法 ──────────────────────────────────────────────────────────
  round(obj, [n]) {
    if (typeof obj !== "number")
      return obj;
    const decimals = n !== void 0 ? Math.round(Number(n)) : 0;
    const factor = 10 ** decimals;
    return Math.round(obj * factor) / factor;
  },
  floor(obj) {
    return typeof obj === "number" ? Math.floor(obj) : obj;
  },
  ceil(obj) {
    return typeof obj === "number" ? Math.ceil(obj) : obj;
  },
  toFixed(obj, [n]) {
    return typeof obj === "number" ? obj.toFixed(Math.round(Number(n ?? 0))) : String(obj);
  },
  abs(obj) {
    return typeof obj === "number" ? Math.abs(obj) : obj;
  }
};
function compareSortValues(left, right) {
  if (left === right)
    return 0;
  if (left === null || left === void 0)
    return 1;
  if (right === null || right === void 0)
    return -1;
  if (typeof left === "number" && typeof right === "number")
    return left - right;
  return String(left).localeCompare(String(right));
}
function compare(a, op, b2) {
  switch (op) {
    case "==":
      return a == b2;
    case "!=":
      return a != b2;
    case ">":
      return Number(a) > Number(b2);
    case ">=":
      return Number(a) >= Number(b2);
    case "<":
      return Number(a) < Number(b2);
    case "<=":
      return Number(a) <= Number(b2);
    default:
      return false;
  }
}
function isTruthy(v2) {
  if (v2 === null || v2 === void 0)
    return false;
  if (typeof v2 === "boolean")
    return v2;
  if (typeof v2 === "number")
    return v2 !== 0;
  if (typeof v2 === "string")
    return v2.length > 0;
  return true;
}
var EvalError = class extends Error {
  constructor(msg, source, pos) {
    super(`\u8868\u8FBE\u5F0F\u6C42\u503C: ${msg}
  ${source}
  ${" ".repeat(pos)}^`);
    this.source = source;
    this.pos = pos;
  }
};
function evaluate(ast, scope) {
  switch (ast.kind) {
    case "literal":
      return ast.value;
    case "ident": {
      if (ast.name === "prev")
        return scope.prev;
      if (scope.named.has(ast.name))
        return scope.named.get(ast.name);
      return void 0;
    }
    case "member": {
      const obj = evaluate(ast.obj, scope);
      if (obj == null)
        return ast.opt ? void 0 : obj;
      if (typeof obj === "object")
        return obj[ast.prop];
      return void 0;
    }
    case "index": {
      const obj = evaluate(ast.obj, scope);
      const idx = evaluate(ast.idx, scope);
      if (Array.isArray(obj) && typeof idx === "number")
        return obj[idx];
      if (obj && typeof obj === "object" && typeof idx === "string")
        return obj[idx];
      return void 0;
    }
    case "call": {
      const obj = evaluate(ast.obj, scope);
      const fn = METHODS[ast.method];
      if (!fn)
        throw new EvalError(`\u672A\u77E5\u65B9\u6CD5 ".${ast.method}()"`, "", 0);
      const args = ast.args.map((a) => evaluate(a, scope));
      return fn(obj, args);
    }
    case "unary": {
      const arg = evaluate(ast.arg, scope);
      switch (ast.op) {
        case "!":
          return !isTruthy(arg);
        case "-":
          return -Number(arg);
        default:
          return void 0;
      }
    }
    case "binary": {
      const left = evaluate(ast.left, scope);
      const right = evaluate(ast.right, scope);
      switch (ast.op) {
        case "+":
          return (Number(left) || 0) + (Number(right) || 0);
        case "-":
          return (Number(left) || 0) - (Number(right) || 0);
        case "*":
          return (Number(left) || 0) * (Number(right) || 0);
        case "/":
          return (Number(left) || 0) / (Number(right) || 0);
        case "%":
          return (Number(left) || 0) % (Number(right) || 0);
        case "==":
          return left == right;
        case "!=":
          return left != right;
        case ">":
          return Number(left) > Number(right);
        case ">=":
          return Number(left) >= Number(right);
        case "<":
          return Number(left) < Number(right);
        case "<=":
          return Number(left) <= Number(right);
        case "&&":
          return isTruthy(left) ? right : left;
        case "||":
          return isTruthy(left) ? left : right;
        default:
          return void 0;
      }
    }
    case "ternary":
      return isTruthy(evaluate(ast.cond, scope)) ? evaluate(ast.then, scope) : evaluate(ast.else_, scope);
  }
}
function evalExpr(src, scope) {
  const toks = tokenize(src);
  const parser = new Parser(toks);
  const ast = parser.expr();
  if (parser["peek"]().kind !== "eof") {
    throw new ExprError(`\u8868\u8FBE\u5F0F\u7ED3\u675F\u540E\u591A\u4F59\u7684 token: "${parser["peek"]().lexeme}"`, parser["peek"]().pos);
  }
  return evaluate(ast, scope);
}
function evalTemplateValue(tmpl, scope, options = {}) {
  const single = parseSingleTemplate(tmpl);
  if (single !== null && !options.stringify) {
    return evalExpr(single, scope);
  }
  let result = "";
  let i = 0;
  while (i < tmpl.length) {
    const dollar = tmpl.indexOf("$", i);
    if (dollar === -1) {
      result += tmpl.slice(i);
      break;
    }
    result += tmpl.slice(i, dollar);
    if (tmpl[dollar + 1] === "{") {
      const close = tmpl.indexOf("}", dollar + 2);
      if (close === -1) {
        result += "${";
        i = dollar + 2;
        continue;
      }
      const exprSrc = tmpl.slice(dollar + 2, close);
      const val = evalExpr(exprSrc, scope);
      result += val === null || val === void 0 ? "" : String(val);
      i = close + 1;
    } else {
      result += "$";
      i = dollar + 1;
    }
  }
  return result;
}
function parseSingleTemplate(tmpl) {
  const trimmed = tmpl.trim();
  if (!trimmed.startsWith("${") || !trimmed.endsWith("}"))
    return null;
  return trimmed.slice(2, -1);
}
function isTemplate(s) {
  return /\$\{.+?\}/.test(s);
}
function validateExpr(src) {
  try {
    const toks = tokenize(src);
    const parser = new Parser(toks);
    parser.expr();
    if (parser["peek"]().kind !== "eof") {
      throw new ExprError(
        `\u8868\u8FBE\u5F0F\u7ED3\u675F\u540E\u591A\u4F59\u7684 token: "${parser["peek"]().lexeme}"`,
        parser["peek"]().pos
      );
    }
    return null;
  } catch (e) {
    if (e instanceof ExprError) {
      return { message: e.message, pos: e.pos, snippet: src };
    }
    return { message: `\u89E3\u6790\u5931\u8D25: ${e.message}`, pos: 0, snippet: src };
  }
}
function validateTemplate(tmpl) {
  const issues = [];
  const re2 = /\$\{([^}]+)\}/g;
  let m2;
  while ((m2 = re2.exec(tmpl)) !== null) {
    const expr = m2[1];
    const offset = m2.index + 2;
    const issue = validateExpr(expr);
    if (issue) {
      issues.push({ ...issue, pos: issue.pos + offset, snippet: expr });
    }
  }
  return issues;
}
function resolveValue(value, scope) {
  if (typeof value === "string" && isTemplate(value)) {
    return evalTemplateValue(value, scope);
  }
  if (Array.isArray(value))
    return value.map((v2) => resolveValue(v2, scope));
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v2] of Object.entries(value)) {
      out[k] = resolveValue(v2, scope);
    }
    return out;
  }
  return value;
}

// src/core/pipeline.ts
var MAX_STEPS = 30;
var MAX_PIPE_DEPTH = 5;
var pipeDepth = 0;
async function executePipeline(steps, registry) {
  if (pipeDepth >= MAX_PIPE_DEPTH) {
    throw new Error(`pipeline: \u6700\u5927\u5D4C\u5957\u6DF1\u5EA6 ${MAX_PIPE_DEPTH}\uFF0C\u53EF\u80FD\u5B58\u5728\u95F4\u63A5\u9012\u5F52`);
  }
  if (!steps || steps.length === 0) {
    throw new Error("pipeline: \u81F3\u5C11\u9700\u8981\u4E00\u4E2A\u6B65\u9AA4");
  }
  if (steps.length > MAX_STEPS) {
    throw new Error(`pipeline: \u6700\u591A ${MAX_STEPS} \u4E2A\u6B65\u9AA4`);
  }
  pipeDepth++;
  try {
    const scope = { prev: null, named: /* @__PURE__ */ new Map() };
    const trace = [];
    let lastOutput = null;
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      const start = performance.now();
      validateStep(step, i, trace);
      if (step.when !== void 0) {
        let shouldRun;
        try {
          shouldRun = isTruthy2(evalTemplateValue(step.when, scope));
        } catch (e) {
          throw new PipelineError(
            `\u6B65\u9AA4 ${i + 1} when \u6C42\u503C\u5931\u8D25: ${e.message}`,
            trace,
            { kind: step.transform !== void 0 ? "transform" : "tool", label: step.transform ?? step.tool ?? "?", id: step.id, error: String(e) }
          );
        }
        if (!shouldRun) {
          const ms2 = Math.round(performance.now() - start);
          trace.push({
            step: i + 1,
            kind: step.transform !== void 0 ? "transform" : "tool",
            label: step.transform ?? step.tool ?? "?",
            id: step.id,
            ok: true,
            skipped: true,
            ms: ms2,
            summary: "skipped"
          });
          continue;
        }
      }
      if (step.transform !== void 0) {
        let raw2;
        try {
          raw2 = evalTemplateValue(step.transform, scope);
          if (typeof raw2 === "string") {
            try {
              raw2 = JSON.parse(raw2);
            } catch {
            }
          }
        } catch (e) {
          throw new PipelineError(
            `\u6B65\u9AA4 ${i + 1} transform \u6C42\u503C\u5931\u8D25: ${e.message}`,
            trace,
            { kind: "transform", label: step.transform, id: step.id, error: String(e) }
          );
        }
        const ms2 = Math.round(performance.now() - start);
        lastOutput = raw2;
        scope.prev = raw2;
        if (step.id)
          scope.named.set(step.id, raw2);
        trace.push({
          step: i + 1,
          kind: "transform",
          label: step.transform.length > 50 ? step.transform.slice(0, 47) + "..." : step.transform,
          id: step.id,
          ok: true,
          ms: ms2,
          summary: summarize(raw2)
        });
        continue;
      }
      if (!step.tool) {
        throw new PipelineError(
          `\u6B65\u9AA4 ${i + 1}: \u5FC5\u987B\u6307\u5B9A tool \u6216 transform`,
          trace,
          { kind: "?", label: "\u65E0 tool/transform", id: step.id }
        );
      }
      const tool = registry.resolve(step.tool);
      if (!tool) {
        throw new PipelineError(
          `\u6B65\u9AA4 ${i + 1}: \u5DE5\u5177 "${step.tool}" \u672A\u6CE8\u518C`,
          trace,
          { kind: "tool", label: step.tool, id: step.id }
        );
      }
      if (step.tool === "pipe") {
        throw new PipelineError(
          `\u6B65\u9AA4 ${i + 1}: pipe \u4E0D\u80FD\u5728 pipe \u5185\u9012\u5F52\u8C03\u7528\u81EA\u5DF1`,
          trace,
          { kind: "tool", label: step.tool, id: step.id, error: "pipe \u4E0D\u80FD\u5728 pipe \u5185\u9012\u5F52\u8C03\u7528\u81EA\u5DF1" }
        );
      }
      let resolvedParams;
      try {
        resolvedParams = resolveValue(step.params ?? {}, scope);
      } catch (e) {
        throw new PipelineError(
          `\u6B65\u9AA4 ${i + 1} "${step.tool}": \u53C2\u6570\u89E3\u6790\u5931\u8D25 \u2014 ${e.message}`,
          trace,
          { kind: "tool", label: step.tool, id: step.id, error: String(e) }
        );
      }
      let raw;
      try {
        raw = await tool.handler(resolvedParams);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        throw new PipelineError(
          `\u6B65\u9AA4 ${i + 1} "${step.tool}" \u6267\u884C\u5931\u8D25: ${msg}`,
          trace,
          { kind: "tool", label: step.tool, id: step.id, params: resolvedParams, error: msg }
        );
      }
      const ms = Math.round(performance.now() - start);
      lastOutput = raw;
      scope.prev = raw;
      if (step.id)
        scope.named.set(step.id, raw);
      trace.push({
        step: i + 1,
        kind: "tool",
        label: step.tool,
        id: step.id,
        ok: true,
        ms,
        summary: summarize(raw)
      });
    }
    return { output: lastOutput, trace };
  } finally {
    pipeDepth--;
  }
}
function validateStep(step, index, trace) {
  if (!step || typeof step !== "object" || Array.isArray(step)) {
    throw new PipelineError(
      `\u6B65\u9AA4 ${index + 1}: step \u5FC5\u987B\u662F\u5BF9\u8C61`,
      trace,
      { kind: "?", label: "\u975E\u6CD5 step", error: "step \u5FC5\u987B\u662F\u5BF9\u8C61" }
    );
  }
  const hasTool = step.tool !== void 0;
  const hasTransform = step.transform !== void 0;
  if (hasTool && hasTransform) {
    throw new PipelineError(
      `\u6B65\u9AA4 ${index + 1}: \u4E0D\u80FD\u540C\u65F6\u6307\u5B9A tool \u548C transform`,
      trace,
      { kind: "?", label: "\u975E\u6CD5 step", id: step.id, error: "\u4E0D\u80FD\u540C\u65F6\u6307\u5B9A tool \u548C transform" }
    );
  }
  if (!hasTool && !hasTransform) {
    throw new PipelineError(
      `\u6B65\u9AA4 ${index + 1}: \u5FC5\u987B\u6307\u5B9A tool \u6216 transform`,
      trace,
      { kind: "?", label: "\u65E0 tool/transform", id: step.id }
    );
  }
  if (hasTool && typeof step.tool !== "string") {
    throw new PipelineError(
      `\u6B65\u9AA4 ${index + 1}: tool \u5FC5\u987B\u662F\u5B57\u7B26\u4E32`,
      trace,
      { kind: "tool", label: String(step.tool), id: step.id, error: "tool \u5FC5\u987B\u662F\u5B57\u7B26\u4E32" }
    );
  }
  if (hasTransform && typeof step.transform !== "string") {
    throw new PipelineError(
      `\u6B65\u9AA4 ${index + 1}: transform \u5FC5\u987B\u662F\u5B57\u7B26\u4E32`,
      trace,
      { kind: "transform", label: String(step.transform), id: step.id, error: "transform \u5FC5\u987B\u662F\u5B57\u7B26\u4E32" }
    );
  }
  if (step.params !== void 0 && (!step.params || typeof step.params !== "object" || Array.isArray(step.params))) {
    throw new PipelineError(
      `\u6B65\u9AA4 ${index + 1}: params \u5FC5\u987B\u662F\u5BF9\u8C61`,
      trace,
      { kind: "tool", label: step.tool ?? "?", id: step.id, error: "params \u5FC5\u987B\u662F\u5BF9\u8C61" }
    );
  }
  if (step.when !== void 0 && typeof step.when !== "string") {
    throw new PipelineError(
      `\u6B65\u9AA4 ${index + 1}: when \u5FC5\u987B\u662F\u5B57\u7B26\u4E32`,
      trace,
      { kind: hasTransform ? "transform" : "tool", label: step.transform ?? step.tool ?? "?", id: step.id, error: "when \u5FC5\u987B\u662F\u5B57\u7B26\u4E32" }
    );
  }
  if (step.id !== void 0 && (typeof step.id !== "string" || !/^[A-Za-z_$][\w$]*$/.test(step.id))) {
    throw new PipelineError(
      `\u6B65\u9AA4 ${index + 1}: id \u5FC5\u987B\u662F\u5408\u6CD5\u6807\u8BC6\u7B26`,
      trace,
      { kind: hasTransform ? "transform" : "tool", label: step.transform ?? step.tool ?? "?", id: step.id, error: "id \u5FC5\u987B\u662F\u5408\u6CD5\u6807\u8BC6\u7B26" }
    );
  }
}
function isTruthy2(v2) {
  if (v2 === null || v2 === void 0)
    return false;
  if (typeof v2 === "boolean")
    return v2;
  if (typeof v2 === "number")
    return v2 !== 0;
  if (typeof v2 === "string")
    return v2.length > 0 && v2 !== "false" && v2 !== "0";
  return true;
}
var PipelineError = class extends Error {
  constructor(message, trace, stepCtx) {
    super(message);
    this.trace = trace;
    this.stepCtx = stepCtx;
    this.name = "PipelineError";
  }
  format() {
    const lines = [this.message, ""];
    for (const t of this.trace) {
      const status = t.ok ? "\u2713" : "\u2717";
      const prefix2 = t.kind === "transform" ? "~" : "";
      lines.push(`  ${status} [${t.step}] ${prefix2}${t.label} (${t.ms}ms) \u2192 ${t.summary}`);
    }
    const prefix = this.stepCtx.kind === "transform" ? "~" : "";
    lines.push(`  \u2717 [${this.trace.length + 1}] ${prefix}${this.stepCtx.label} \u2192 ${this.stepCtx.error || "\u5931\u8D25"}`);
    return lines.join("\n");
  }
};
function summarize(value) {
  if (value === null || value === void 0)
    return "null";
  if (Array.isArray(value))
    return `array[${value.length}]`;
  if (typeof value === "string") {
    return value.length > 60 ? `"${value.slice(0, 57)}..."` : `"${value}"`;
  }
  if (typeof value === "object") {
    const keys = Object.keys(value);
    return `{${keys.slice(0, 4).join(", ")}${keys.length > 4 ? ", ..." : ""}}`;
  }
  return String(value);
}
function validateSteps(steps, registry) {
  const issues = [];
  const knownIds = /* @__PURE__ */ new Set();
  if (!Array.isArray(steps) || steps.length === 0) {
    issues.push({ step: 0, field: "steps", message: "\u81F3\u5C11\u9700\u8981\u4E00\u4E2A\u6B65\u9AA4" });
    return issues;
  }
  if (steps.length > MAX_STEPS) {
    issues.push({ step: 0, field: "steps", message: `\u6700\u591A ${MAX_STEPS} \u4E2A\u6B65\u9AA4\uFF0C\u5F53\u524D ${steps.length}` });
  }
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    const n = i + 1;
    if (!s || typeof s !== "object" || Array.isArray(s)) {
      issues.push({ step: n, field: "_", message: "step \u5FC5\u987B\u662F\u5BF9\u8C61" });
      continue;
    }
    const hasTool = s.tool !== void 0;
    const hasTransform = s.transform !== void 0;
    if (hasTool && hasTransform) {
      issues.push({ step: n, field: "tool/transform", message: "\u4E0D\u80FD\u540C\u65F6\u6307\u5B9A tool \u548C transform" });
      continue;
    }
    if (!hasTool && !hasTransform) {
      issues.push({ step: n, field: "_", message: "\u5FC5\u987B\u6307\u5B9A tool \u6216 transform" });
      continue;
    }
    if (s.id !== void 0) {
      if (typeof s.id !== "string" || !/^[A-Za-z_$][\w$]*$/.test(s.id)) {
        issues.push({ step: n, field: "id", message: "id \u5FC5\u987B\u662F\u5408\u6CD5 JS \u6807\u8BC6\u7B26" });
      } else if (knownIds.has(s.id)) {
        issues.push({ step: n, field: "id", message: `id "${s.id}" \u5DF2\u5728\u4E0A\u4E00\u6B65\u4F7F\u7528\u8FC7` });
      } else {
        knownIds.add(s.id);
      }
    }
    if (s.when !== void 0) {
      if (typeof s.when !== "string") {
        issues.push({ step: n, field: "when", message: "when \u5FC5\u987B\u662F\u5B57\u7B26\u4E32\u8868\u8FBE\u5F0F" });
      } else {
        const err = validateExpr(s.when);
        if (err)
          issues.push({ step: n, field: "when", ...err });
      }
    }
    if (hasTransform) {
      if (typeof s.transform !== "string") {
        issues.push({ step: n, field: "transform", message: "transform \u5FC5\u987B\u662F\u5B57\u7B26\u4E32" });
      } else {
        const parsed = parseSingleTmpl(s.transform);
        if (parsed === null) {
          const tmplIssues = validateTemplate(s.transform);
          for (const ti of tmplIssues) {
            issues.push({ step: n, field: "transform", ...ti });
          }
        } else {
          const err = validateExpr(parsed);
          if (err)
            issues.push({ step: n, field: "transform", ...err });
        }
      }
    }
    if (hasTool) {
      if (typeof s.tool !== "string") {
        issues.push({ step: n, field: "tool", message: "tool \u5FC5\u987B\u662F\u5B57\u7B26\u4E32" });
      } else if (s.tool === "pipe") {
        issues.push({ step: n, field: "tool", message: "pipe \u4E0D\u80FD\u9012\u5F52\u8C03\u7528\u81EA\u5DF1" });
      } else if (!registry.resolve(s.tool)) {
        issues.push({ step: n, field: "tool", message: `\u5DE5\u5177 "${s.tool}" \u672A\u6CE8\u518C` });
      }
      if (s.params !== void 0 && s.params !== null) {
        if (typeof s.params !== "object" || Array.isArray(s.params)) {
          issues.push({ step: n, field: "params", message: "params \u5FC5\u987B\u662F\u5BF9\u8C61" });
        } else {
          for (const [k, v2] of Object.entries(s.params)) {
            if (typeof v2 === "string" && isTemplate(v2)) {
              const tmplIssues = validateTemplate(v2);
              for (const ti of tmplIssues) {
                issues.push({ step: n, field: `params.${k}`, ...ti });
              }
            }
          }
        }
      }
    }
  }
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    const n = i + 1;
    const availableIds = /* @__PURE__ */ new Set(["prev"]);
    for (let j2 = 0; j2 < i; j2++) {
      if (steps[j2].id)
        availableIds.add(steps[j2].id);
    }
    const texts = [];
    if (s.when)
      texts.push(s.when);
    if (s.transform)
      texts.push(s.transform);
    if (s.params) {
      for (const v2 of Object.values(s.params)) {
        if (typeof v2 === "string")
          texts.push(v2);
      }
    }
    for (const text of texts) {
      const re2 = /\$\{([^}]+)\}/g;
      let m2;
      while ((m2 = re2.exec(text)) !== null) {
        const refs = extractTopLevelRefs(m2[1]);
        for (const ref of refs) {
          if (ref === "prev")
            continue;
          if (/^\d/.test(ref))
            continue;
          if (!availableIds.has(ref) && !knownIds.has(ref)) {
            issues.push({
              step: n,
              field: "ref",
              message: `\u5F15\u7528 "\${${ref}}" \u672A\u627E\u5230: \u6B65\u9AA4 id \u672A\u5B9A\u4E49\u6216\u5B9A\u4E49\u5728\u540E\u7EED\u6B65\u9AA4`,
              snippet: m2[1]
            });
          }
        }
      }
    }
  }
  return issues;
}
function extractTopLevelRefs(expr) {
  const refs = [];
  const m2 = /^([A-Za-z_$][\w$]*)/.exec(expr.trim());
  if (m2 && !["true", "false", "null", "undefined"].includes(m2[1])) {
    refs.push(m2[1]);
  }
  return refs;
}
function parseSingleTmpl(tmpl) {
  const t = tmpl.trim();
  if (!t.startsWith("${") || !t.endsWith("}"))
    return null;
  return t.slice(2, -1);
}
function createPipelineTools(registry) {
  return [
    {
      descriptor: {
        name: "pipe",
        description: "Execute a multi-step workflow: chain tool calls and data transforms, passing results between steps without round-tripping to the LLM.\nEach step is EITHER { tool, params?, id?, when? } (call a registered tool) OR { transform, id?, when? } (pure data transform, no IO).\nUse ${expr} in params values and transform to reference previous step output: ${prev}, ${prev.field}, ${stepId.field}.\nBuilt-in methods: .first(), .last(), .take(n), .skip(n), .pluck('field'), .where('field','op',value), .join(sep), .sortBy('field','asc'|'desc'), .sum('field'), .avg('field'), .min('field'), .max('field'), .groupBy('field'), .keys(), .values(), .flat(), .compact(), .uniqueBy('field'), .replace(pat,repl), .split(sep), .trim(), .toLowerCase(), .toUpperCase(), .format(...), .round(n?), .floor(), .ceil(), .toFixed(n), .abs().\nUse pipe_list_tools to discover available tools, pipe_describe_tool to get full schema of a specific tool, pipe_validate to check a workflow before executing.\nReturns { output: last step result, trace:[{step,kind,label,ok,ms,summary}] } on success, or { error, trace, failedStep, stack } on failure. Max 30 steps, max 5 nested pipe calls.",
        inputSchema: {
          type: "object",
          properties: {
            steps: {
              type: "array",
              description: 'Ordered array of step objects. Each step has EITHER "tool" (string, registered tool name) OR "transform" (string, ${} expression), never both. Optional "id" (string, JS identifier) gives the step a name for ${id} references in later steps. Optional "when" (string, ${} boolean expression) skips the step when false. For tool steps: "params" is an object whose string values may contain ${} templates referencing prev/stepId. For transform steps: the expression result becomes the step output (e.g. "${prev.items.pluck(\'path\')}"). See the workflow-pipe skill for full syntax reference.',
              items: { type: "object" }
            }
          },
          required: ["steps"]
        }
      },
      handler: async (args) => {
        let steps = args["steps"];
        if (typeof steps === "string") {
          try {
            steps = JSON.parse(steps);
          } catch {
          }
        }
        if (!Array.isArray(steps) || steps.length === 0) {
          throw new Error("pipe: steps \u5FC5\u987B\u662F\u975E\u7A7A\u6570\u7EC4\uFF08\u6216\u5408\u6CD5\u7684 JSON \u6570\u7EC4\u5B57\u7B26\u4E32\uFF09");
        }
        try {
          return await executePipeline(steps, registry);
        } catch (e) {
          if (e instanceof PipelineError) {
            return {
              error: e.message,
              trace: e.trace,
              failedStep: e.stepCtx,
              stack: e.format()
            };
          }
          throw e;
        }
      }
    },
    {
      descriptor: {
        name: "pipe_list_tools",
        description: 'List all tools available for use in pipe workflows. Includes internal/atomic tools not directly exposed as MCP tools. Returns only name+source+description summaries. Use pipe_describe_tool to get the full inputSchema for a specific tool. Filter by query (matches name, source, or description) and/or source (e.g. "obsidian/vault", "adapter/dataview"). Returns { count, tools:[{name, source, description}] }.',
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Optional filter string. Matches against tool name, source label, or description (case-insensitive)."
            },
            source: {
              type: "string",
              description: 'Optional exact source filter, e.g. "obsidian/vault", "adapter/dataview", "obsidian/agent-safe", "core/pipeline".'
            },
            limit: {
              type: "integer",
              description: "Max results. Default 50, max 200.",
              default: 50
            }
          }
        }
      },
      handler: async (args) => {
        const query = String(args["query"] ?? "").trim().toLowerCase();
        const source = String(args["source"] ?? "").trim();
        const limit = Math.max(
          1,
          Math.min(Number(args["limit"] ?? 50) || 50, 200)
        );
        const tools = registry.listRegistered().filter((tool) => tool.descriptor.name !== "pipe").filter((tool) => source ? tool.source === source : true).filter((tool) => {
          if (!query)
            return true;
          return tool.descriptor.name.toLowerCase().includes(query) || tool.source.toLowerCase().includes(query) || tool.descriptor.description.toLowerCase().includes(query);
        }).sort((left, right) => left.descriptor.name.localeCompare(right.descriptor.name)).slice(0, limit).map((tool) => ({
          name: tool.descriptor.name,
          source: tool.source,
          description: tool.descriptor.description
        }));
        return { count: tools.length, tools };
      }
    },
    {
      descriptor: {
        name: "pipe_describe_tool",
        description: "Get the full descriptor (name, source, description, inputSchema, annotations) for a single tool. Use this before writing a pipe workflow to check a tool's exact parameter names, types, required fields, and defaults. Essential for internal/atomic tools that are not directly exposed as MCP tools. Returns { name, source, description, inputSchema, annotations? } or throws if the tool name is not found.",
        inputSchema: {
          type: "object",
          properties: {
            name: {
              type: "string",
              description: "Exact tool name (case-sensitive). Use pipe_list_tools to discover available names."
            }
          },
          required: ["name"]
        }
      },
      handler: async (args) => {
        const name = String(args["name"] ?? "").trim();
        if (!name)
          throw new Error("name is required.");
        const tool = registry.resolve(name);
        if (!tool)
          throw new Error(`Tool not found: "${name}"`);
        return {
          name: tool.descriptor.name,
          source: tool.source,
          description: tool.descriptor.description,
          inputSchema: tool.descriptor.inputSchema,
          annotations: tool.descriptor.annotations
        };
      }
    },
    {
      descriptor: {
        name: "pipe_validate",
        description: "Validate a pipe workflow definition WITHOUT executing any tools. Safe dry-run checker.\nChecks: step structure (tool vs transform mutual exclusivity), tool existence, expression syntax, id validity (JS identifier format, no duplicates), reference resolution (${id} targets exist and are defined before use), step count limits (max 30).\nReturns { valid:boolean, issues:[{step, field, message, pos?, snippet?}] }. Use before executing a pipe to catch errors early.",
        inputSchema: {
          type: "object",
          properties: {
            steps: {
              type: "array",
              description: "Step array to validate. Same format as pipe's steps. Also accepts a JSON string."
            }
          },
          required: ["steps"]
        }
      },
      handler: async (args) => {
        let steps = args["steps"];
        if (typeof steps === "string") {
          try {
            steps = JSON.parse(steps);
          } catch {
          }
        }
        if (!Array.isArray(steps)) {
          return { valid: false, issues: [{ step: 0, field: "steps", message: "steps \u5FC5\u987B\u662F\u975E\u7A7A\u6570\u7EC4\uFF08\u6216\u5408\u6CD5\u7684 JSON \u6570\u7EC4\u5B57\u7B26\u4E32\uFF09" }], summary: "\u53C2\u6570\u9519\u8BEF" };
        }
        const issues = validateSteps(steps, registry);
        return {
          valid: issues.length === 0,
          issues,
          summary: issues.length === 0 ? "\u6821\u9A8C\u901A\u8FC7\uFF0C\u6240\u6709\u6B65\u9AA4\u5408\u6CD5" : `\u53D1\u73B0 ${issues.length} \u4E2A\u95EE\u9898`
        };
      }
    }
  ];
}

// src/main.ts
var McpBridgePlugin = class extends import_obsidian7.Plugin {
  settings;
  httpServer;
  toolRegistry;
  auditLogger;
  graphService;
  injectionBridge;
  async onload() {
    await this.loadSettings();
    this.toolRegistry = new ToolRegistry();
    this.auditLogger = new AuditLogger(this.settings.enableAuditLog);
    this.graphService = new GraphService(this.app);
    this.httpServer = new McpHttpServer(
      this.toolRegistry,
      this.auditLogger,
      () => this.settings
    );
    this.injectionBridge = new InjectionBridge(
      this.manifest.version,
      this.toolRegistry
    );
    window["__mcpBridge__"] = this.injectionBridge;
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
    this.app.workspace.onLayoutReady(() => {
      void this.initializeRuntime();
    });
    this.addSettingTab(new McpBridgeSettingsTab(this.app, this));
    console.log("[MCPBridge] Plugin loaded.");
  }
  async onunload() {
    await this.httpServer?.stop();
    delete window["__mcpBridge__"];
    console.log("[MCPBridge] Plugin unloaded.");
  }
  async loadSettings() {
    this.settings = Object.assign(
      {},
      DEFAULT_SETTINGS,
      await this.loadData()
    );
  }
  async saveSettings() {
    await this.saveData(this.settings);
  }
  async initializeRuntime() {
    await cleanupProcessTempDir(this.app).catch((error) => {
      console.error("[MCPBridge] Failed to clean process temp directory:", error);
    });
    registerAdapters(this.app, this.toolRegistry);
    await this.graphService.buildIndex();
    this.registerGraphEvents();
    await this.httpServer?.start();
  }
  registerGraphEvents() {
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
      this.app.vault.on("delete", (file) => {
        this.graphService.removeFile(file.path);
      })
    );
    this.registerEvent(
      this.app.vault.on("rename", (file, oldPath) => {
        this.graphService.removeFile(oldPath);
        if (file instanceof import_obsidian7.TFile && file.extension === "md") {
          void this.graphService.indexFile(file).catch((error) => {
            console.error("[MCPBridge] Failed to index renamed file:", error);
          });
        }
      })
    );
  }
};
