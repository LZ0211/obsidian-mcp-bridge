import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, rm, writeFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { App } from "obsidian";
import {
  McpToolDescriptor,
  McpToolDescriptorFactory,
  McpToolHandler,
} from "../types/tool";
import { McpBridgeSettings } from "../settings/defaults";

type ToolEntry = {
  descriptor: McpToolDescriptor | McpToolDescriptorFactory;
  handler: McpToolHandler;
};

const MAX_TIMEOUT_MS = 300_000;
const MIN_POWERSHELL_TIMEOUT_MS = 5_000;
const TEMP_DIR_NAME = ".mcp-bridge-temp";
const ALLOWED_LATEX_ENGINES = ["xelatex", "pdflatex", "lualatex"] as const;

interface ProcessExecutionResult {
  success: boolean;
  exitCode: number | null;
  stdout: string;
  stderr: string;
  durationMs: number;
  cwd: string;
  command: string;
  timedOut: boolean;
  stdoutTruncated: boolean;
  stderrTruncated: boolean;
  debug?: Record<string, unknown>;
}

interface LatexExecutionResult extends ProcessExecutionResult {
  pdfPath: string | null;
  logPath: string | null;
}

function getVaultBasePath(app: App): string {
  const adapter = app.vault.adapter as unknown as { basePath?: string };
  if (!adapter.basePath) {
    throw new Error("Vault base path is unavailable.");
  }
  return path.resolve(adapter.basePath);
}

export function normalizeVaultRelativePath(
  input: string | undefined,
  label: string
): string {
  const value = (input ?? "").trim().replace(/\\/g, "/");
  if (!value) return "";
  if (path.isAbsolute(value)) {
    throw new Error(`${label} must be a vault-relative path.`);
  }

  const normalized = path.posix.normalize(value);
  if (
    normalized === "." ||
    normalized === ".." ||
    normalized.startsWith("../")
  ) {
    throw new Error(`${label} must stay inside the vault.`);
  }
  return normalized;
}

export function requireExactlyOneTextInput(
  args: Record<string, unknown>,
  leftKey: string,
  rightKey: string
): string {
  const leftValue =
    typeof args[leftKey] === "string" ? (args[leftKey] as string).trim() : "";
  const rightValue =
    typeof args[rightKey] === "string" ? (args[rightKey] as string).trim() : "";

  if ((leftValue && rightValue) || (!leftValue && !rightValue)) {
    throw new Error(`Provide exactly one of "${leftKey}" or "${rightKey}".`);
  }
  return leftValue ? leftKey : rightKey;
}

export function normalizeTimeoutMs(
  value: unknown,
  defaultTimeoutMs: number
): number {
  const rawValue = typeof value === "number" ? value : defaultTimeoutMs;
  const integerValue = Math.floor(rawValue);
  if (!Number.isFinite(integerValue) || integerValue <= 0) {
    throw new Error("timeoutMs must be a positive number.");
  }
  return Math.min(integerValue, MAX_TIMEOUT_MS);
}

function normalizeStringArray(value: unknown, label: string): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error(`${label} must be an array of strings.`);
  }
  return value;
}

function resolveVaultPath(
  vaultBasePath: string,
  relativeInput: string | undefined,
  label: string
): { absolutePath: string; relativePath: string } {
  const relativePath = normalizeVaultRelativePath(relativeInput, label);
  const absolutePath = path.resolve(vaultBasePath, relativePath);
  const relativeFromVault = path.relative(vaultBasePath, absolutePath);

  if (relativeFromVault.startsWith("..") || path.isAbsolute(relativeFromVault)) {
    throw new Error(`${label} must stay inside the vault.`);
  }

  return { absolutePath, relativePath: relativePath || "." };
}

function resolveExecutionPath(
  vaultBasePath: string,
  input: string | undefined,
  label: string,
  allowOutsideVault: boolean
): { absolutePath: string; relativePath: string } {
  const value = (input ?? "").trim();
  if (!allowOutsideVault || !value || !path.isAbsolute(value)) {
    return resolveVaultPath(vaultBasePath, input, label);
  }

  return {
    absolutePath: path.resolve(value),
    relativePath: value.replace(/\\/g, "/"),
  };
}

