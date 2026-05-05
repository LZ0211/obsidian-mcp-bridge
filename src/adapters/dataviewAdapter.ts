// ─── Dataview 插件适配器 ──────────────────────────────────────────────────────

import { App } from "obsidian";
import { BasePluginAdapter } from "./base";
import { McpToolDescriptor } from "../types/tool";

interface DataviewResult<T> {
  successful: boolean;
  value: T;
  error?: string;
}

interface DataviewApiShape {
  query: (
    source: string,
    originFile?: string
  ) => Promise<DataviewResult<unknown>>;
  queryMarkdown: (
    source: string,
    originFile?: string
  ) => Promise<DataviewResult<string>>;
  page: (path: string, originFile?: string) => unknown;
  pages: (source?: string, originFile?: string) => unknown;
  evaluate: (
    expression: string,
    context?: Record<string, unknown>,
    originFile?: string
  ) => DataviewResult<unknown>;
}

export class DataviewAdapter extends BasePluginAdapter {
  readonly pluginId = "dataview";

  constructor(app: App) {
    super(app);
  }

  getCapabilities(): McpToolDescriptor[] {
    return [
      {
        name: "dataview_query",
        description:
          "Execute a Dataview DQL query against the vault. Supports LIST, TABLE, TASK, CALENDAR with FROM, WHERE, SORT, LIMIT, GROUP BY. " +
          "Examples: \"LIST FROM #tag\", \"TABLE file.ctime, file.mtime FROM \\\"folder\\\" SORT file.ctime DESC\", \"TASK FROM \\\"projects\\\"\". " +
          "Returns structured JSON (table rows/columns or list items). Use dataview_query_markdown for rendered Markdown output instead.",
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Dataview DQL 查询语句。支持 LIST/TABLE/TASK/CALENDAR 配合 FROM、WHERE、SORT、LIMIT、GROUP BY 等子句。",
            },
            originFile: {
              type: "string",
              description: "可选。解析相对路径的起始文件路径，影响 FROM 中相对路径的计算。",
            },
          },
          required: ["query"],
        },
      },
      {
        name: "dataview_query_markdown",
        description:
          "Execute a Dataview DQL query and get rendered Markdown output. Same DQL syntax as dataview_query. " +
          "Use this when you need the query result as formatted Markdown (e.g. for display or embedding in a note).",
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Dataview DQL 查询语句，与 dataview_query 相同的语法。",
            },
            originFile: {
              type: "string",
              description: "可选。解析相对路径的起始文件路径。",
            },
          },
          required: ["query"],
        },
      },
      {
        name: "dataview_get_page",
        description:
          "Get a single note's full Dataview Page object with all metadata and inline fields. " +
          "The returned object has a .file property (path, name, ext, tags, etc.) plus all frontmatter and inline Dataview fields. " +
          "Use dataview_list_page_paths if you only need matching paths without full field data.",
        inputSchema: {
          type: "object",
          properties: {
            path: {
              type: "string",
              description: "Vault 内的笔记路径，例如 \"folder/note.md\"。",
            },
            originFile: {
              type: "string",
              description: "可选。解析相对路径的起始文件路径。",
            },
          },
          required: ["path"],
        },
      },
      {
        name: "dataview_list_pages",
        description:
          "Query pages by Dataview source expression, returning full Page objects with all fields and metadata. " +
          "Source can be \"#tag\", \"\\\"folder/\\\"\", or empty for all pages. " +
          "Prefer dataview_list_page_paths when you only need paths — it's lighter and faster.",
        inputSchema: {
          type: "object",
          properties: {
            source: {
              type: "string",
              description: "Dataview 页面源表达式，例如 \"#tag\"、\"\\\"folder\\\"\"、留空则返回所有页面。",
            },
            originFile: {
              type: "string",
              description: "可选。解析相对路径的起始文件路径。",
            },
          },
        },
      },
      {
        name: "dataview_list_page_paths",
        description:
          "Query pages by Dataview source expression, returning only path strings (no field data). " +
          "Much lighter/faster than dataview_list_pages. Use for file iteration or counting. " +
          "Empty source returns all vault page paths.",
        inputSchema: {
          type: "object",
          properties: {
            source: {
              type: "string",
              description: "Dataview 页面源表达式。留空返回全部页面路径。",
            },
            originFile: {
              type: "string",
              description: "可选。解析相对路径的起始文件路径。",
            },
          },
        },
      },
      {
        name: "dataview_evaluate",
        description:
          "Evaluate a JavaScript expression in Dataview context with access to dv.* API (dv.current(), dv.page(), dv.pages(), etc.). " +
          "Use for field computation, conditional logic, or data processing with Dataview built-ins. " +
          "Example: \"dv.pages('#task').where(p => !p.completed).length\"",
        inputSchema: {
          type: "object",
          properties: {
            expression: {
              type: "string",
              description: "Dataview JavaScript 表达式，可调用 dv.* API。",
            },
            context: {
              type: "object",
              description: "可选。传入表达式的额外上下文变量，键值对形式。",
            },
            originFile: {
              type: "string",
              description: "可选。解析相对路径的起始文件路径。",
            },
          },
          required: ["expression"],
        },
      },
    ];
  }

  getSafeCapabilities(): McpToolDescriptor[] {
    return [
      {
        name: "dataview_query",
        description:
          "(Safe) Execute a Dataview DQL query. format: \"structured\" returns JSON data (for programmatic use), \"markdown\" returns rendered Markdown text (for display). " +
          "Examples: \"LIST FROM #tag\", \"TABLE file.ctime FROM \\\"folder\\\"\", \"TASK FROM \\\"projects\\\"\".",
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Dataview DQL 查询语句。支持 LIST/TABLE/TASK/CALENDAR 配合 FROM/WHERE/SORT/LIMIT/GROUP BY。",
            },
            format: {
              type: "string",
              enum: ["structured", "markdown"],
              description: "Output format: \"structured\" = JSON (default, for programmatic use), \"markdown\" = rendered Markdown text (for display).",
            },
            originFile: {
              type: "string",
              description: "可选。解析相对路径的起始文件路径，影响 FROM 中相对路径的计算。",
            },
          },
          required: ["query"],
        },
      },
      {
        name: "dataview_pages",
        description:
          "(Safe) Access Dataview page index. Three actions: " +
          "get (needs \"path\") — full Page object for one note; " +
          "list (optional \"source\") — array of full Page objects matching a source expression; " +
          "paths (optional \"source\") — array of path strings only, lighter/faster than list.",
        inputSchema: {
          type: "object",
          properties: {
            action: {
              type: "string",
              enum: ["get", "list", "paths"],
              description: "get (needs path) | list (optional source) — full Page objects | paths (optional source) — path strings only, lighter/faster.",
            },
            path: {
              type: "string",
              description: "当 action=get 时必需。Vault 内的笔记路径，如 \"folder/note.md\"。",
            },
            source: {
              type: "string",
              description: "当 action=list 或 paths 时可选。Dataview source 表达式如 \"#tag\"、\"\\\"folder\\\"\"，留空返回全部。",
            },
            originFile: {
              type: "string",
              description: "可选。解析相对路径的起始文件路径。",
            },
          },
          required: ["action"],
        },
      },
      {
        name: "dataview_evaluate",
        description:
          "(Safe) Evaluate a JavaScript expression with access to dv.* API (dv.current(), dv.page(), dv.pages(), etc.). " +
          "Use for computation, aggregation, or data transforms. " +
          "Example: \"dv.pages('#task').where(p => !p.completed).length\"",
        inputSchema: {
          type: "object",
          properties: {
            expression: {
              type: "string",
              description: "Dataview JavaScript 表达式，可在表达式中使用 dv.* 全局 API。",
            },
            context: {
              type: "object",
              description: "可选。传入表达式的额外上下文变量，键值对形式。",
            },
            originFile: {
              type: "string",
              description: "可选。解析相对路径的起始文件路径。",
            },
          },
          required: ["expression"],
        },
      },
    ];
  }

  async call(
    toolName: string,
    args: Record<string, unknown>
  ): Promise<unknown> {
    const plugin = this.getPluginInstance<{ api?: DataviewApiShape }>();
    const originFile = args["originFile"] as string | undefined;

    if (!plugin?.api) {
      throw new Error("Dataview API not available");
    }

    if (toolName === "dataview_query") {
      if (args["format"] === "markdown") {
        const result = await plugin.api.queryMarkdown(
          args["query"] as string,
          originFile
        );
        if (!result.successful) {
          throw new Error(`Dataview markdown query error: ${result.error}`);
        }
        return { markdown: result.value };
      }

      const result = await plugin.api.query(args["query"] as string, originFile);
      if (!result.successful) {
        throw new Error(`Dataview query error: ${result.error}`);
      }
      return result.value;
    }

    if (toolName === "dataview_pages") {
      const action = args["action"];
      if (action === "get") {
        const page = plugin.api.page(args["path"] as string, originFile);
        if (!page) {
          throw new Error(`Dataview page not found: "${args["path"]}"`);
        }
        return page;
      }

      if (action === "list") {
        return plugin.api.pages(
          args["source"] as string | undefined,
          originFile
        );
      }

      if (action === "paths") {
        return this.extractPagePaths(
          plugin.api.pages(args["source"] as string | undefined, originFile)
        );
      }

      throw new Error(`Unknown Dataview pages action: "${String(action)}"`);
    }

    if (toolName === "dataview_query_markdown") {
      const result = await plugin.api.queryMarkdown(
        args["query"] as string,
        originFile
      );
      if (!result.successful) {
        throw new Error(`Dataview markdown query error: ${result.error}`);
      }
      return { markdown: result.value };
    }

    if (toolName === "dataview_get_page") {
      const page = plugin.api.page(args["path"] as string, originFile);
      if (!page) {
        throw new Error(`Dataview page not found: "${args["path"]}"`);
      }
      return page;
    }

    if (toolName === "dataview_list_pages") {
      return plugin.api.pages(
        args["source"] as string | undefined,
        originFile
      );
    }

    if (toolName === "dataview_list_page_paths") {
      return this.extractPagePaths(
        plugin.api.pages(args["source"] as string | undefined, originFile)
      );
    }

    if (toolName === "dataview_evaluate") {
      const result = plugin.api.evaluate(
        args["expression"] as string,
        (args["context"] as Record<string, unknown> | undefined) ?? {},
        originFile
      );
      if (!result.successful) {
        throw new Error(`Dataview evaluate error: ${result.error}`);
      }
      return result.value;
    }

    throw new Error(`Unknown Dataview tool: "${toolName}"`);
  }

  private extractPagePaths(
    pages:
      | Array<{ file?: { path?: string } }>
      | { values?: Array<{ file?: { path?: string } }> }
      | { values?: () => Array<{ file?: { path?: string } }> }
      | unknown
  ): string[] {
    let rawValues: Array<{ file?: { path?: string } }> = [];
    if (Array.isArray(pages)) {
      rawValues = pages;
    } else if (typeof pages === "object" && pages !== null) {
      const values = (pages as { values?: unknown }).values;
      if (Array.isArray(values)) {
        rawValues = values as Array<{ file?: { path?: string } }>;
      } else if (typeof values === "function") {
        const valueResult = values.call(pages);
        rawValues = Array.isArray(valueResult) ? valueResult : [];
      } else if (Symbol.iterator in pages) {
        rawValues = Array.from(pages as Iterable<{ file?: { path?: string } }>);
      }
    }
    return rawValues
      .map((page) => page?.file?.path)
      .filter((path): path is string => Boolean(path));
  }
}
