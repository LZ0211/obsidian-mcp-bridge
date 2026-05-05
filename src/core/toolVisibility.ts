import { McpBridgeSettings } from "../settings/defaults";
import { RegisteredTool } from "../types/tool";

const BUILTIN_VISIBLE_TOOL_NAMES = new Set([
  "ob_read",
  "ob_write_note",
  "ob_write_metadata",
  "ob_file_ops",
  "ob_search",
  "current_datetime",
  "eval_js",
  "run_python",
  "run_javascript",
  "run_shell",
  "compile_latex_pdf",
  "remote_rag_search",
  "dataview_query",
  "dataview_pages",
  "dataview_evaluate",
  "templater_create_from_template",
  "pipe",
  "pipe_list_tools",
  "pipe_describe_tool",
  "pipe_validate",
  "ob_export_note_html",
  "ob_export_canvas_image",
  "ob_export_note_pdf",
]);

export function isExecutionToolEnabled(
  toolName: string,
  settings: McpBridgeSettings
): boolean {
  if (toolName === "ob_cli_command") {
    return settings.allowCommandExecution;
  }
  if (toolName === "run_python") {
    return settings.enablePythonExecution;
  }
  if (toolName === "run_javascript") {
    return settings.enableJavaScriptExecution;
  }
  if (toolName === "run_shell") {
    return settings.enableShellExecution;
  }
  if (toolName === "compile_latex_pdf") {
    return settings.enableLatexCompilation;
  }
  return true;
}

export function isToolVisible(
  registered: RegisteredTool,
  settings: McpBridgeSettings
): boolean {
  if (!isExecutionToolEnabled(registered.descriptor.name, settings)) {
    return false;
  }

  return (
    BUILTIN_VISIBLE_TOOL_NAMES.has(registered.descriptor.name) ||
    registered.source.startsWith("inject/")
  );
}
