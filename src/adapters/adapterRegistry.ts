// ─── 适配器注册与能力发现 ─────────────────────────────────────────────────────

import { App } from "obsidian";
import { PluginAdapter } from "../types/plugin";
import { ToolRegistry } from "../core/toolRegistry";
import { DataviewAdapter } from "./dataviewAdapter";
import { TemplaterAdapter } from "./templaterAdapter";

/** 内置适配器列表 */
function createBuiltinAdapters(app: App): PluginAdapter[] {
  return [new DataviewAdapter(app), new TemplaterAdapter(app)];
}

/**
 * 扫描已安装插件，将检测到的适配器的工具注册到 ToolRegistry。
 */
export function registerAdapters(app: App, registry: ToolRegistry): void {
  const adapters = createBuiltinAdapters(app);

  for (const adapter of adapters) {
    if (!adapter.detect(app)) continue;

    const capabilities = adapter.getCapabilities();
    const safeCapabilities = adapter.getSafeCapabilities?.() ?? [];
    const safeNames = new Set(safeCapabilities.map((descriptor) => descriptor.name));
    const rawOnlyCapabilities = capabilities.filter(
      (descriptor) => !safeNames.has(descriptor.name)
    );
    const source = `adapter/${adapter.pluginId}`;

    registry.registerMany(
      rawOnlyCapabilities.map((descriptor) => ({
        descriptor,
        handler: (args) => adapter.call(descriptor.name, args),
      })),
      source
    );

    registry.registerMany(
      safeCapabilities.map((descriptor) => ({
        descriptor,
        handler: (args) => adapter.call(descriptor.name, args),
      })),
      source
    );

    console.log(
      `[MCPBridge] Adapter loaded: "${adapter.pluginId}" (${capabilities.length} raw, ${safeCapabilities.length} safe tools)`
    );
  }
}