function truncateOutput(
  buffer: Buffer,
  maxOutputBytes: number
): { text: string; truncated: boolean } {
  const limit = Math.max(1, Math.floor(maxOutputBytes));
  if (buffer.byteLength <= limit) {
    return { text: buffer.toString("utf8"), truncated: false };
  }

  return {
    text: `${buffer.subarray(0, limit).toString("utf8")}\n...[truncated ${
      buffer.byteLength - limit
    } bytes]`,
    truncated: true,
  };
}

async function runProcess(options: {
  command: string;
  args: string[];
  cwd: string;
  timeoutMs: number;
  maxOutputBytes: number;
  displayCommand?: string;
  debug?: Record<string, unknown>;
}): Promise<ProcessExecutionResult> {
  const startMs = Date.now();
  const stdoutChunks: Buffer[] = [];
  const stderrChunks: Buffer[] = [];
  let timedOut = false;

  return await new Promise((resolve, reject) => {
    const child = spawn(options.command, options.args, {
      cwd: options.cwd,
      windowsHide: true,
      shell: false,
    });

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, options.timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => stdoutChunks.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => stderrChunks.push(chunk));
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
        command:
          options.displayCommand ?? [options.command, ...options.args].join(" "),
        timedOut,
        stdoutTruncated: stdout.truncated,
        stderrTruncated: stderr.truncated,
        debug: options.debug,
      });
    });
  });
}

async function writeTempFile(
  vaultBasePath: string,
  fileName: string,
  content: string
): Promise<{ absolutePath: string; relativePath: string }> {
  const tempDir = path.resolve(vaultBasePath, TEMP_DIR_NAME);
  await mkdir(tempDir, { recursive: true });
  const absolutePath = path.resolve(tempDir, fileName);
  await writeFile(absolutePath, content, "utf8");
  return {
    absolutePath,
    relativePath: path.posix.join(TEMP_DIR_NAME, fileName),
  };
}

export function uniqueTempFileName(fileName: string): string {
  const extension = path.extname(fileName);
  const baseName = path.basename(fileName, extension);
  return `${baseName}-${randomUUID()}${extension}`;
}

/** 启动时清理超过 maxAgeMs 的临时文件，而非盲目删除整个目录 */
export async function cleanupProcessTempDir(
  app: App,
  maxAgeMs = 3_600_000 // 默认 1 小时
): Promise<void> {
  const vaultBasePath = getVaultBasePath(app);
  const tempDir = path.resolve(vaultBasePath, TEMP_DIR_NAME);
  const relativeFromVault = path.relative(vaultBasePath, tempDir);
  if (
    relativeFromVault.startsWith("..") ||
    path.isAbsolute(relativeFromVault) ||
    path.basename(tempDir) !== TEMP_DIR_NAME
  ) {
    throw new Error("Refusing to clean process temp directory outside the vault.");
  }

  const now = Date.now();
  try {
    const entries = await readdir(tempDir, { withFileTypes: true });
    let removed = 0;
    for (const entry of entries) {
      const full = path.resolve(tempDir, entry.name);
      try {
        const info = await stat(full);
        if (now - info.mtimeMs > maxAgeMs) {
          await rm(full, { recursive: true, force: true });
          removed++;
        }
      } catch {
        // 文件可能已被删除，跳过
      }
    }
    if (removed > 0) {
      console.log(`[MCPBridge] Cleaned ${removed} old temp entries`);
    }
  } catch {
    // 目录不存在，无需清理
  }
}

function toVaultRelativePath(
  vaultBasePath: string,
  absolutePath: string
): string | null {
  const relativePath = path.relative(vaultBasePath, absolutePath).replace(/\\/g, "/");
  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    return null;
  }
  return relativePath;
}

function normalizeLatexEngine(
  value: unknown,
  settings: McpBridgeSettings
): string {
  const engine =
    typeof value === "string" && value.trim()
      ? value.trim()
      : settings.defaultLatexEngine;

  if (
    !ALLOWED_LATEX_ENGINES.includes(
      engine as (typeof ALLOWED_LATEX_ENGINES)[number]
    )
  ) {
    throw new Error(`Unsupported LaTeX engine: "${engine}".`);
  }
  return engine;
}

