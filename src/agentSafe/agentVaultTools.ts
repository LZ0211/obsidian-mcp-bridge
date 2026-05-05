import type { App, TFile } from "obsidian";
import type { McpToolDescriptor, McpToolHandler } from "../types/tool";
import type { McpBridgeSettings } from "../settings/defaults";
import type { GraphService } from "../obsidian/graphService";
import { resolveNotePath } from "./pathResolver";
import { fail, ok } from "./response";
import { searchVaultNotes } from "../obsidian/vaultSearch";

type ToolEntry = {
  descriptor: McpToolDescriptor;
  handler: McpToolHandler;
};

function normalizeVaultPath(path: string): string {
  return path.trim().replace(/\\/g, "/").replace(/\/+/g, "/");
}

async function ensureParentFolder(app: App, path: string): Promise<void> {
  const parts = normalizeVaultPath(path).split("/");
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

function isMarkdownFile(value: unknown): value is TFile {
  return Boolean(
    value &&
      typeof value === "object" &&
      "path" in value &&
      "basename" in value &&
      "extension" in value &&
      (value as { extension?: unknown }).extension === "md"
  );
}

function getMetadata(app: App, file: TFile): Record<string, unknown> {
  const cache = app.metadataCache.getFileCache(file);
  return {
    path: file.path,
    basename: file.basename,
    frontmatter: cache?.frontmatter ?? {},
    tags: cache?.tags?.map((tag) => tag.tag) ?? [],
    headings:
      cache?.headings?.map((heading) => ({
        level: heading.level,
        heading: heading.heading,
      })) ?? [],
    mtime: (file as { stat?: { mtime?: number } }).stat?.mtime ?? null,
    ctime: (file as { stat?: { ctime?: number } }).stat?.ctime ?? null,
    size: (file as { stat?: { size?: number } }).stat?.size ?? null,
  };
}

function getLinks(app: App, file: TFile): Record<string, unknown> {
  return {
    resolvedLinks: app.metadataCache.resolvedLinks[file.path] ?? {},
    unresolvedLinks: app.metadataCache.unresolvedLinks[file.path] ?? {},
  };
}

async function buildReadItem(
  app: App,
  path: string,
  mode: "get" | "metadata" | "links",
  startLine?: number,
  lineCount?: number
) {
  const resolved = resolveNotePath(app, path);
  if (resolved.status === "found") {
    const item: Record<string, unknown> = {
      path: resolved.file.path,
      found: true,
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
      if (truncated) item.truncated = true;
    } else if (mode === "metadata") {
      item.metadata = getMetadata(app, resolved.file);
    } else if (mode === "links") {
      item.links = getLinks(app, resolved.file);
    }

    return { kind: "item" as const, item };
  }

  return {
    kind: "failure" as const,
    failure: {
      path,
      error: {
        code: resolved.status === "ambiguous" ? "AMBIGUOUS_PATH" : "NOT_FOUND",
        message:
          resolved.status === "ambiguous"
            ? `Multiple notes match "${path}".`
            : `Note not found: "${path}".`,
        details: {
          normalizedPath: resolved.normalizedPath,
          candidates: resolved.candidates,
        },
      },
    },
  };
}

async function handleRead(app: App, args: Record<string, unknown>) {
  const action = typeof args["action"] === "string" ? args["action"] : "";
  const hints: string[] = [];
  const startLine = typeof args["startLine"] === "number" && args["startLine"] > 0
    ? Math.floor(args["startLine"])
    : undefined;
  const lineCount = typeof args["lineCount"] === "number" && args["lineCount"] > 0
    ? Math.floor(args["lineCount"])
    : undefined;

  if (!["get", "batch_get", "metadata", "links"].includes(action)) {
    return fail(
      String(action || "unknown"),
      "INVALID_ACTION",
      "action must be one of get, batch_get, metadata, or links."
    );
  }

  if (action === "batch_get") {
    if (typeof args["path"] === "string" && args["path"].trim()) {
      hints.push('action=batch_get 仅使用 "paths"，已忽略 "path"。');
    }
    const paths = Array.isArray(args["paths"])
      ? (args["paths"] as unknown[]).filter(
          (value): value is string => typeof value === "string" && value.trim().length > 0
        )
      : [];

    if (paths.length === 0) {
      return fail("batch_get", "MISSING_ARGUMENT", "paths is required.", {
        missing: ["paths"],
      });
    }

    const items: Array<Record<string, unknown>> = [];
    const failures: Array<Record<string, unknown>> = [];
    for (const path of paths) {
      const result = await buildReadItem(app, path, "get", startLine, lineCount);
      if (result.kind === "item") {
        items.push(result.item);
      } else {
        failures.push(result.failure);
      }
    }

    return ok("batch_get", { items, failures }, hints);
  }

  const path = typeof args["path"] === "string" ? args["path"] : "";
  if (!path.trim()) {
    return fail(action, "MISSING_ARGUMENT", "path is required.", {
      missing: ["path"],
    });
  }
  if (Array.isArray(args["paths"]) && args["paths"].length > 0) {
    hints.push(`action=${action} 仅使用 "path"，已忽略 "paths"。`);
  }

  const result = await buildReadItem(app, path, action as "get" | "metadata" | "links", startLine, lineCount);
  if (result.kind === "item") {
    return ok(action, { items: [result.item] }, hints);
  }

  return {
    ok: false,
    action,
    data: null,
    error: result.failure.error,
    hints:
      result.failure.error.code === "AMBIGUOUS_PATH"
        ? ["Provide exact path."]
        : ["Check note path or use a candidate path."],
  };
}

function requireExactReadPath(app: App, path: string) {
  const normalized = normalizeVaultPath(path);
  const file = app.vault.getAbstractFileByPath(normalized);
  if (!isMarkdownFile(file)) {
    return null;
  }
  return file;
}

function resolveHighRiskPath(app: App, action: string, path: string) {
  const resolved = resolveNotePath(app, path);
  if (resolved.status === "ambiguous") {
    return fail(
      action,
      "HIGH_RISK_REQUIRES_EXACT_MATCH",
      `High-risk action "${action}" requires an exact path match.`,
      {
        path,
        candidates: resolved.candidates,
      },
      ["Provide exact path."]
    );
  }
  return null;
}

async function handleWriteNote(app: App, args: Record<string, unknown>) {
  const action = typeof args["action"] === "string" ? args["action"] : "";
  if (!["create_or_replace", "append", "replace"].includes(action)) {
    return fail(
      String(action || "unknown"),
      "INVALID_ACTION",
      'action must be one of create_or_replace, append, or replace.'
    );
  }
  const path = typeof args["path"] === "string" ? normalizeVaultPath(args["path"]) : "";
  if (!path) {
    return fail(action, "MISSING_ARGUMENT", "path is required.", {
      missing: ["path"],
    });
  }

  const highRiskResult =
    action === "create_or_replace" || action === "replace"
      ? resolveHighRiskPath(app, action, path)
      : null;
  if (highRiskResult) return highRiskResult;
  const resolved = resolveNotePath(app, path);

  if (action === "append") {
    const content = typeof args["content"] === "string" ? args["content"] : "";
    if (!content) {
      return fail(action, "MISSING_ARGUMENT", "content is required.", {
        missing: ["content"],
      });
    }

    if (resolved.status === "found") {
      await app.vault.append(resolved.file, content);
      return ok(action, { path: resolved.file.path, changed: true, created: false });
    }

    await ensureParentFolder(app, path);
    await app.vault.create(path, content);
    return ok(action, { path, changed: true, created: true });
  }

  if (action === "create_or_replace") {
    const content = typeof args["content"] === "string" ? args["content"] : "";
    if (!content) {
      return fail(action, "MISSING_ARGUMENT", "content is required.", {
        missing: ["content"],
      });
    }

    const exactFile = requireExactReadPath(app, path);
    if (exactFile) {
      await app.vault.modify(exactFile, content);
      return ok(action, { path: exactFile.path, changed: true, created: false });
    }

    await ensureParentFolder(app, path);
    await app.vault.create(path, content);
    return ok(action, { path, changed: true, created: true });
  }

  if (action === "replace") {
    const file = requireExactReadPath(app, path);
    if (!file) {
      return fail(action, "NOT_FOUND", `Note not found: "${path}".`);
    }

    const oldString = typeof args["oldString"] === "string" ? args["oldString"] : "";
    const newString = typeof args["newString"] === "string" ? args["newString"] : "";
    if (!oldString) {
      return fail(action, "MISSING_ARGUMENT", "oldString is required.", {
        missing: ["oldString"],
      });
    }

    const current = await app.vault.cachedRead(file);
    const occurrences = current.split(oldString).length - 1;
    if (occurrences === 0) {
      return fail(
        action,
        "NOT_FOUND",
        `String not found: "${oldString}".`,
        { path }
      );
    }

    const replaceAll = (args["replaceAll"] as boolean | undefined) ?? false;
    await app.vault.process(file, (content) =>
      replaceAll ? content.split(oldString).join(newString) : content.replace(oldString, newString)
    );

    return ok(action, {
      path: file.path,
      changed: true,
      replaced: replaceAll ? occurrences : 1,
    });
  }

  return fail(action, "INTERNAL_ERROR", "Unhandled note write action.");
}

async function handleWriteMetadata(app: App, args: Record<string, unknown>) {
  const action = typeof args["action"] === "string" ? args["action"] : "";
  if (action !== "update_frontmatter") {
    return fail(
      String(action || "unknown"),
      "INVALID_ACTION",
      'action must be "update_frontmatter".'
    );
  }

  const path = typeof args["path"] === "string" ? normalizeVaultPath(args["path"]) : "";
  if (!path) {
    return fail(action, "MISSING_ARGUMENT", "path is required.", {
      missing: ["path"],
    });
  }

  const file = requireExactReadPath(app, path);
  if (!file) {
    return fail(action, "NOT_FOUND", `Note not found: "${path}".`);
  }

  const setValues =
    (args["set"] as Record<string, unknown> | undefined) ?? {};
  const removeKeys =
    (args["remove"] as string[] | undefined) ?? [];
  if (Object.keys(setValues).length === 0 && removeKeys.length === 0) {
    return fail(action, "MISSING_ARGUMENT", "set or remove is required.", {
      missing: ["set|remove"],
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
    frontmatter: app.metadataCache.getFileCache(file)?.frontmatter ?? {},
  });
}

async function handleFileOps(app: App, args: Record<string, unknown>) {
  const action = typeof args["action"] === "string" ? args["action"] : "";
  if (!["move", "delete"].includes(action)) {
    return fail(
      String(action || "unknown"),
      "INVALID_ACTION",
      'action must be one of move or delete.'
    );
  }

  const path = typeof args["path"] === "string" ? normalizeVaultPath(args["path"]) : "";
  if (!path) {
    return fail(action, "MISSING_ARGUMENT", "path is required.", {
      missing: ["path"],
    });
  }

  const highRiskResult = resolveHighRiskPath(app, action, path);
  if (highRiskResult) return highRiskResult;

  if (action === "move") {
    const targetPath =
      typeof args["targetPath"] === "string" ? normalizeVaultPath(args["targetPath"]) : "";
    if (!targetPath) {
      return fail(action, "MISSING_ARGUMENT", "targetPath is required.", {
        missing: ["targetPath"],
      });
    }
    const file = requireExactReadPath(app, path);
    if (!file) {
      return fail(action, "NOT_FOUND", `Note not found: "${path}".`);
    }
    await ensureParentFolder(app, targetPath);
    await app.fileManager.renameFile(file, targetPath);
    return ok(action, {
      path,
      targetPath,
      changed: true,
      moved: true,
    });
  }

  if (action === "delete") {
    const file = requireExactReadPath(app, path);
    if (!file) {
      return fail(action, "NOT_FOUND", `Note not found: "${path}".`);
    }
    const permanent = (args["permanent"] as boolean | undefined) ?? false;
    if (permanent) {
      await app.vault.delete(file, true);
    } else {
      await app.fileManager.trashFile(file);
    }
    return ok(action, {
      path: file.path,
      changed: true,
      deleted: true,
      permanent,
    });
  }

  return fail(action, "INTERNAL_ERROR", "Unhandled file operation.");
}

function collectTagCounts(app: App): Array<{ tag: string; count: number }> {
  const counts = new Map<string, number>();
  for (const file of app.vault.getMarkdownFiles()) {
    const cache = app.metadataCache.getFileCache(file);
    for (const tag of cache?.tags ?? []) {
      counts.set(tag.tag, (counts.get(tag.tag) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((left, right) => right.count - left.count || left.tag.localeCompare(right.tag));
}

async function handleSearch(
  app: App,
  graph: GraphService,
  args: Record<string, unknown>
) {
  const action = typeof args["action"] === "string" ? args["action"] : "";
  if (!["text", "tags", "related", "bridge"].includes(action)) {
    return fail(
      String(action || "unknown"),
      "INVALID_ACTION",
      'action must be one of text, tags, related, or bridge.'
    );
  }

  if (action === "text") {
    const query = typeof args["query"] === "string" ? args["query"] : "";
    if (!query.trim()) {
      return fail(action, "MISSING_ARGUMENT", "query is required.", {
        missing: ["query"],
      });
    }
    const results = await searchVaultNotes(app, {
      query,
      folder: args["folder"] as string | undefined,
      limit: args["limit"] as number | undefined,
      searchContent: args["searchContent"] as boolean | undefined,
      searchFrontmatter: args["searchFrontmatter"] as boolean | undefined,
      caseSensitive: args["caseSensitive"] as boolean | undefined,
    });
    return ok(action, { results });
  }

  if (action === "tags") {
    const query = typeof args["query"] === "string" ? args["query"].toLowerCase() : "";
    const results = collectTagCounts(app)
      .filter((item) => (query ? item.tag.toLowerCase().includes(query) : true))
      .map((item) => ({ tag: item.tag, count: item.count }));
    return ok(action, { results });
  }

  if (action === "related") {
    const query = typeof args["query"] === "string" ? args["query"] : "";
    const path = typeof args["path"] === "string" ? args["path"] : undefined;
    const limit = (args["limit"] as number | undefined) ?? 10;

    if (path && graph.isReady()) {
      const results = graph.rankRelatedNotes(query, path, limit, 2).map((item) => ({
        path: item.path,
        score: item.score,
        reason: "graph-related",
        metadata: { reasons: item.reasons, matchedContexts: item.matchedContexts },
      }));
      return ok(action, { results });
    }

    if (query.trim()) {
      const results = await searchVaultNotes(app, { query, limit });
      return ok(action, { results }, [
        "图索引不可用或未提供 path，已降级为文本相关搜索。",
      ]);
    }

    return fail(action, "MISSING_ARGUMENT", "path or query is required.", {
      missing: ["path|query"],
    });
  }

  if (action === "bridge") {
    const pathA = typeof args["pathA"] === "string" ? args["pathA"] : "";
    const pathB = typeof args["pathB"] === "string" ? args["pathB"] : "";
    if (!pathA || !pathB) {
      return fail(action, "MISSING_ARGUMENT", "pathA and pathB are required.", {
        missing: ["pathA", "pathB"],
      });
    }
    const limit = (args["limit"] as number | undefined) ?? 5;
    const bridges = graph.findBridgeNotes(pathA, pathB, limit).map((item) => ({
      path: item.path,
      metadata: {
        basename: item.basename,
        tags: item.tags ?? [],
      },
    }));
    return ok(action, { results: bridges });
  }

  return fail(action, "INTERNAL_ERROR", "Unhandled search action.");
}

export function createAgentSafeTools(
  app: App,
  _getSettings: () => McpBridgeSettings,
  _graph: GraphService
): ToolEntry[] {
  return [
    {
      descriptor: {
        name: "ob_read",
        description:
          "Read one or more notes from the vault. Paths may omit the .md extension.\n" +
          "get (needs \"path\"): single note content+metadata.\n" +
          "batch_get (needs \"paths\" string array): multiple notes; missing ones appear in failures[] alongside successful items[].\n" +
          "metadata (needs \"path\"): frontmatter/tags/headings only, no body.\n" +
          "links (needs \"path\"): resolvedLinks + unresolvedLinks index.\n" +
          "Optional pagination (get/batch_get): startLine (1-based, default 1) + lineCount. " +
          "Truncated items include totalLines/startLine/endLine/truncated:true.\n" +
          "Returns { ok:true, action, data:{ items:[...] } } on success, " +
          "{ ok:false, action, data:null, error:{ code, message, details? } } on failure. " +
          "Error codes: NOT_FOUND, AMBIGUOUS_PATH (with candidates list).",
        inputSchema: {
          type: "object",
          properties: {
            action: {
              type: "string",
              enum: ["get", "batch_get", "metadata", "links"],
              description: "get (needs path) | batch_get (needs paths[]) | metadata (frontmatter only, needs path) | links (link index, needs path)",
            },
            path: {
              type: "string",
              description: "Vault-relative note path for get/metadata/links. .md extension optional. Case-insensitive.",
            },
            paths: {
              type: "array",
              description: "Array of vault-relative paths for batch_get. Failed items go to failures[]; successful ones to items[].",
              items: { type: "string" },
            },
            startLine: {
              type: "integer",
              description: "1-based start line for get/batch_get. Default 1. Returns empty string if beyond totalLines. Ignored for metadata/links.",
            },
            lineCount: {
              type: "integer",
              description: "Max lines to return for get/batch_get. Default all. Use with startLine for pagination. Ignored for metadata/links.",
            },
          },
          required: ["action"],
        },
      },
      handler: async (args) => handleRead(app, args),
    },
    {
      descriptor: {
        name: "ob_write_note",
        description:
          "Write or modify note content. Paths may omit .md extension.\n" +
          "create_or_replace (needs \"path\" + \"content\"): create new note or overwrite existing. Requires exact path match.\n" +
          "append (needs \"path\" + \"content\"): append to end. Creates the note (and parent folders) if missing.\n" +
          "replace (needs \"path\" + \"oldString\" + \"newString\"): exact text replacement. Set replaceAll:true to replace every occurrence. " +
          "Returns error NOT_FOUND if oldString is not in the file.\n" +
          "Returns { ok:true, action, data:{ path, changed, created?, replaced? } } on success, " +
          "{ ok:false, action, data:null, error:{ code, message } } on failure.",
        inputSchema: {
          type: "object",
          properties: {
            action: {
              type: "string",
              enum: ["create_or_replace", "append", "replace"],
              description: "create_or_replace (needs content) | append (needs content, creates note if missing) | replace (needs oldString+newString, exact match required)",
            },
            path: {
              type: "string",
              description: "Target note path. .md extension optional. create_or_replace and replace require exact path (no ambiguity). append resolves leniently.",
            },
            content: {
              type: "string",
              description: "Full note content for create_or_replace or text to append for append. Required for those actions.",
            },
            oldString: {
              type: "string",
              description: "Exact text to find and replace. Required for replace action. Must match exactly (whitespace-sensitive).",
            },
            newString: {
              type: "string",
              description: "Replacement text for replace action. Use \"\" to delete the matched oldString.",
            },
            replaceAll: {
              type: "boolean",
              description: "For replace: true = replace all occurrences, false (default) = replace only the first match.",
            },
          },
          required: ["action", "path"],
        },
      },
      handler: async (args) => handleWriteNote(app, args),
    },
    {
      descriptor: {
        name: "ob_write_metadata",
        description:
          "Update frontmatter/YAML of a note. Requires exact path match.\n" +
          "set: object of key:value pairs to write or overwrite in frontmatter.\n" +
          "remove: array of key names to delete from frontmatter.\n" +
          "You must provide at least one of set or remove (both can be used together).\n" +
          "Returns { ok:true, action, data:{ path, changed, frontmatter } } on success, " +
          "{ ok:false, action, data:null, error:{ code, message } } on failure (NOT_FOUND if path missing).",
        inputSchema: {
          type: "object",
          properties: {
            action: {
              type: "string",
              enum: ["update_frontmatter"],
              description: "Must be \"update_frontmatter\". Only action available.",
            },
            path: {
              type: "string",
              description: "Exact vault-relative note path. Must match an existing note precisely. .md extension optional.",
            },
            set: {
              type: "object",
              description: "Key:value pairs to set in frontmatter. Values can be string, number, boolean, array, or nested object.",
            },
            remove: {
              type: "array",
              description: "Array of frontmatter key names to delete. Non-existent keys are silently ignored.",
              items: { type: "string" },
            },
          },
          required: ["action", "path"],
        },
      },
      handler: async (args) => handleWriteMetadata(app, args),
    },
    {
      descriptor: {
        name: "ob_file_ops",
        description:
          "Move/rename or delete a note. Both actions require exact path match.\n" +
          "move (needs \"path\" + \"targetPath\"): rename or relocate note. Auto-creates parent folders. Auto-updates links.\n" +
          "delete (needs \"path\"): trash note by default. Set permanent:true for permanent deletion (no trash).\n" +
          "Returns { ok:true, action, data:{ path, changed, moved?, targetPath?, deleted?, permanent? } } on success, " +
          "{ ok:false, action, data:null, error:{ code, message } } on failure (NOT_FOUND, HIGH_RISK_REQUIRES_EXACT_MATCH).",
        inputSchema: {
          type: "object",
          properties: {
            action: {
              type: "string",
              enum: ["move", "delete"],
              description: "move (needs targetPath) | delete (needs path, optional permanent flag)",
            },
            path: {
              type: "string",
              description: "Exact source note path. Must match an existing note precisely.",
            },
            targetPath: {
              type: "string",
              description: "Required for move. New path for the note. Auto-creates parent folders.",
            },
            permanent: {
              type: "boolean",
              description: "For delete: true = permanent delete (no trash), false (default) = move to system trash.",
            },
          },
          required: ["action", "path"],
        },
      },
      handler: async (args) => handleFileOps(app, args),
    },
    {
      descriptor: {
        name: "ob_search",
        description:
          "Search vault notes. Each action uses different parameters:\n" +
          "text (needs \"query\"): full-text BM25 search. Optional: folder, limit, searchContent, searchFrontmatter, caseSensitive.\n" +
          "tags (optional \"query\"): list tag frequency counts. query filters tags by substring match.\n" +
          "related (needs \"path\" OR \"query\"): rank related notes via graph co-citation/tags/headings. Falls back to text search if graph unavailable.\n" +
          "bridge (needs \"pathA\" + \"pathB\"): find notes connecting two nodes in the link graph.\n" +
          "Returns { ok:true, action, data:{ results:[...] } } on success, " +
          "{ ok:false, action, data:null, error:{ code, message } } on failure.",
        inputSchema: {
          type: "object",
          properties: {
            action: {
              type: "string",
              enum: ["text", "tags", "related", "bridge"],
              description: "text (needs query) | tags (optional query filter) | related (needs path or query) | bridge (needs pathA + pathB)",
            },
            query: {
              type: "string",
              description: "Required for text action. For tags: optional substring filter on tag names. For related: topic/keywords to search.",
            },
            path: {
              type: "string",
              description: "For related: starting note path (graph distance anchor). Provide path, query, or both.",
            },
            pathA: {
              type: "string",
              description: "Required for bridge. First note path.",
            },
            pathB: {
              type: "string",
              description: "Required for bridge. Second note path.",
            },
            folder: {
              type: "string",
              description: "For text: limit search to this folder prefix. Only used by text action.",
            },
            limit: {
              type: "integer",
              description: "Max results. text default 20, related default 10, bridge default 5.",
            },
            searchContent: {
              type: "boolean",
              description: "For text: search note body. Default true. Only used by text action.",
            },
            searchFrontmatter: {
              type: "boolean",
              description: "For text: search raw YAML frontmatter. Default false. Only used by text action.",
            },
            caseSensitive: {
              type: "boolean",
              description: "For text: case sensitive search. Default false. Only used by text action.",
            },
          },
          required: ["action"],
        },
      },
      handler: async (args) => handleSearch(app, _graph, args),
    },
  ];
}
