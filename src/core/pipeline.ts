// ─── MCP 工作流引擎 ──────────────────────────────────────────────────────────
//
// LLM 的角色从「搬运数据」转变为「写脚本」：
//   一次调 pipe 定义工作流 → 引擎在服务端执行全流程 → 只返回最终结果。
//   中间步骤的输出在工具间直接传递，不经过 LLM 上下文。
//
// 两种步骤类型：
//   { tool: "...", params: {...}, id?: "..." }   — 调用已注册工具
//   { transform: "${expr}", id?: "..." }          — 纯数据变形（轻量脚本，无 IO）
//
// 表达式语法（JS-like，嵌入在 params/transform 的 ${} 中）：
//   ${prev}              上一步完整结果
//   ${prev.path}         属性访问
//   ${results[0]}        数组索引
//   ${results.first()}   内置方法: first, last, take(n), skip(n),
//   ${arr.join(", ")}             slice(s,e), pluck(f), where(f,op,v),
//                                 includes(v|f,v), join(sep), concat(arr),
//                                 compact(), uniqueBy(f), sortBy(f,dir),
//                                 flat(), groupBy(f), keys(), values(),
//                                 sum(f), avg(f), min(f), max(f),
//                                 replace(pat,repl), split(sep), trim(),
//                                 toLowerCase(), toUpperCase(), format(...)
//                                 round(n?), floor(), ceil(), toFixed(n), abs()
//   ${a + b}, ${a * b}    算术: + - * / %
//   ${a > 0.8 && b}      逻辑/比较运算符
//   ${ok ? yes : no}     三元
//   "/path/${name}.html" 模板字符串混合字面量

import { ToolRegistry } from "./toolRegistry";
import { resolveValue, evalTemplateValue, EvalScope, validateTemplate, validateExpr, isTemplate } from "./expr";
import { McpToolDescriptor, McpToolHandler } from "../types/tool";

// ── 类型 ──────────────────────────────────────────────────────────────────────

export interface PipelineStep {
  /** 已注册工具名（tool 步骤） */
  tool?: string;
  /** 参数；字符串值可含 ${expr} 模板语法（tool 步骤） */
  params?: Record<string, unknown>;
  /** 纯数据变形表达式（transform 步骤）。求值结果作为本步骤输出。 */
  transform?: string;
  /** 条件表达式；为假时跳过本步骤 */
  when?: string;
  /** 别名，供后续步骤通过 ${alias} 引用 */
  id?: string;
}

export interface PipelineTrace {
  step: number;
  /** "tool" | "transform" */
  kind: string;
  label: string;
  id?: string;
  ok: boolean;
  skipped?: boolean;
  ms: number;
  summary: string;
  error?: string;
}

export interface PipelineResult {
  output: unknown;
  trace: PipelineTrace[];
}

// ── 执行引擎 ──────────────────────────────────────────────────────────────────

const MAX_STEPS = 30;
const MAX_PIPE_DEPTH = 5;
let pipeDepth = 0;