export function wrapPowerShellUtf8Command(command: string): string {
  return [
    "$OutputEncoding = [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)",
    "[Console]::InputEncoding = [System.Text.UTF8Encoding]::new($false)",
    "chcp 65001 > $null",
    command,
  ].join("; ");
}

function resolveShellRuntime(shellSetting: string): {
  command: string;
  argsPrefix: string[];
  isPowerShell: boolean;
} {
  const normalized = shellSetting.trim().toLowerCase();
  if (normalized && normalized !== "auto") {
    const isPowerShell = /powershell|pwsh/i.test(shellSetting);
    return {
      command: shellSetting,
      argsPrefix: isPowerShell
        ? ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command"]
        : ["-c"],
      isPowerShell,
    };
  }

  if (process.platform === "win32") {
    const pwshPath = "C:\\Program Files\\PowerShell\\7\\pwsh.exe";
    const windowsPowerShellPath =
      `${process.env.SystemRoot ?? "C:\\WINDOWS"}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`;
    const command = existsSync(pwshPath)
      ? pwshPath
      : existsSync(windowsPowerShellPath)
        ? windowsPowerShellPath
        : "powershell";

    return {
      command,
      argsPrefix: ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command"],
      isPowerShell: true,
    };
  }

  return {
    command: "sh",
    argsPrefix: ["-c"],
    isPowerShell: false,
  };
}

async function runScriptTool(options: {
  app: App;
  settings: McpBridgeSettings;
  args: Record<string, unknown>;
  enabled: boolean;
  allowOutsideVault: boolean;
  disabledMessage: string;
  command: string;
  inlineFileName: string;
}): Promise<ProcessExecutionResult> {
  if (!options.enabled) {
    throw new Error(options.disabledMessage);
  }

  const inputKey = requireExactlyOneTextInput(options.args, "code", "path");
  const vaultBasePath = getVaultBasePath(options.app);
  const cwd = resolveExecutionPath(
    vaultBasePath,
    options.args["cwd"] as string | undefined,
    "cwd",
    options.allowOutsideVault
  );
  const timeoutMs = normalizeTimeoutMs(
    options.args["timeoutMs"],
    options.settings.defaultExecutionTimeoutMs
  );
  const scriptArgs = normalizeStringArray(options.args["args"], "args");
  const scriptPath =
    inputKey === "code"
      ? await writeTempFile(
          vaultBasePath,
          uniqueTempFileName(options.inlineFileName),
          options.args["code"] as string
        )
      : resolveExecutionPath(
          vaultBasePath,
          options.args["path"] as string,
          "path",
          options.allowOutsideVault
        );

  return await runProcess({
    command: options.command,
    args: [scriptPath.absolutePath, ...scriptArgs],
    cwd: cwd.absolutePath,
    timeoutMs,
    maxOutputBytes: options.settings.maxOutputBytes,
    displayCommand: `${options.command} ${scriptPath.relativePath}${
      scriptArgs.length ? ` ${scriptArgs.join(" ")}` : ""
    }`,
  });
}

async function runShellTool(
  app: App,
  settings: McpBridgeSettings,
  args: Record<string, unknown>
): Promise<ProcessExecutionResult> {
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
    args["cwd"] as string | undefined,
    "cwd",
    settings.allowShellOutsideVault
  );
  const timeoutMs = normalizeTimeoutMs(
    args["timeoutMs"],
    settings.defaultExecutionTimeoutMs
  );
  const shellRuntime = resolveShellRuntime(settings.shellCommand);
  const isPowerShell = shellRuntime.isPowerShell;
  const effectiveTimeoutMs = isPowerShell
    ? Math.max(timeoutMs, MIN_POWERSHELL_TIMEOUT_MS)
    : timeoutMs;
  const shellCommand = isPowerShell
    ? wrapPowerShellUtf8Command(command)
    : command;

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
      effectiveTimeoutMs,
    },
  });
}

