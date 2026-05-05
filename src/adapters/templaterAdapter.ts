// ─── Templater 插件适配器 ─────────────────────────────────────────────────────

import { App, TFile, TFolder, normalizePath } from "obsidian";
import { BasePluginAdapter } from "./base";
import { McpToolDescriptor } from "../types/tool";

interface TemplaterPluginShape {
  templater?: {
    create_new_note_from_template?: (
      template: TFile,
      folder: TFolder,
      filename: string
    ) => Promise<TFile | null | undefined>;
  };
}

export class TemplaterAdapter extends BasePluginAdapter {
  readonly pluginId = "templater-obsidian";

  constructor(app: App) {
    super(app);
  }

  getCapabilities(): McpToolDescriptor[] {
    return [
      {
        name: "templater_create_from_template",
        description:
          "Create a new note from a Templater template. templatePath must point to an existing template file; targetPath is the new note's path (parent folder must exist). The template's Templater syntax (<% %>) is evaluated during creation. Returns { success:true, templatePath, targetPath, path }.",
        inputSchema: {
          type: "object",
          properties: {
            templatePath: {
              type: "string",
              description: "模板文件路径，例如 Templates/Daily.md",
            },
            targetPath: {
              type: "string",
              description: "目标笔记路径，例如 Daily/2026-05-02.md",
            },
          },
          required: ["templatePath", "targetPath"],
        },
      },
    ];
  }

  async call(
    toolName: string,
    args: Record<string, unknown>
  ): Promise<unknown> {
    if (toolName !== "templater_create_from_template") {
      throw new Error(`Unknown Templater tool: "${toolName}"`);
    }

    const plugin = this.getPluginInstance<TemplaterPluginShape>();
    const createFromTemplate =
      plugin?.templater?.create_new_note_from_template;
    if (!createFromTemplate) {
      throw new Error("Templater API not available");
    }

    const templatePath = normalizePath(String(args["templatePath"] ?? ""));
    const targetPath = normalizePath(String(args["targetPath"] ?? ""));
    if (!templatePath) throw new Error("templatePath is required");
    if (!targetPath) throw new Error("targetPath is required");

    const template = this.app.vault.getAbstractFileByPath(templatePath);
    if (!(template instanceof TFile)) {
      throw new Error(`Template not found: "${templatePath}"`);
    }

    const { folderPath, filename } = splitTargetPath(targetPath);
    const folder = folderPath
      ? this.app.vault.getAbstractFileByPath(folderPath)
      : this.app.vault.getRoot();
    if (!(folder instanceof TFolder)) {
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
      path: created?.path ?? targetPath,
    };
  }
}

function splitTargetPath(targetPath: string): {
  folderPath: string;
  filename: string;
} {
  const parts = targetPath.split("/");
  const basename = parts.pop() ?? "";
  const filename = basename.endsWith(".md") ? basename.slice(0, -3) : basename;
  return {
    folderPath: parts.join("/"),
    filename,
  };
}