export async function executePipeline(
  steps: PipelineStep[],
  registry: ToolRegistry
): Promise<PipelineResult> {
  if (pipeDepth >= MAX_PIPE_DEPTH) {
    throw new Error(`pipeline: 最大嵌套深度 ${MAX_PIPE_DEPTH}，可能存在间接递归`);
  }

  if (!steps || steps.length === 0) {
    throw new Error("pipeline: 至少需要一个步骤");
  }
  if (steps.length > MAX_STEPS) {
    throw new Error(`pipeline: 最多 ${MAX_STEPS} 个步骤`);
  }

  pipeDepth++;
  try {
    const scope: EvalScope = { prev: null, named: new Map() };
    const trace: PipelineTrace[] = [];
    let lastOutput: unknown = null;

    for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const start = performance.now();
    validateStep(step, i, trace);

    if (step.when !== undefined) {
      let shouldRun: boolean;
      try {
        shouldRun = isTruthy(evalTemplateValue(step.when, scope));
      } catch (e) {
        throw new PipelineError(
          `步骤 ${i + 1} when 求值失败: ${(e as Error).message}`,
          trace,
          { kind: step.transform !== undefined ? "transform" : "tool", label: step.transform ?? step.tool ?? "?", id: step.id, error: String(e) }
        );
      }

      if (!shouldRun) {
        const ms = Math.round(performance.now() - start);
        trace.push({
          step: i + 1,
          kind: step.transform !== undefined ? "transform" : "tool",
          label: step.transform ?? step.tool ?? "?",
          id: step.id,
          ok: true,
          skipped: true,
          ms,
          summary: "skipped",
        });
        continue;
      }
    }

    // ── 判断步骤类型 ──────────────────────────────────────────────────────
    if (step.transform !== undefined) {
      // transform 步骤：纯表达式求值，无 IO
      let raw: unknown;
      try {
        raw = evalTemplateValue(step.transform, scope);
        // 尝试解析为 JSON（数字/布尔/对象）
        if (typeof raw === "string") {
          try { raw = JSON.parse(raw); } catch { /* 保持字符串 */ }
        }
      } catch (e) {
        throw new PipelineError(
          `步骤 ${i + 1} transform 求值失败: ${(e as Error).message}`,
          trace,
          { kind: "transform", label: step.transform, id: step.id, error: String(e) }
        );
      }
      const ms = Math.round(performance.now() - start);
      lastOutput = raw;
      scope.prev = raw;
      if (step.id) scope.named.set(step.id, raw);

      trace.push({
        step: i + 1, kind: "transform",
        label: step.transform.length > 50 ? step.transform.slice(0, 47) + "..." : step.transform,
        id: step.id, ok: true, ms, summary: summarize(raw),
      });
      continue;
    }

    if (!step.tool) {
      throw new PipelineError(
        `步骤 ${i + 1}: 必须指定 tool 或 transform`,
        trace,
        { kind: "?", label: "无 tool/transform", id: step.id }
      );
    }

    // ── tool 步骤 ─────────────────────────────────────────────────────────
    const tool = registry.resolve(step.tool);
    if (!tool) {
      throw new PipelineError(
        `步骤 ${i + 1}: 工具 "${step.tool}" 未注册`,
        trace,
        { kind: "tool", label: step.tool, id: step.id }
      );
    }
    if (step.tool === "pipe") {
      throw new PipelineError(
        `步骤 ${i + 1}: pipe 不能在 pipe 内递归调用自己`,
        trace,
        { kind: "tool", label: step.tool, id: step.id, error: "pipe 不能在 pipe 内递归调用自己" }
      );
    }

    let resolvedParams: Record<string, unknown>;
    try {
      resolvedParams = resolveValue(step.params ?? {}, scope) as Record<string, unknown>;
    } catch (e) {
      throw new PipelineError(
        `步骤 ${i + 1} "${step.tool}": 参数解析失败 — ${(e as Error).message}`,
        trace,
        { kind: "tool", label: step.tool, id: step.id, error: String(e) }
      );
    }

    let raw: unknown;
    try {
      raw = await tool.handler(resolvedParams);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      throw new PipelineError(
        `步骤 ${i + 1} "${step.tool}" 执行失败: ${msg}`,
        trace,
        { kind: "tool", label: step.tool, id: step.id, params: resolvedParams, error: msg }
      );
    }
    const ms = Math.round(performance.now() - start);

    lastOutput = raw;
    scope.prev = raw;
    if (step.id) scope.named.set(step.id, raw);

    trace.push({
      step: i + 1, kind: "tool", label: step.tool,
      id: step.id, ok: true, ms, summary: summarize(raw),
    });
  }

    return { output: lastOutput, trace };
  } finally {
    pipeDepth--;
  }
}

