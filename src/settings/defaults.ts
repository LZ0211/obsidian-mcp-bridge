import type { RemoteRagSettings } from "../remoteRag/types";

// ─── 插件设置默认值 ───────────────────────────────────────────────────────────

export interface McpBridgeSettings {
  /** 监听端口 */
  port: number;
  /** 是否启用审计日志 */
  enableAuditLog: boolean;
  /** 允许写操作的文件夹白名单，空数组代表全部允许 */
  writableFolders: string[];
  /** 是否允许执行 Obsidian 命令 */
  allowCommandExecution: boolean;
  /** 是否允许执行 Python 脚本 */
  enablePythonExecution: boolean;
  /** 是否允许 Python 在 vault 外执行 */
  allowPythonOutsideVault: boolean;
  /** 是否允许执行 JavaScript 脚本 */
  enableJavaScriptExecution: boolean;
  /** 是否允许 JavaScript 在 vault 外执行 */
  allowJavaScriptOutsideVault: boolean;
  /** 是否允许执行 Shell 命令 */
  enableShellExecution: boolean;
  /** 是否允许 Shell 在 vault 外执行 */
  allowShellOutsideVault: boolean;
  /** 是否允许 LaTeX 编译 PDF */
  enableLatexCompilation: boolean;
  /** 是否允许 LaTeX 在 vault 外执行 */
  allowLatexOutsideVault: boolean;
  /** Python 解释器命令 */
  pythonCommand: string;
  /** Node.js 解释器命令 */
  nodeCommand: string;
  /** Shell 命令 */
  shellCommand: string;
  /** 默认 LaTeX 引擎 */
  defaultLatexEngine: string;
  /** 普通执行工具默认超时 */
  defaultExecutionTimeoutMs: number;
  /** LaTeX 编译默认超时 */
  defaultLatexTimeoutMs: number;
  /** stdout/stderr 最大保留字节数 */
  maxOutputBytes: number;
  /** 是否在设置中显示开发者模式 */
  developerMode: boolean;
  /** 远程 RAG 配置 */
  remoteRag: RemoteRagSettings;
}

export const DEFAULT_SETTINGS: McpBridgeSettings = {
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
  defaultExecutionTimeoutMs: 30_000,
  defaultLatexTimeoutMs: 60_000,
  maxOutputBytes: 65_536,
  developerMode: false,
  remoteRag: {
    enabled: false,
    timeoutMs: 8000,
    providers: [],
  },
};
