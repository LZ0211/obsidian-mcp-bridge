// ─── Workspace 工具注册 ───────────────────────────────────────────────────────

import { App, TFile, normalizePath } from "obsidian";
import { McpToolDescriptor, McpToolHandler } from "../types/tool";

type ToolEntry = { descriptor: McpToolDescriptor; handler: McpToolHandler };

export function createWorkspaceTools(app: App): ToolEntry[] {
  return [
    // ── get_active_note
    {
      descriptor: {
        name: "ob_get_active_note",
        description: "Get the currently active (focused) note in Obsidian. Returns { active:{path, basename, content, frontmatter, tags} } or { active:null } if no file is open.",
        inputSchema: { type: "object", properties: {} },
      },
      handler: async () => {
        const file = app.workspace.getActiveFile();
        if (!file) return { active: null };
        const content = await app.vault.read(file);
        const cache = app.metadataCache.getFileCache(file);
        return {
          active: {
            path: file.path,
            basename: file.basename,
            content,
            frontmatter: cache?.frontmatter ?? {},
            tags: cache?.tags?.map((t) => t.tag) ?? [],
          },
        };
      },
    },

    // ── open_note
    {
      descriptor: {
        name: "ob_open_note",
        description: "Open a note in Obsidian's workspace (UI only, does not return content). Set newLeaf:true to open in a new tab. Returns { success:true, opened }.",
        inputSchema: {
          type: "object",
          properties: {
            path: { type: "string", description: "笔记路径" },
            newLeaf: {
              type: "boolean",
              description: "是否在新标签页打开，默认 false",
              default: false,
            },
          },
          required: ["path"],
        },
      },
      handler: async (args) => {
        const path = normalizePath(args["path"] as string);
        const newLeaf = (args["newLeaf"] as boolean | undefined) ?? false;
        const file = app.vault.getAbstractFileByPath(path);
        if (!file || !(file instanceof TFile)) {
          throw new Error(`File not found: "${path}"`);
        }
        await app.workspace.getLeaf(newLeaf).openFile(file);
        return { success: true, opened: path };
      },
    },

    // ── list_open_tabs
    {
      descriptor: {
        name: "ob_list_open_tabs",
        description: "List all currently open file tabs in the Obsidian workspace. Each tab shows path and active (boolean). Returns { count, tabs:[{path, active}] }.",
        inputSchema: { type: "object", properties: {} },
      },
      handler: async () => {
        const leaves: Array<{ path: string; active: boolean }> = [];
        const activeFile = app.workspace.getActiveFile();
        app.workspace.iterateAllLeaves((leaf) => {
          const view = leaf.view;
          // 获取 view 中的 file（类型安全访问）
          const file = (view as { file?: TFile }).file;
          if (file instanceof TFile) {
            leaves.push({
              path: file.path,
              active: file.path === activeFile?.path,
            });
          }
        });
        return { count: leaves.length, tabs: leaves };
      },
    },

    {
      descriptor: {
        name: "ob_list_workspace_leaves",
        description: "List all workspace leaves (panels/tabs). Optionally filter by viewType (e.g. \"markdown\", \"canvas\", \"search\"). Returns { count, leaves:[{viewType, path, active}] }.",
        inputSchema: {
          type: "object",
          properties: {
            viewType: {
              type: "string",
              description: "可选：仅返回指定 viewType 的 leaves",
            },
          },
        },
      },
      handler: async (args) => {
        const viewType = (args["viewType"] as string | undefined)?.trim();
        const activeFile = app.workspace.getActiveFile();
        const leaves: Array<{
          viewType: string;
          path: string | null;
          active: boolean;
        }> = [];

        app.workspace.iterateAllLeaves((leaf) => {
          const currentViewType = leaf.view.getViewType();
          if (viewType && currentViewType !== viewType) return;
          const file = (leaf.view as { file?: TFile }).file;
          leaves.push({
            viewType: currentViewType,
            path: file instanceof TFile ? file.path : null,
            active: file instanceof TFile ? file.path === activeFile?.path : false,
          });
        });

        return {
          count: leaves.length,
          leaves,
        };
      },
    },
  ];
}
