// ─── 命令工具注册 ─────────────────────────────────────────────────────────────

import { App } from "obsidian";
import { McpToolDescriptor, McpToolHandler } from "../types/tool";
import { McpBridgeSettings } from "../settings/defaults";

type ToolEntry = { descriptor: McpToolDescriptor; handler: McpToolHandler };

export function createCommandTools(
  app: App,
  getSettings: () => McpBridgeSettings
): ToolEntry[] {
  type ObsidianHotkey = { modifiers: string[]; key: string };
  type ObsidianCommand = {
    id: string;
    name: string;
    icon?: string;
    hotkeys?: ObsidianHotkey[];
    callback?: unknown;
    checkCallback?: unknown;
    editorCallback?: unknown;
  };

  function getAllCommands(): ObsidianCommand[] {
    return Object.values(
      (
        app as unknown as {
          commands: { commands: Record<string, ObsidianCommand> };
        }
      ).commands.commands
    );
  }

  function formatHotkey(hotkey: ObsidianHotkey): string {
    const modifiers = hotkey.modifiers?.join("+");
    return modifiers ? `${modifiers}+${hotkey.key}` : hotkey.key;
  }

  function getCustomHotkeys(commandId: string): ObsidianHotkey[] {
    const hotkeyManager = app as unknown as {
      hotkeyManager?: { customKeys?: Record<string, ObsidianHotkey[]> };
    };
    return hotkeyManager.hotkeyManager?.customKeys?.[commandId] ?? [];
  }

  function toCommandDoc(command: ObsidianCommand): Record<string, unknown> {
    const defaultHotkeys = command.hotkeys ?? [];
    const customHotkeys = getCustomHotkeys(command.id);
    const source =
      command.id.includes(":") ? command.id.split(":")[0] : "core";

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
        default: defaultHotkeys.map(formatHotkey),
      },
    };
  }

  function executeObsidianCommand(commandId: string): { commandId: string; success: boolean } {
    if (!getSettings().allowCommandExecution) {
      throw new Error("Command execution is disabled in settings.");
    }

    const command = getAllCommands().find((item) => item.id === commandId);
    if (!command) {
      throw new Error(`Unknown command id: "${commandId}"`);
    }

    const success = (
      app as unknown as {
        commands: { executeCommandById: (id: string) => boolean };
      }
    ).commands.executeCommandById(commandId);

    return { commandId, success };
  }

  return [
    // ── cli_command_docs（官方 CLI 对齐）
    {
      descriptor: {
        name: "ob_cli_command_docs",
        description: "List or look up Obsidian commands. Pass \"id\" to get one command's full details. Pass \"filter\" (keyword search in id/name) or \"prefix\" (id starts with) to list matching commands. Returns { command } for single id lookup, or { count, commands } for list queries.",
        inputSchema: {
          type: "object",
          properties: {
            id: {
              type: "string",
              description: "可选：指定命令 ID，返回单个命令文档",
            },
            filter: {
              type: "string",
              description: "可选：按命令 ID 或名称关键词过滤",
            },
            prefix: {
              type: "string",
              description: "可选：按命令 ID 前缀过滤",
            },
            limit: {
              type: "integer",
              description: "可选：最大返回数量，默认 100",
              default: 100,
            },
          },
        },
      },
      handler: async (args) => {
        const id = (args["id"] as string | undefined)?.trim();
        const filter = (args["filter"] as string | undefined)?.trim().toLowerCase();
        const prefix = (args["prefix"] as string | undefined)?.trim().toLowerCase();
        const limit = Math.max(
          1,
          Math.min((args["limit"] as number | undefined) ?? 100, 1000)
        );

        const allCommands = getAllCommands();
        if (id) {
          const command = allCommands.find((item) => item.id === id);
          if (!command) {
            throw new Error(`Unknown command id: "${id}"`);
          }
          return { command: toCommandDoc(command) };
        }

        const commands = allCommands
          .filter((cmd) =>
            prefix ? cmd.id.toLowerCase().startsWith(prefix) : true
          )
          .filter((cmd) =>
            filter
              ? cmd.id.toLowerCase().includes(filter) ||
                cmd.name.toLowerCase().includes(filter)
              : true
          )
          .slice(0, limit)
          .map((cmd) => toCommandDoc(cmd));

        return { count: commands.length, commands };
      },
    },

    // ── cli_command（官方 CLI 对齐）
    {
      descriptor: {
        name: "ob_cli_command",
        description: "Execute an Obsidian command by its ID. Requires allowCommandExecution=true in settings. Use ob_cli_command_docs to discover available commands first. Returns { success:true, commandId }.",
        inputSchema: {
          type: "object",
          properties: {
            id: { type: "string", description: "命令 ID" },
          },
          required: ["id"],
        },
      },
      handler: async (args) => executeObsidianCommand(args["id"] as string),
    },

    // ── list_installed_plugins
    {
      descriptor: {
        name: "ob_list_installed_plugins",
        description: "列出已安装社区插件及启用状态。→ { count, plugins:[{id,name,version,description,enabled}] }",
        inputSchema: { type: "object", properties: {} },
      },
      handler: async () => {
        const plugins = (
          app as unknown as {
            plugins: {
              manifests: Record<
                string,
                { id: string; name: string; version: string; description: string }
              >;
              enabledPlugins: Set<string>;
            };
          }
        ).plugins;

        const list = Object.values(plugins.manifests).map((m) => ({
          id: m.id,
          name: m.name,
          version: m.version,
          description: m.description,
          enabled: plugins.enabledPlugins.has(m.id),
        }));

        return { count: list.length, plugins: list };
      },
    },
  ];
}
