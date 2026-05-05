// ─── 插件相关类型 ─────────────────────────────────────────────────────────────

import { App } from "obsidian";
import { McpToolDescriptor, McpToolHandler } from "./tool";

/** 第三方插件适配器接口 */
export interface PluginAdapter {
  /** 对应第三方插件的 ID */
  readonly pluginId: string;
  /** 检测该插件是否已安装并激活 */
  detect(app: App): boolean;
  /** 返回本适配器暴露的工具列表 */
  getCapabilities(): McpToolDescriptor[];
  /** 返回适合智能体默认使用的压缩工具列表 */
  getSafeCapabilities?(): McpToolDescriptor[];
  /** 调用工具 */
  call(toolName: string, args: Record<string, unknown>): Promise<unknown>;
}

/** 外部插件注入的工具条目（供 InjectionBridge 使用） */
export interface InjectedTool {
  descriptor: McpToolDescriptor;
  handler: McpToolHandler;
}
