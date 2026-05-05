// ─── 工具注册中心 ─────────────────────────────────────────────────────────────
// 所有 MCP 工具（内置 + 适配器 + 外部注入）统一在此注册和查询

import {
  McpToolDescriptor,
  McpToolDescriptorFactory,
  McpToolHandler,
  RegisteredTool,
} from "../types/tool";

export class ToolRegistry {
  private tools: Map<string, RegisteredTool> = new Map();

  /**
   * 注册一个工具。
   * @param descriptor 工具描述符（名称、说明、schema）
   * @param handler    工具执行函数
   * @param source     来源标识，例如 "obsidian/vault"、"adapter/dataview"、"inject/my-plugin"
   */
  register(
    descriptor: McpToolDescriptor | McpToolDescriptorFactory,
    handler: McpToolHandler,
    source: string
  ): void {
    const resolveDescriptor = (): McpToolDescriptor =>
      typeof descriptor === "function" ? descriptor() : descriptor;
    const descriptorSnapshot = resolveDescriptor();

    if (this.tools.has(descriptorSnapshot.name)) {
      console.warn(
        `[MCPBridge] Tool "${descriptorSnapshot.name}" already registered from "${
          this.tools.get(descriptorSnapshot.name)!.source
        }", overwriting with source "${source}".`
      );
    }
    this.tools.set(descriptorSnapshot.name, {
      get descriptor() {
        return resolveDescriptor();
      },
      handler,
      source,
    });
  }

  /**
   * 批量注册工具。
   */
  registerMany(
    items: Array<{
      descriptor: McpToolDescriptor | McpToolDescriptorFactory;
      handler: McpToolHandler;
    }>,
    source: string
  ): void {
    for (const item of items) {
      this.register(item.descriptor, item.handler, source);
    }
  }

  /**
   * 注销一个工具。
   */
  unregister(name: string): boolean {
    return this.tools.delete(name);
  }

  /**
   * 注销某一来源注册的所有工具。
   */
  unregisterBySource(source: string): void {
    for (const [name, tool] of this.tools.entries()) {
      if (tool.source === source) {
        this.tools.delete(name);
      }
    }
  }

  /**
   * 查找工具处理器。
   */
  resolve(name: string): RegisteredTool | undefined {
    return this.tools.get(name);
  }

  /**
   * 返回全部工具描述符列表（用于 tools/list 接口）。
   */
  listDescriptors(): McpToolDescriptor[] {
    return Array.from(this.tools.values()).map((t) => t.descriptor);
  }

  /**
   * 返回全部已注册工具（包含来源与暴露层级）。
   */
  listRegistered(): RegisteredTool[] {
    return Array.from(this.tools.values());
  }

  /**
   * 按来源列出工具。
   */
  listBySource(): Record<string, string[]> {
    const result: Record<string, string[]> = {};
    for (const [name, tool] of this.tools.entries()) {
      if (!result[tool.source]) result[tool.source] = [];
      result[tool.source].push(name);
    }
    return result;
  }
}
