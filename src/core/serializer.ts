// ─── 安全序列化工具 ───────────────────────────────────────────────────────────
// 处理第三方插件返回值中可能存在的循环引用、DOM 对象、函数等不可序列化内容

const MAX_DEPTH = 8;

/**
 * 将任意值安全地转换为可 JSON 序列化的纯值。
 * 遇到函数、DOM 节点、循环引用均跳过或替换为占位符。
 */
export function safeSerialize(
  value: unknown,
  depth = 0,
  seen = new WeakSet<object>()
): unknown {
  if (depth > MAX_DEPTH) return "[MaxDepthReached]";

  if (value === null || value === undefined) return value;

  const type = typeof value;

  if (type === "string" || type === "number" || type === "boolean") {
    return value;
  }

  if (type === "function") return "[Function]";
  if (type === "symbol") return "[Symbol]";
  if (type === "bigint") return value.toString();

  // DOM 节点
  if (typeof Node !== "undefined" && value instanceof Node) {
    return "[DOMNode]";
  }

  if (Array.isArray(value)) {
    return value.map((item) => safeSerialize(item, depth + 1, seen));
  }

  if (type === "object") {
    return serializeObject(value as Record<string, unknown>, depth, seen);
  }

  return String(value);
}

function serializeObject(
  obj: Record<string, unknown>,
  depth: number,
  seen: WeakSet<object>
): unknown {
  if (seen.has(obj)) return "[Circular]";
  seen.add(obj);

  const result: Record<string, unknown> = {};
  for (const key of Object.keys(obj)) {
    try {
      const val = obj[key];
      if (typeof val === "function") continue;
      result[key] = safeSerialize(val, depth + 1, seen);
    } catch {
      result[key] = "[SerializeError]";
    }
  }
  return result;
}