function validateStep(step: PipelineStep, index: number, trace: PipelineTrace[]): void {
  if (!step || typeof step !== "object" || Array.isArray(step)) {
    throw new PipelineError(
      `步骤 ${index + 1}: step 必须是对象`,
      trace,
      { kind: "?", label: "非法 step", error: "step 必须是对象" }
    );
  }

  const hasTool = step.tool !== undefined;
  const hasTransform = step.transform !== undefined;
  if (hasTool && hasTransform) {
    throw new PipelineError(
      `步骤 ${index + 1}: 不能同时指定 tool 和 transform`,
      trace,
      { kind: "?", label: "非法 step", id: step.id, error: "不能同时指定 tool 和 transform" }
    );
  }
  if (!hasTool && !hasTransform) {
    throw new PipelineError(
      `步骤 ${index + 1}: 必须指定 tool 或 transform`,
      trace,
      { kind: "?", label: "无 tool/transform", id: step.id }
    );
  }
  if (hasTool && typeof step.tool !== "string") {
    throw new PipelineError(
      `步骤 ${index + 1}: tool 必须是字符串`,
      trace,
      { kind: "tool", label: String(step.tool), id: step.id, error: "tool 必须是字符串" }
    );
  }
  if (hasTransform && typeof step.transform !== "string") {
    throw new PipelineError(
      `步骤 ${index + 1}: transform 必须是字符串`,
      trace,
      { kind: "transform", label: String(step.transform), id: step.id, error: "transform 必须是字符串" }
    );
  }
  if (step.params !== undefined && (!step.params || typeof step.params !== "object" || Array.isArray(step.params))) {
    throw new PipelineError(
      `步骤 ${index + 1}: params 必须是对象`,
      trace,
      { kind: "tool", label: step.tool ?? "?", id: step.id, error: "params 必须是对象" }
    );
  }
  if (step.when !== undefined && typeof step.when !== "string") {
    throw new PipelineError(
      `步骤 ${index + 1}: when 必须是字符串`,
      trace,
      { kind: hasTransform ? "transform" : "tool", label: step.transform ?? step.tool ?? "?", id: step.id, error: "when 必须是字符串" }
    );
  }
  if (step.id !== undefined && (typeof step.id !== "string" || !/^[A-Za-z_$][\w$]*$/.test(step.id))) {
    throw new PipelineError(
      `步骤 ${index + 1}: id 必须是合法标识符`,
      trace,
      { kind: hasTransform ? "transform" : "tool", label: step.transform ?? step.tool ?? "?", id: step.id, error: "id 必须是合法标识符" }
    );
  }
}

function isTruthy(v: unknown): boolean {
  if (v === null || v === undefined) return false;
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  if (typeof v === "string") return v.length > 0 && v !== "false" && v !== "0";
  return true;
}

// ── 错误类型 ──────────────────────────────────────────────────────────────────

export class PipelineError extends Error {
  constructor(
    message: string,
    public trace: PipelineTrace[],
    public stepCtx: {
      kind: string;
      label: string;
      id?: string;
      params?: Record<string, unknown>;
      error?: string;
    }
  ) {
    super(message);
    this.name = "PipelineError";
  }

  format(): string {
    const lines: string[] = [this.message, ""];
    for (const t of this.trace) {
      const status = t.ok ? "✓" : "✗";
      const prefix = t.kind === "transform" ? "~" : "";
      lines.push(`  ${status} [${t.step}] ${prefix}${t.label} (${t.ms}ms) → ${t.summary}`);
    }
    const prefix = this.stepCtx.kind === "transform" ? "~" : "";
    lines.push(`  ✗ [${this.trace.length + 1}] ${prefix}${this.stepCtx.label} → ${this.stepCtx.error || "失败"}`);
    return lines.join("\n");
  }
}

// ── 摘要 ──────────────────────────────────────────────────────────────────────

function summarize(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (Array.isArray(value)) return `array[${value.length}]`;
  if (typeof value === "string") {
    return value.length > 60 ? `"${value.slice(0, 57)}..."` : `"${value}"`;
  }
  if (typeof value === "object") {
    const keys = Object.keys(value as Record<string, unknown>);
    return `{${keys.slice(0, 4).join(", ")}${keys.length > 4 ? ", ..." : ""}}`;
  }
  return String(value);
}

// ── 语法校验 ──────────────────────────────────────────────────────────────────

export interface StepIssue {
  step: number;
  field: string;
  message: string;
  pos?: number;
  snippet?: string;
}

