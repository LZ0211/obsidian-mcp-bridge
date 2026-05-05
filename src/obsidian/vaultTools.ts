import {
  App,
  TAbstractFile,
  TFile,
  TFolder,
  normalizePath,
} from "obsidian";
import { McpToolDescriptor, McpToolHandler } from "../types/tool";
import { McpBridgeSettings } from "../settings/defaults";
import { searchVaultNotes } from "./vaultSearch";

type ToolEntry = { descriptor: McpToolDescriptor; handler: McpToolHandler };

export function createVaultTools(
  app: App,
  getSettings: () => McpBridgeSettings
): ToolEntry[] {
  function normalizeVaultPath(path: string): string {
    return normalizePath(path.trim());
  }

  function normalizeFolderFilter(folder: string | undefined): string {
    return normalizeVaultPath(folder ?? "").replace(/\/$/, "");
  }

  function isInFolder(path: string, folder: string): boolean {
    if (!folder) return true;
    return path === folder || path.startsWith(`${folder}/`);
  }

  function checkWritable(path: string): void {
    const { writableFolders } = getSettings();
    if (writableFolders.length === 0) return;

    const normalizedPath = normalizeVaultPath(path).toLowerCase();
    const allowed = writableFolders.some((folder) => {
      const normalizedFolder = normalizeVaultPath(folder).toLowerCase();
      return (
        normalizedPath === normalizedFolder ||
        normalizedPath.startsWith(`${normalizedFolder}/`)
      );
    });

    if (!allowed) {
      throw new Error(
        `Write not allowed for path "${path}". Check writableFolders setting.`
      );
    }
  }

  function resolveAbstractFile(path: string): TAbstractFile {
    const file = app.vault.getAbstractFileByPath(normalizeVaultPath(path));
    if (!file) {
      throw new Error(`Path not found: "${path}"`);
    }
    return file;
  }

  function resolveFile(path: string): TFile {
    const file = app.vault.getAbstractFileByPath(normalizeVaultPath(path));
    if (!(file instanceof TFile)) {
      throw new Error(`File not found: "${path}"`);
    }
    return file;
  }

  async function ensureFolder(path: string): Promise<void> {
    const normalized = normalizeVaultPath(path);
    if (!normalized) return;

    const existing = app.vault.getAbstractFileByPath(normalized);
    if (existing instanceof TFolder) return;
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
      } else if (!(currentExisting instanceof TFolder)) {
        throw new Error(`A file already exists at "${current}"`);
      }
    }
  }

  async function ensureParentFolder(path: string): Promise<void> {
    const segments = normalizeVaultPath(path).split("/");
    segments.pop();
    await ensureFolder(segments.join("/"));
  }

  function getFileMetadata(file: TFile): Record<string, unknown> {
    const cache = app.metadataCache.getFileCache(file);
    return {
      path: file.path,
      basename: file.basename,
      frontmatter: cache?.frontmatter ?? {},
      tags: cache?.tags?.map((tag) => tag.tag) ?? [],
      aliases:
        (cache?.frontmatter?.["aliases"] as string[] | undefined) ?? [],
      headings:
        cache?.headings?.map((heading) => ({
          level: heading.level,
          heading: heading.heading,
        })) ?? [],
      mtime: file.stat.mtime,
      ctime: file.stat.ctime,
      size: file.stat.size,
    };
  }

  async function readNote(path: string): Promise<Record<string, unknown>> {
    const file = resolveFile(path);
    const content = await app.vault.cachedRead(file);
    return {
      ...getFileMetadata(file),
      content,
    };
  }

  function collectTagCounts(folder?: string): Array<{ tag: string; count: number }> {
    const counts = new Map<string, number>();
    const normalizedFolder = normalizeFolderFilter(folder);

    for (const file of app.vault.getMarkdownFiles()) {
      if (!isInFolder(file.path, normalizedFolder)) continue;
      const cache = app.metadataCache.getFileCache(file);
      for (const tag of cache?.tags ?? []) {
        counts.set(tag.tag, (counts.get(tag.tag) ?? 0) + 1);
      }
    }

    return Array.from(counts.entries())
      .map(([tag, count]) => ({ tag, count }))
      .sort((left, right) => right.count - left.count || left.tag.localeCompare(right.tag));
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
              description: "Optional folder prefix to filter. Default: all folders.",
            },
            limit: {
              type: "integer",
              description: "Max results to return. Default 100, max 500.",
              default: 100,
            },
          },
        },
      },
      handler: async (args) => {
        const folder = normalizeFolderFilter(args["folder"] as string | undefined);
        const limit = Math.max(
          1,
          Math.min((args["limit"] as number | undefined) ?? 100, 500)
        );

        const matchedFiles = app.vault
          .getMarkdownFiles()
          .filter((file) => isInFolder(file.path, folder))
          .map((file) => ({
            path: file.path,
            basename: file.basename,
            mtime: file.stat.mtime,
            size: file.stat.size,
          }));

        return {
          total: matchedFiles.length,
          files: matchedFiles.slice(0, limit),
        };
      },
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
              description: "Vault-relative note path, e.g. \"Folder/Note.md\". .md extension optional. Throws if not found.",
            },
          },
          required: ["path"],
        },
      },
      handler: async (args) => readNote(args["path"] as string),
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
              description: "Array of vault-relative note paths. All must exist — any missing path throws an error.",
              items: { type: "string" },
            },
          },
          required: ["paths"],
        },
      },
      handler: async (args) => {
        const paths = (args["paths"] as string[] | undefined) ?? [];
        const notes = await Promise.all(paths.map((path) => readNote(path)));
        return {
          count: notes.length,
          notes,
        };
      },
    },

    {
      descriptor: {
        name: "ob_write_note",
        description: "Create or overwrite a note with full content. Auto-creates parent folders. Overwrites existing note silently. Returns { success:true, path }.",
        inputSchema: {
          type: "object",
          properties: {
            path: { type: "string", description: "Vault-relative note path. Auto-creates parent folders if needed." },
            content: { type: "string", description: "Complete markdown content for the note." },
          },
          required: ["path", "content"],
        },
      },
      handler: async (args) => {
        const path = normalizeVaultPath(args["path"] as string);
        const content = args["content"] as string;
        checkWritable(path);
        await ensureParentFolder(path);

        const existing = app.vault.getAbstractFileByPath(path);
        if (existing instanceof TFile) {
          await app.vault.modify(existing, content);
        } else if (existing) {
          throw new Error(`A folder already exists at note path "${path}".`);
        } else {
          await app.vault.create(path, content);
        }

        return { success: true, path };
      },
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
              default: false,
            },
          },
          required: ["path", "content"],
        },
      },
      handler: async (args) => {
        const path = normalizeVaultPath(args["path"] as string);
        const content = args["content"] as string;
        const createIfMissing =
          (args["createIfMissing"] as boolean | undefined) ?? false;
        checkWritable(path);

        const existing = app.vault.getAbstractFileByPath(path);
        if (existing instanceof TFile) {
          await app.vault.append(existing, content);
          return { success: true, path };
        }

        if (!createIfMissing) {
          throw new Error(`File not found: "${path}"`);
        }

        await ensureParentFolder(path);
        await app.vault.create(path, content);
        return { success: true, path, created: true };
      },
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
              default: false,
            },
          },
          required: ["path", "oldString", "newString"],
        },
      },
      handler: async (args) => {
        const path = normalizeVaultPath(args["path"] as string);
        const oldString = args["oldString"] as string;
        const newString = args["newString"] as string;
        const replaceAll = (args["replaceAll"] as boolean | undefined) ?? false;
        checkWritable(path);

        if (!oldString) {
          throw new Error("oldString cannot be empty.");
        }

        const file = resolveFile(path);
        let occurrences = 0;

        await app.vault.process(file, (data) => {
          occurrences = data.split(oldString).length - 1;
          if (occurrences === 0) {
            throw new Error(`String not found: "${oldString}"`);
          }

          return replaceAll
            ? data.split(oldString).join(newString)
            : data.replace(oldString, newString);
        });

        return {
          success: true,
          path,
          replaced: replaceAll ? occurrences : 1,
        };
      },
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
              description: "Key:value pairs to write/overwrite in frontmatter. Values can be string, number, boolean, array, or object.",
            },
            remove: {
              type: "array",
              description: "Array of frontmatter key names to delete. Non-existent keys are ignored.",
              items: { type: "string" },
            },
          },
          required: ["path"],
        },
      },
      handler: async (args) => {
        const path = normalizeVaultPath(args["path"] as string);
        const setValues =
          (args["set"] as Record<string, unknown> | undefined) ?? {};
        const removeKeys = (args["remove"] as string[] | undefined) ?? [];
        checkWritable(path);

        const file = resolveFile(path);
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
          path,
          frontmatter: app.metadataCache.getFileCache(file)?.frontmatter ?? {},
        };
      },
    },

    {
      descriptor: {
        name: "ob_get_note_metadata",
        description: "Get note metadata without content. Faster than ob_read_note when you only need frontmatter/tags/headings. Returns { path, basename, frontmatter, tags, aliases, headings, mtime, ctime, size }.",
        inputSchema: {
          type: "object",
          properties: {
            path: { type: "string", description: "笔记路径" },
          },
          required: ["path"],
        },
      },
      handler: async (args) => getFileMetadata(resolveFile(args["path"] as string)),
    },

    {
      descriptor: {
        name: "ob_get_file_cache",
        description: "Get raw Obsidian metadata cache for a note. Debug use only — prefer ob_get_note_metadata for normal use. Returns { path, cache }.",
        inputSchema: {
          type: "object",
          properties: {
            path: { type: "string", description: "笔记路径" },
          },
          required: ["path"],
        },
      },
      handler: async (args) => {
        const file = resolveFile(args["path"] as string);
        return {
          path: file.path,
          cache: app.metadataCache.getFileCache(file),
        };
      },
    },

    {
      descriptor: {
        name: "ob_resolve_link",
        description: "Resolve a wikilink or relative link using Obsidian's rules. Given a link target and source file, returns the resolved file path. Returns { linkpath, sourcePath, resolved:boolean, file?:{path, basename}, linktext? }.",
        inputSchema: {
          type: "object",
          properties: {
            linkpath: { type: "string", description: "Link target to resolve, e.g. \"Note\" or \"Folder/Note\". Supports wikilinks and relative paths." },
            sourcePath: { type: "string", description: "Source file path for relative resolution. The note that contains the link." },
            omitMdExtension: {
              type: "boolean",
              description: "生成 linktext 时是否省略 .md",
              default: true,
            },
          },
          required: ["linkpath", "sourcePath"],
        },
      },
      handler: async (args) => {
        const linkpath = args["linkpath"] as string;
        const sourcePath = normalizeVaultPath(args["sourcePath"] as string);
        const omitMdExtension =
          (args["omitMdExtension"] as boolean | undefined) ?? true;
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
            linktext: null,
          };
        }

        return {
          linkpath,
          sourcePath,
          resolved: true,
          file: {
            path: destination.path,
            basename: destination.basename,
          },
          linktext: app.metadataCache.fileToLinktext(
            destination,
            sourcePath,
            omitMdExtension
          ),
        };
      },
    },

    {
      descriptor: {
        name: "ob_get_link_index",
        description: "Get resolved and unresolved link index for a note. resolvedLinks maps target path → count; unresolvedLinks maps link text → count. Returns { path, resolvedLinks:{}, unresolvedLinks:{} }.",
        inputSchema: {
          type: "object",
          properties: {
            path: { type: "string", description: "笔记路径" },
          },
          required: ["path"],
        },
      },
      handler: async (args) => {
        const path = normalizeVaultPath(args["path"] as string);
        resolveFile(path);
        return {
          path,
          resolvedLinks: app.metadataCache.resolvedLinks[path] ?? {},
          unresolvedLinks: app.metadataCache.unresolvedLinks[path] ?? {},
        };
      },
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
              description: "Optional folder prefix to limit scope.",
            },
            limit: {
              type: "integer",
              description: "Max tags to return. Default 100, max 500.",
              default: 100,
            },
          },
        },
      },
      handler: async (args) => {
        const folder = normalizeFolderFilter(args["folder"] as string | undefined);
        const limit = Math.max(
          1,
          Math.min((args["limit"] as number | undefined) ?? 100, 500)
        );
        const tags = collectTagCounts(folder);
        return {
          total: tags.length,
          tags: tags.slice(0, limit),
        };
      },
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
              description: "Optional folder prefix to limit search scope.",
            },
            limit: {
              type: "integer",
              description: "Max results. Default 20.",
              default: 20,
            },
            searchContent: {
              type: "boolean",
              description: "Search note body text. Default true.",
              default: true,
            },
            searchFrontmatter: {
              type: "boolean",
              description: "Search raw YAML frontmatter. Default false.",
              default: false,
            },
            caseSensitive: {
              type: "boolean",
              description: "Case-sensitive search. Default false.",
              default: false,
            },
          },
          required: ["query"],
        },
      },
      handler: async (args) => {
        const results = await searchVaultNotes(app, {
          query: args["query"] as string,
          folder: normalizeFolderFilter(args["folder"] as string | undefined),
          limit: args["limit"] as number | undefined,
          searchContent: args["searchContent"] as boolean | undefined,
          searchFrontmatter: args["searchFrontmatter"] as boolean | undefined,
          caseSensitive: args["caseSensitive"] as boolean | undefined,
        });

        return {
          query: args["query"],
          count: results.length,
          results,
        };
      },
    },

    {
      descriptor: {
        name: "ob_move_note",
        description: "Move or rename a note. Auto-updates all incoming links. Auto-creates parent folders for newPath. Returns { success:true, oldPath, newPath }.",
        inputSchema: {
          type: "object",
          properties: {
            oldPath: { type: "string", description: "Current note path. Must exist." },
            newPath: { type: "string", description: "New note path. Parent folders created automatically." },
          },
          required: ["oldPath", "newPath"],
        },
      },
      handler: async (args) => {
        const oldPath = normalizeVaultPath(args["oldPath"] as string);
        const newPath = normalizeVaultPath(args["newPath"] as string);
        checkWritable(oldPath);
        checkWritable(newPath);
        await ensureParentFolder(newPath);
        const file = resolveFile(oldPath);
        await app.fileManager.renameFile(file, newPath);
        return { success: true, oldPath, newPath };
      },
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
              default: false,
            },
          },
          required: ["path"],
        },
      },
      handler: async (args) => {
        const path = normalizeVaultPath(args["path"] as string);
        const permanent = (args["permanent"] as boolean | undefined) ?? false;
        checkWritable(path);
        const file = resolveFile(path);

        if (permanent) {
          await app.vault.delete(file, true);
        } else {
          await app.fileManager.trashFile(file);
        }

        return { success: true, path, permanent };
      },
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
              enum: ["create", "rename", "move", "delete"],
            },
            path: { type: "string", description: "Folder path in vault." },
            newPath: {
              type: "string",
              description: "Required for rename/move. New folder path.",
            },
            permanent: {
              type: "boolean",
              description: "For delete: true = permanent, false (default) = trash.",
              default: false,
            },
          },
          required: ["operation", "path"],
        },
      },
      handler: async (args) => {
        const operation = args["operation"] as string;
        const path = normalizeVaultPath(args["path"] as string);
        const newPath = args["newPath"] as string | undefined;
        const permanent = (args["permanent"] as boolean | undefined) ?? false;
        checkWritable(path);

        if (operation === "create") {
          await ensureFolder(path);
          return { success: true, operation, path };
        }

        const folder = resolveAbstractFile(path);
        if (!(folder instanceof TFolder)) {
          throw new Error(`Folder not found: "${path}"`);
        }

        if (operation === "delete") {
          if (permanent) {
            await app.vault.delete(folder, true);
          } else {
            await app.fileManager.trashFile(folder);
          }
          return { success: true, operation, path, permanent };
        }

        if (!newPath) {
          throw new Error(`newPath is required for "${operation}"`);
        }

        const normalizedNewPath = normalizeVaultPath(newPath);
        checkWritable(normalizedNewPath);
        await ensureParentFolder(normalizedNewPath);
        await app.fileManager.renameFile(folder, normalizedNewPath);
        return {
          success: true,
          operation,
          oldPath: path,
          newPath: normalizedNewPath,
        };
      },
    },
  ];
}
