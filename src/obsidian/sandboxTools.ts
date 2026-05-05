import vm from "node:vm";
import { McpToolDescriptor, McpToolHandler } from "../types/tool";

type ToolEntry = {
  descriptor: McpToolDescriptor;
  handler: McpToolHandler;
};

function cloneInput(value: unknown): unknown {
  if (value === undefined) return undefined;
  try {
    return structuredClone(value);
  } catch {
    return JSON.parse(JSON.stringify(value));
  }
}

function ensureSerializable(value: unknown): unknown {
  if (value === undefined) return null;
  if (value === null) return null;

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

export function createSandboxTools(): ToolEntry[] {
  return [
    {
      descriptor: {
        name: "eval_js",
        description: "Execute JavaScript in a compute-only sandbox (no file/network/process I/O). The code runs as a function body — you MUST use `return` to get a value back, otherwise the result is undefined. Pass data via the single `input` variable. Returns { result, durationMs } or { error, durationMs }.",
        inputSchema: {
          type: "object",
          properties: {
            code: {
              type: "string",
              description: "JavaScript code to execute. Runs as a function body — use `return expr;` to produce a result. Only `input`, standard built-ins (Math, JSON, Array, etc.) and ES5 are available.",
            },
            input: {
              type: "object",
              description: "The sole input variable. Access it as `input` inside `code` (e.g. `return input.items.length`). Pass all data you need in this single object.",
            },
            timeoutMs: {
              type: "integer",
              description: "执行超时毫秒数，默认 200，范围 10-2000",
              default: 200,
            },
          },
          required: ["code"],
        },
      },
      handler: async (args) => {
        const code = (args["code"] as string | undefined)?.trim();
        if (!code) {
          throw new Error("code is required.");
        }

        const timeoutMsRaw = args["timeoutMs"] as number | undefined;
        const timeoutMs = Math.max(10, Math.min(timeoutMsRaw ?? 200, 2000));
        const input = cloneInput(args["input"]);

        const sandbox: Record<string, unknown> = {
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
          Infinity,
          NaN,
        };

        const context = vm.createContext(sandbox, {
          name: "mcp-js-sandbox",
          codeGeneration: { strings: false, wasm: false },
        });

        const wrappedCode = `"use strict";(() => {${code}\n})()`;
        const script = new vm.Script(wrappedCode, {
          filename: "mcp-js-sandbox.js",
        });

        const start = Date.now();
        const result = script.runInContext(context, { timeout: timeoutMs });

        return {
          result: ensureSerializable(result),
          durationMs: Date.now() - start,
        };
      },
    },
  ];
}
