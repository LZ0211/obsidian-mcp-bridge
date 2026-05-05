// ─── 适配器基类 ───────────────────────────────────────────────────────────────

import { App } from "obsidian";
import { PluginAdapter } from "../types/plugin";
import { McpToolDescriptor } from "../types/tool";

export abstract class BasePluginAdapter implements PluginAdapter {
  abstract readonly pluginId: string;
  protected app: App;

  constructor(app: App) {
    this.app = app;
  }

  detect(app: App): boolean {
    const plugins = (
      app as unknown as {
        plugins: { enabledPlugins: Set<string> };
      }
    ).plugins;
    return plugins.enabledPlugins.has(this.pluginId);
  }

  abstract getCapabilities(): McpToolDescriptor[];
  abstract call(
    toolName: string,
    args: Record<string, unknown>
  ): Promise<unknown>;

  /** 获取第三方插件实例（类型不安全，运行时访问） */
  protected getPluginInstance<T = unknown>(): T | undefined {
    return (
      this.app as unknown as {
        plugins: { plugins: Record<string, unknown> };
      }
    ).plugins.plugins[this.pluginId] as T | undefined;
  }
}