async function runLatexTool(
  app: App,
  settings: McpBridgeSettings,
  args: Record<string, unknown>
): Promise<LatexExecutionResult> {
  if (!settings.enableLatexCompilation) {
    throw new Error("LaTeX compilation is disabled in settings.");
  }

  const inputKey = requireExactlyOneTextInput(args, "content", "path");
  const vaultBasePath = getVaultBasePath(app);
  const cwd = resolveExecutionPath(
    vaultBasePath,
    args["cwd"] as string | undefined,
    "cwd",
    settings.allowLatexOutsideVault
  );
  const engine = normalizeLatexEngine(args["engine"], settings);
  const timeoutMs = normalizeTimeoutMs(args["timeoutMs"], settings.defaultLatexTimeoutMs);
  const rawJobname = typeof args["jobname"] === "string" ? args["jobname"].trim() : "";
  const jobname = rawJobname
    ? rawJobname.replace(/[^\w.-]/g, "_")
    : `mcp-latex-output-${randomUUID()}`;
  const texPath =
    inputKey === "content"
      ? await writeTempFile(vaultBasePath, `${jobname}.tex`, args["content"] as string)
      : resolveExecutionPath(
          vaultBasePath,
          args["path"] as string,
          "path",
          settings.allowLatexOutsideVault
        );

  const result = await runProcess({
    command: engine,
    args: [
      "-interaction=nonstopmode",
      "-halt-on-error",
      `-jobname=${jobname}`,
      texPath.absolutePath,
    ],
    cwd: cwd.absolutePath,
    timeoutMs,
    maxOutputBytes: settings.maxOutputBytes,
    displayCommand: `${engine} -interaction=nonstopmode -halt-on-error -jobname=${jobname} ${texPath.relativePath}`,
  });

  return {
    ...result,
    pdfPath: result.success
      ? toVaultRelativePath(vaultBasePath, path.resolve(cwd.absolutePath, `${jobname}.pdf`))
      : null,
    logPath: toVaultRelativePath(
      vaultBasePath,
      path.resolve(cwd.absolutePath, `${jobname}.log`)
    ),
  };
}

function buildScriptDescriptor(options: {
  name: string;
  runtimeLabel: string;
  enabled: boolean;
  outsideVaultEnabled: boolean;
  codeLabel: string;
  pathLabel: string;
}): McpToolDescriptor {
  const pathDescription = options.outsideVaultEnabled
    ? `${options.pathLabel}；支持 vault 内相对路径或 vault 外绝对路径`
    : `${options.pathLabel}；仅支持 vault 内相对路径`;
  const cwdDescription = options.outsideVaultEnabled
    ? "工作目录；默认 vault 根目录；支持 vault 内相对路径或 vault 外绝对路径"
    : "工作目录；默认 vault 根目录；仅支持 vault 内相对路径";

  return {
    name: options.name,
    description: `${options.runtimeLabel}。必须提供 code 或 path 参数之一（互斥，不能同时传）。` +
      `内联 code 写入 vault 临时文件后执行；path 则直接执行已有脚本。` +
      `高风险本机执行工具，默认禁用。当前${options.enabled ? "已启用" : "已禁用"}；` +
      `vault 外路径当前${options.outsideVaultEnabled ? "允许" : "不允许"}。`,
    inputSchema: {
      type: "object",
      properties: {
        code: {
          type: "string",
          description: `${options.codeLabel}。与 path 互斥，只能提供一个。内联代码写入临时文件后执行。`,
        },
        path: { type: "string", description: pathDescription },
        args: {
          type: "array",
          description: "Optional command-line arguments passed to the script (string array).",
          items: { type: "string" },
        },
        cwd: { type: "string", description: cwdDescription },
        timeoutMs: { type: "integer", description: "Execution timeout in milliseconds. Default from settings, max 300000 (5 min)." },
      },
    },
  };
}

