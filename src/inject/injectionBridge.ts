// ─── 外部插件注入接口 ─────────────────────────────────────────────────────────
//
// 【设计目标】
//   其他 Obsidian 插件只需通过 window.__mcpBridge__ 拿到此接口，
//   即可在运行时向 MCP Bridge 注册自己的工具函数，
//   无需修改 MCP Bridge 本体，也无需声明适配器。
//
// 【其他插件使用示例】
//
//   // 在你的插件 onload() 中：
//   const bridge = (window as any).__mcpBridge__;
//   if (bridge) {
//     bridge.registerTool(
//       {
//         name: "my_plugin_do_something",
//         description: "做某件事",
//         inputSchema: {
//           type: "object",
//           properties: {
//             target: { type: "string", description: "目标笔记路径" }
//           },
//           required: ["target"]
//         }
//       },
//       async (args) => {
//         // 在这里调用你的插件内部逻辑
//         return { result: "done" };
//       }
//     );
//   }
//
//   // 在你的插件 onunload() 中：
//   const bridge = (window as any).__mcpBridge__;
//   if (bridge) {
//     bridge.unregisterTool("my_plugin_do_something");
//     // 或批量：
//     bridge.unregisterBySource("inject/my-plugin-id");
//   }

import { ToolRegistry } from "../core/toolRegistry";
import { McpToolDescriptor, McpToolHandler } from "../types/tool";
import { InjectedTool } from "../types/plugin";

/** 暴露给外部插件的注入接口类型，可通过 window.__mcpBridge__ 访问 */
export interface McpInjectionBridge {
  /** MCP Bridge 版本，供外部插件做兼容检查 */
  readonly version: string;

  /**
   * 注册单个工具。
   * @param descriptor 工具描述符
   * @param handler    工具执行函数
   * @param sourceId   可选：来源标识（建议传入你的插件 ID），用于后续批量注销
   */
  registerTool(
    descriptor: McpToolDescriptor,
    handler: McpToolHandler,
    sourceId?: string
  ): void;

  /**
   * 批量注册工具。
   * @param tools    工具列表
   * @param sourceId 来源标识
   */
  registerTools(tools: InjectedTool[], sourceId?: string): void;

  /**
   * 注销单个工具。
   */
  unregisterTool(name: string): void;

  /**
   * 注销某来源的全部工具（插件 unload 时调用）。
   * @param sourceId 与注册时传入的 sourceId 相同
   */
  unregisterBySource(sourceId: string): void;

  /**
   * 查询当前已注册的所有工具（含来源信息）。
   */
  listTools(): Record<string, string[]>;
}

/**
 * InjectionBridge 实现。
 * 在 main.ts onload() 中实例化并挂载到 window.__mcpBridge__。
 */
export class InjectionBridge implements McpInjectionBridge {
  readonly version: string;
  private registry: ToolRegistry;

  constructor(version: string, registry: ToolRegistry) {
    this.version = version;
    this.registry = registry;
  }

  registerTool(
    descriptor: McpToolDescriptor,
    handler: McpToolHandler,
    sourceId = "inject/unknown"
  ): void {
    // 确保注入来源有统一前缀，便于审计
    const source = sourceId.startsWith("inject/")
      ? sourceId
      : `inject/${sourceId}`;
    this.registry.register(descriptor, handler, source);
    console.log(`[MCPBridge] External tool registered: "${descriptor.name}" from "${source}"`);
  }

  registerTools(tools: InjectedTool[], sourceId = "inject/unknown"): void {
    const source = sourceId.startsWith("inject/")
      ? sourceId
      : `inject/${sourceId}`;
    for (const tool of tools) {
      this.registry.register(tool.descriptor, tool.handler, source);
    }
    console.log(
      `[MCPBridge] ${tools.length} tools registered from "${source}"`
    );
  }

  unregisterTool(name: string): void {
    this.registry.unregister(name);
  }

  unregisterBySource(sourceId: string): void {
    const source = sourceId.startsWith("inject/")
      ? sourceId
      : `inject/${sourceId}`;
    this.registry.unregisterBySource(source);
    console.log(`[MCPBridge] Unregistered all tools from "${source}"`);
  }

  listTools(): Record<string, string[]> {
    return this.registry.listBySource();
  }
}