export function validateSteps(
  steps: PipelineStep[],
  registry: ToolRegistry,
): StepIssue[] {
  const issues: StepIssue[] = [];
  const knownIds = new Set<string>();

  if (!Array.isArray(steps) || steps.length === 0) {
    issues.push({ step: 0, field: "steps", message: "至少需要一个步骤" });
    return issues;
  }
  if (steps.length > MAX_STEPS) {
    issues.push({ step: 0, field: "steps", message: `最多 ${MAX_STEPS} 个步骤，当前 ${steps.length}` });
  }

  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    const n = i + 1;
    if (!s || typeof s !== "object" || Array.isArray(s)) {
      issues.push({ step: n, field: "_", message: "step 必须是对象" });
      continue;
    }

    const hasTool = s.tool !== undefined;
    const hasTransform = s.transform !== undefined;

    if (hasTool && hasTransform) {
      issues.push({ step: n, field: "tool/transform", message: "不能同时指定 tool 和 transform" });
      continue;
    }
    if (!hasTool && !hasTransform) {
      issues.push({ step: n, field: "_", message: "必须指定 tool 或 transform" });
      continue;
    }

    // id 校验
    if (s.id !== undefined) {
      if (typeof s.id !== "string" || !/^[A-Za-z_$][\w$]*$/.test(s.id)) {
        issues.push({ step: n, field: "id", message: "id 必须是合法 JS 标识符" });
      } else if (knownIds.has(s.id)) {
        issues.push({ step: n, field: "id", message: `id "${s.id}" 已在上一步使用过` });
      } else {
        knownIds.add(s.id);
      }
    }

    // when 校验
    if (s.when !== undefined) {
      if (typeof s.when !== "string") {
        issues.push({ step: n, field: "when", message: "when 必须是字符串表达式" });
      } else {
        const err = validateExpr(s.when);
        if (err) issues.push({ step: n, field: "when", ...err });
      }
    }

    if (hasTransform) {
      // transform 表达式校验
      if (typeof s.transform !== "string") {
        issues.push({ step: n, field: "transform", message: "transform 必须是字符串" });
      } else {
        const parsed = parseSingleTmpl(s.transform!);
        if (parsed === null) {
          // 混合模板: 逐段校验
          const tmplIssues = validateTemplate(s.transform!);
          for (const ti of tmplIssues) {
            issues.push({ step: n, field: "transform", ...ti });
          }
        } else {
          const err = validateExpr(parsed);
          if (err) issues.push({ step: n, field: "transform", ...err });
        }
      }
    }

    if (hasTool) {
      if (typeof s.tool !== "string") {
        issues.push({ step: n, field: "tool", message: "tool 必须是字符串" });
      } else if (s.tool === "pipe") {
        issues.push({ step: n, field: "tool", message: "pipe 不能递归调用自己" });
      } else if (!registry.resolve(s.tool)) {
        issues.push({ step: n, field: "tool", message: `工具 "${s.tool}" 未注册` });
      }

      // params 模板校验
      if (s.params !== undefined && s.params !== null) {
        if (typeof s.params !== "object" || Array.isArray(s.params)) {
          issues.push({ step: n, field: "params", message: "params 必须是对象" });
        } else {
          for (const [k, v] of Object.entries(s.params as Record<string, unknown>)) {
            if (typeof v === "string" && isTemplate(v)) {
              const tmplIssues = validateTemplate(v);
              for (const ti of tmplIssues) {
                issues.push({ step: n, field: `params.${k}`, ...ti });
              }
            }
          }
        }
      }
    }
  }

  // 交叉步骤校验: 引用 id 检查
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    const n = i + 1;
    const availableIds = new Set(["prev"]);
    for (let j = 0; j < i; j++) {
      if (steps[j].id) availableIds.add(steps[j].id!);
    }

    const texts: string[] = [];
    if (s.when) texts.push(s.when);
    if (s.transform) texts.push(s.transform);
    if (s.params) {
      for (const v of Object.values(s.params as Record<string, unknown>)) {
        if (typeof v === "string") texts.push(v);
      }
    }

    for (const text of texts) {
      const re = /\$\{([^}]+)\}/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(text)) !== null) {
        const refs = extractTopLevelRefs(m[1]);
        for (const ref of refs) {
          if (ref === "prev") continue;
          if (/^\d/.test(ref)) continue; // number literal
          if (!availableIds.has(ref) && !knownIds.has(ref)) {
            issues.push({
              step: n,
              field: "ref",
              message: `引用 "\${${ref}}" 未找到: 步骤 id 未定义或定义在后续步骤`,
              snippet: m[1],
            });
          }
        }
      }
    }
  }

  return issues;
}