function buildShellDescriptor(settings: McpBridgeSettings): McpToolDescriptor {
  const outsideVaultEnabled = settings.allowShellOutsideVault;
  return {
    name: "run_shell",
    description: `执行一条本机 Shell 命令（会启动子进程，非交互式）。` +
      `Windows 自动包装为 UTF-8 PowerShell；macOS/Linux 用 sh -c。` +
      `高风险工具，默认禁用。当前${settings.enableShellExecution ? "已启用" : "已禁用"}；` +
      `vault 外路径当前${outsideVaultEnabled ? "允许" : "不允许"}。`,
    inputSchema: {
      type: "object",
      properties: {
        command: { type: "string", description: "Single shell command to execute. Required. On Windows this is automatically UTF-8 wrapped for PowerShell." },
        cwd: {
          type: "string",
          description: outsideVaultEnabled
            ? "工作目录；默认 vault 根目录；支持 vault 内相对路径或 vault 外绝对路径"
            : "工作目录；默认 vault 根目录；仅支持 vault 内相对路径",
        },
        timeoutMs: { type: "integer", description: "Execution timeout in milliseconds. Default from settings, max 300000 (5 min)." },
      },
      required: ["command"],
    },
  };
}

function buildLatexDescriptor(settings: McpBridgeSettings): McpToolDescriptor {
  const outsideVaultEnabled = settings.allowLatexOutsideVault;
  return {
    name: "compile_latex_pdf",
    description: `调用本机 LaTeX 引擎将 .tex 编译为 PDF。必须提供 content 或 path 参数之一（互斥，不能同时传）。` +
      `内联 content 写入临时文件后编译；path 则直接编译已有 .tex 文件。` +
      `高风险外部进程工具，默认禁用。当前${settings.enableLatexCompilation ? "已启用" : "已禁用"}；` +
      `vault 外路径当前${outsideVaultEnabled ? "允许" : "不允许"}。`,
    inputSchema: {
      type: "object",
      properties: {
        content: {
          type: "string",
          description: "LaTeX document source. Mutually exclusive with path — provide exactly one. Inline content is written to a temp file before compilation.",
        },
        path: {
          type: "string",
          description: outsideVaultEnabled
            ? ".tex 文件路径；支持 vault 内相对路径或 vault 外绝对路径"
            : ".tex 文件路径；仅支持 vault 内相对路径",
        },
        cwd: {
          type: "string",
          description: outsideVaultEnabled
            ? "工作目录；默认 vault 根目录；支持 vault 内相对路径或 vault 外绝对路径"
            : "工作目录；默认 vault 根目录；仅支持 vault 内相对路径",
        },
        engine: { type: "string", description: "LaTeX engine: xelatex (recommended for Unicode), pdflatex, or lualatex. Default from settings." },
        jobname: { type: "string", description: "Output PDF jobname without extension. Default: auto-generated UUID-based name." },
        timeoutMs: { type: "integer", description: "Compilation timeout in milliseconds. Default from settings, max 300000 (5 min)." },
      },
    },
  };
}

export function createProcessTools(
  app: App,
  getSettings: () => McpBridgeSettings
): ToolEntry[] {
  return [
    {
      descriptor: () =>
        buildScriptDescriptor({
          name: "run_python",
          runtimeLabel: "执行 Python 代码或脚本文件",
          enabled: getSettings().enablePythonExecution,
          outsideVaultEnabled: getSettings().allowPythonOutsideVault,
          codeLabel: "要执行的 Python 代码",
          pathLabel: "Python 脚本路径",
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
          inlineFileName: "inline.py",
        });
      },
    },
    {
      descriptor: () =>
        buildScriptDescriptor({
          name: "run_javascript",
          runtimeLabel: "使用 Node.js 执行 JavaScript 代码或脚本文件",
          enabled: getSettings().enableJavaScriptExecution,
          outsideVaultEnabled: getSettings().allowJavaScriptOutsideVault,
          codeLabel: "要执行的 JavaScript 代码",
          pathLabel: "JavaScript 脚本路径",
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
          inlineFileName: "inline.js",
        });
      },
    },
    {
      descriptor: () => buildShellDescriptor(getSettings()),
      handler: async (args) => await runShellTool(app, getSettings(), args),
    },
    {
      descriptor: () => buildLatexDescriptor(getSettings()),
      handler: async (args) => await runLatexTool(app, getSettings(), args),
    },
  ];
}