/** 提取表达式顶层标识符引用（不含属性访问） */
function extractTopLevelRefs(expr: string): string[] {
  // 简单正则提取: 匹配 \${id} 或 \${id.xxx} 中的顶层 id
  const refs: string[] = [];
  // 匹配表达式开头的标识符 (如 items, prev, search)
  const m = /^([A-Za-z_$][\w$]*)/.exec(expr.trim());
  if (m && !["true", "false", "null", "undefined"].includes(m[1])) {
    refs.push(m[1]);
  }
  return refs;
}

function parseSingleTmpl(tmpl: string): string | null {
  const t = tmpl.trim();
  if (!t.startsWith("${") || !t.endsWith("}")) return null;
  return t.slice(2, -1);
}

// ── 工具注册 ──────────────────────────────────────────────────────────────────

type ToolEntry = {
  descriptor: McpToolDescriptor;
  handler: McpToolHandler;
};

export function createPipelineTools(
  registry: ToolRegistry
): ToolEntry[] {
  return [
    {
      descriptor: {
        name: "pipe",
        description:
          "Execute a multi-step workflow: chain tool calls and data transforms, passing results between steps without round-tripping to the LLM.\n" +
          "Each step is EITHER { tool, params?, id?, when? } (call a registered tool) OR { transform, id?, when? } (pure data transform, no IO).\n" +
          "Use ${expr} in params values and transform to reference previous step output: ${prev}, ${prev.field}, ${stepId.field}.\n" +
          "Built-in methods: .first(), .last(), .take(n), .skip(n), .pluck('field'), .where('field','op',value), .join(sep), .sortBy('field','asc'|'desc'), .sum('field'), .avg('field'), .min('field'), .max('field'), .groupBy('field'), .keys(), .values(), .flat(), .compact(), .uniqueBy('field'), .replace(pat,repl), .split(sep), .trim(), .toLowerCase(), .toUpperCase(), .format(...), .round(n?), .floor(), .ceil(), .toFixed(n), .abs().\n" +
          "Use pipe_list_tools to discover available tools, pipe_describe_tool to get full schema of a specific tool, pipe_validate to check a workflow before executing.\n" +
          "Returns { output: last step result, trace:[{step,kind,label,ok,ms,summary}] } on success, or { error, trace, failedStep, stack } on failure. Max 30 steps, max 5 nested pipe calls.",
        inputSchema: {
          type: "object",
          properties: {
            steps: {
              type: "array",
              description:
                "Ordered array of step objects. Each step has EITHER \"tool\" (string, registered tool name) OR \"transform\" (string, ${} expression), never both. " +
                "Optional \"id\" (string, JS identifier) gives the step a name for ${id} references in later steps. " +
                "Optional \"when\" (string, ${} boolean expression) skips the step when false. " +
                "For tool steps: \"params\" is an object whose string values may contain ${} templates referencing prev/stepId. " +
                "For transform steps: the expression result becomes the step output (e.g. \"${prev.items.pluck('path')}\"). " +
                "See the workflow-pipe skill for full syntax reference.",
              items: { type: "object" },
            },
          },
          required: ["steps"],
        },
      },
      handler: (async (args: Record<string, unknown>) => {
        let steps = args["steps"];
        // 兼容 AI 客户端将数组序列化为 JSON 字符串的情况
        if (typeof steps === "string") {
          try { steps = JSON.parse(steps); } catch { /* fall through to error */ }
        }
        if (!Array.isArray(steps) || (steps as unknown[]).length === 0) {
          throw new Error("pipe: steps 必须是非空数组（或合法的 JSON 数组字符串）");
        }
        try {
          return await executePipeline(steps as PipelineStep[], registry);
        } catch (e) {
          if (e instanceof PipelineError) {
            return {
              error: e.message,
              trace: e.trace,
              failedStep: e.stepCtx,
              stack: e.format(),
            };
          }
          throw e;
        }
      }) as McpToolHandler,
    },
    {
      descriptor: {
        name: "pipe_list_tools",
        description:
          "List all tools available for use in pipe workflows. Includes internal/atomic tools not directly exposed as MCP tools. " +
          "Returns only name+source+description summaries. Use pipe_describe_tool to get the full inputSchema for a specific tool. " +
          "Filter by query (matches name, source, or description) and/or source (e.g. \"obsidian/vault\", \"adapter/dataview\"). " +
          "Returns { count, tools:[{name, source, description}] }.",
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Optional filter string. Matches against tool name, source label, or description (case-insensitive).",
            },
            source: {
              type: "string",
              description: "Optional exact source filter, e.g. \"obsidian/vault\", \"adapter/dataview\", \"obsidian/agent-safe\", \"core/pipeline\".",
            },
            limit: {
              type: "integer",
              description: "Max results. Default 50, max 200.",
              default: 50,
            },
          },
        },
      },
      handler: (async (args: Record<string, unknown>) => {
        const query = String(args["query"] ?? "").trim().toLowerCase();
        const source = String(args["source"] ?? "").trim();
        const limit = Math.max(
          1,
          Math.min(Number(args["limit"] ?? 50) || 50, 200)
        );

        const tools = registry
          .listRegistered()
          .filter((tool) => tool.descriptor.name !== "pipe")
          .filter((tool) => source ? tool.source === source : true)
          .filter((tool) => {
            if (!query) return true;
            return (
              tool.descriptor.name.toLowerCase().includes(query) ||
              tool.source.toLowerCase().includes(query) ||
              tool.descriptor.description.toLowerCase().includes(query)
            );
          })
          .sort((left, right) => left.descriptor.name.localeCompare(right.descriptor.name))
          .slice(0, limit)
          .map((tool) => ({
            name: tool.descriptor.name,
            source: tool.source,
            description: tool.descriptor.description,
          }));

        return { count: tools.length, tools };
      }) as McpToolHandler,
    },
    {
      descriptor: {
        name: "pipe_describe_tool",
        description:
          "Get the full descriptor (name, source, description, inputSchema, annotations) for a single tool. " +
          "Use this before writing a pipe workflow to check a tool's exact parameter names, types, required fields, and defaults. " +
          "Essential for internal/atomic tools that are not directly exposed as MCP tools. " +
          "Returns { name, source, description, inputSchema, annotations? } or throws if the tool name is not found.",
        inputSchema: {
          type: "object",
          properties: {
            name: {
              type: "string",
              description: "Exact tool name (case-sensitive). Use pipe_list_tools to discover available names.",
            },
          },
          required: ["name"],
        },
      },
      handler: (async (args: Record<string, unknown>) => {
        const name = String(args["name"] ?? "").trim();
        if (!name) throw new Error("name is required.");
        const tool = registry.resolve(name);
        if (!tool) throw new Error(`Tool not found: "${name}"`);
        return {
          name: tool.descriptor.name,
          source: tool.source,
          description: tool.descriptor.description,
          inputSchema: tool.descriptor.inputSchema,
          annotations: tool.descriptor.annotations,
        };
      }) as McpToolHandler,
    },
    {
      descriptor: {
        name: "pipe_validate",
        description:
          "Validate a pipe workflow definition WITHOUT executing any tools. Safe dry-run checker.\n" +
          "Checks: step structure (tool vs transform mutual exclusivity), tool existence, expression syntax, " +
          "id validity (JS identifier format, no duplicates), reference resolution (${id} targets exist and are defined before use), " +
          "step count limits (max 30).\n" +
          "Returns { valid:boolean, issues:[{step, field, message, pos?, snippet?}] }. " +
          "Use before executing a pipe to catch errors early.",
        inputSchema: {
          type: "object",
          properties: {
            steps: {
              type: "array",
              description: "Step array to validate. Same format as pipe's steps. Also accepts a JSON string.",
            },
          },
          required: ["steps"],
        },
      },
      handler: (async (args: Record<string, unknown>) => {
        let steps = args["steps"];
        if (typeof steps === "string") {
          try { steps = JSON.parse(steps); } catch { /* fall through */ }
        }
        if (!Array.isArray(steps)) {
          return { valid: false, issues: [{ step: 0, field: "steps", message: "steps 必须是非空数组（或合法的 JSON 数组字符串）" }], summary: "参数错误" };
        }
        const issues = validateSteps(steps as PipelineStep[], registry);
        return {
          valid: issues.length === 0,
          issues,
          summary: issues.length === 0
            ? "校验通过，所有步骤合法"
            : `发现 ${issues.length} 个问题`,
        };
      }) as McpToolHandler,
    },
  ];
}
