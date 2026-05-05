---
name: workflow
description: MCP 工作流编排语法与方法论。当任务可表达为固定多步流程（搜索→过滤→读取→写入/导出）且中间结果不需要 LLM 阅读判断时使用 pipe，用 ${} 模板表达式在工具间传递数据，减少 token 和往返调用。
---

# MCP 工作流编排 (pipe)

`pipe` 工具可以让 LLM 从"搬运工"变成"写脚本的人"：一次定义步骤序列（工具调用 + 轻量变形），引擎执行全流程，只返回最终结果。

## 何时用 / 何时不用

**核心判断：pipe 通过消除中间结果的上下文传输来省 token。中间数据越大、步骤越多，收益越高。但如果中间结果本身需要 LLM 理解，就不适合。**

### 适合用 pipe

| 场景 | 示例 |
|------|------|
| 中间数据量大，且 LLM 不需要"看"它 | 搜索返回 50 条笔记 → 只取前 3 条路径 → 导出。50 条笔记的全文不进上下文 |
| 步骤链条确定，无分支判断 | 搜索 → 读取 → 导出，流程固定 |
| 工具输出格式已知、可预测 | 之前用过该工具，知道返回 `{files: [{path, score, ...}]}` |
| 批量同构操作 | 对搜索结果的前 N 个依次执行相同处理 |
| 需要在工具间做简单数据整形 | 搜索后过滤 score>0.5、提取 path 字段、拼接文件名 |

### 不适合用 pipe

| 场景 | 原因 | 正确做法 |
|------|------|----------|
| **单步操作** | 无中间结果可省，多一层开销 | 直接调工具 |
| **工具输出格式不确定** | 不知道字段名就没法写 `${}` 引用 | 先单独调用一次看输出形状，再决定能否 pipe |
| **中间结果需要 LLM 理解** | pipe 不把中间数据送回 LLM，无法做语义判断 | 分步调用，让 LLM 阅读中间结果后再决定下一步 |
| **下一步取决于内容的语义** | "如果文章讲的是技术方案就导出，否则跳过"——这需要 LLM 读内容 | 先读到上下文，LLM 判断，再决定 |
| **只有 2 步且中间数据很小** | 例如读一个布尔值 → 根据布尔值做操作，中间就几字节 | 直接分两次调，pipe 的收益抵不上思维负担 |
| **流程本身不确定** | 还不知道第二步要调什么工具，取决于第一步的返回 | 先调第一步，看结果再写第二步 |
| **需要智能错误恢复** | pipe 失败会中止全流程，无法针对性重试 | 分步调用，LLM 根据错误调整策略 |
| **首次探索某个工具** | 不知道输出长什么样 | 先单独调一次，确认返回结构，后续再编排 |

### 折中：分段 pipe

复杂工作流不必全塞进一个 pipe。把流程切成几段，段内简单步骤用 pipe 串行，段间交还 LLM 做判断：

```
pipe 第 1 段: 搜索 → 变形 → 读取（拿到几篇候选笔记内容）
↓ 返回内容给 LLM
LLM 阅读理解，判断哪篇最相关
↓
pipe 第 2 段: 导出选中笔记 + 写入摘要
```

这样 pipe 处理机械的数据流，LLM 处理需要判断力的决策点。

## 步骤类型

两种步骤可混合使用：

### tool 步骤 — 调用已注册工具

```json
{ "tool": "工具名", "params": { ... }, "id": "别名" }
```

- `tool` — 已注册工具名；可以是 MCP 直接暴露的工具，也可以是仅供 pipe/内部使用的底层工具（必填）
- `params` — 参数对象。字符串值可嵌 `${expr}` 模板表达式（可选）
- `id` — 别名，供后续步骤用 `${id}` 引用（可选）
- `when` — 条件表达式；为假时跳过本步骤并在 trace 中记录 `skipped: true`（可选）

### transform 步骤 — 纯数据变形（无 IO，轻量脚本，可选）

```json
{ "transform": "${prev.pluck('path')}", "id": "别名" }
```

- `transform` — 表达式模板字符串（必填），求值结果作为本步骤输出
- `id` — 别名（可选）
- `when` — 条件表达式；为假时跳过本步骤（可选）

`when` 是轻量机械分支，不是语义判断。被跳过步骤的 `id` 不会写入作用域；如果需要复杂 `else` 或内容判断，分段 pipe，把中间结果交还 LLM。

**可选用，可多个连续。** 不强制每个 tool 之间必须有，也不需要只用一个。多个 transform 串联实现复杂数据变换，每个做一步简单操作：

```json
{ "steps": [
  { "tool": "ob_search_notes", "params": { "query": "..." }, "id": "r" },
  { "transform": "${r.where('score', '>', 0.5)}", "id": "good" },
  { "transform": "${good.take(5)}", "id": "top5" },
  { "transform": "${top5.pluck('path')}", "id": "paths" },
  { "tool": "ob_export_note_html", "params": { "path": "${paths[0]}" } }
]}
```

~微秒级，不走 MCP。真正复杂的逻辑仍交还 LLM 分段处理。

## ${} 表达式语法

表达式是 **JS 子集**，嵌入在 params 字符串值或 transform 中。

### 变量引用

| 表达式 | 含义 |
|--------|------|
| `${prev}` | 上一步完整结果 |
| `${prev.path}` | 上一步结果的 path 字段 |
| `${prev.files[0]}` | 上一步结果的 files 数组第 0 项 |
| `${prev.files[0].name}` | 链式属性访问 |
| `${results}` | id="results" 步骤的完整结果 |
| `${results.count}` | 命名步骤结果的 count 字段 |

**注意 agent-safe 工具的 envelope：** `ob_search`、`ob_read` 等 agent-safe 工具通常返回 `{ ok, action, data, hints }`。搜索结果路径一般是 `${search.data.results[0].path}`，不是 `${search.results[0].path}`。首次使用某个工具时，先单独调用一次确认输出形状。

### 运算符

| 运算符 | 示例 |
|--------|------|
| `+`, `-` | `${a + b}`, `${count - 1}` |
| `>`, `<`, `>=`, `<=` | `${score > 0.8}` |
| `==`, `!=` | `${status == "ok"}` |
| `&&`, `||`, `!` | `${ok && score > 0.5}`, `${!empty}` |
| `? :` (三元) | `${ok ? value : "default"}` |

### 内置方法

方法在数组或对象上调用：

| 方法 | 说明 | 示例 |
|------|------|------|
| `.first()` | 数组首元素 | `${files.first()}` |
| `.last()` | 数组尾元素 | `${files.last()}` |
| `.take(n)` | 取前 n 个 | `${files.take(3)}` |
| `.skip(n)` | 跳过前 n 个 | `${files.skip(1)}` |
| `.pluck("f")` | 提取字段为数组 | `${files.pluck("path")}` |
| `.where("f","op",v)` | 按条件过滤 | `${files.where("score", ">", 0.8)}` |
| `.join(",")` | 数组连接为字符串 | `${tags.join(", ")}` |
| `.concat(arr)` | 合并数组 | `${a.concat(b)}` |
| `.compact()` | 移除 null/undefined | `${items.compact()}` |
| `.uniqueBy("f")` | 按字段去重，保留首个 | `${items.uniqueBy("path")}` |
| `.sortBy("f","desc")` | 按字段排序 | `${items.sortBy("score", "desc")}` |
| `.length` | 数组/字符串长度 | `${files.length}` |

### 模板字符串

混合字面量和表达式：

```
"vault/${folder}/${name}.html"  →  "vault/projects/plan.html"
```

如果整个字符串正好是一个表达式，会保留原始类型：

```json
{ "transform": "${search.data.results.take(3)}", "id": "top3" }
```

这里 `top3` 是数组，不是字符串。只有混合字面量时才会强制转成字符串。

## 常见模式

### 搜索 → 变形 → 导出（transform 在工具之间整形数据）

```json
{ "steps": [
  { "tool": "ob_search", "params": { "action": "text", "query": "日报", "limit": 10 }, "id": "r" },
  { "transform": "${r.data.results.where('score', '>', 0.5).take(3).pluck('path')}", "id": "paths" },
  { "tool": "ob_export_note_html", "params": { "path": "${paths[0]}", "clean": true } },
  { "tool": "ob_export_note_html", "params": { "path": "${paths[1]}", "clean": true } }
]}
```

### 搜索 → 读取 → 导出

```json
{ "steps": [
  { "tool": "ob_search", "params": { "action": "text", "query": "项目方案", "limit": 5 }, "id": "r" },
  { "tool": "ob_export_note_html", "params": { "path": "${r.data.results[0].path}", "clean": true } }
]}
```

### 搜索 → 转换 HTML → 直接消费（pipe 流水线，不写文件）

```json
{ "steps": [
  { "tool": "ob_search", "params": { "action": "text", "query": "项目方案", "limit": 5 }, "id": "r" },
  { "tool": "ob_export_note_html", "params": { "path": "${r.data.results[0].path}", "clean": true, "returnContent": true }, "id": "html" },
  { "transform": "${html.content}" }
]}
```
`returnContent: true` 跳过文件写入，HTML 直接通过 `${html.content}` 传递给下一步。

### 合并候选集 → 去重排序 → 批量读取

```json
{ "steps": [
  { "tool": "ob_search", "params": { "action": "text", "query": "alpha", "limit": 10 }, "id": "alpha" },
  { "tool": "ob_search", "params": { "action": "text", "query": "beta", "limit": 10 }, "id": "beta" },
  { "transform": "${alpha.data.results.concat(beta.data.results).compact().uniqueBy('path').sortBy('score', 'desc').take(5)}", "id": "merged" },
  { "tool": "ob_read", "when": "${merged.length > 0}", "params": { "action": "batch_get", "paths": "${merged.pluck('path')}" } }
]}
```

### 读取 → 分析 → 写入

```json
{ "steps": [
  { "tool": "ob_read", "params": { "action": "get", "path": "projects/todo.md" }, "id": "src" },
  { "tool": "ob_process_text", "params": { "text": "${src.data.content}", "op": "summarize" }, "id": "summary" },
  { "tool": "ob_write_note", "params": { "action": "create_or_replace", "path": "projects/summary.md", "content": "${summary.result}" } }
]}
```

### 批量导出（取搜索结果前 3 个）

```json
{ "steps": [
  { "tool": "ob_search", "params": { "action": "text", "query": "日报" }, "id": "q" },
  { "tool": "ob_export_note_html", "params": { "path": "${q.data.results[0].path}", "clean": true } },
  { "tool": "ob_export_note_html", "params": { "path": "${q.data.results[1].path}", "clean": true } },
  { "tool": "ob_export_note_html", "params": { "path": "${q.data.results[2].path}", "clean": true } }
]}
```

### 带条件逻辑

```json
{ "steps": [
  { "tool": "ob_read", "params": { "action": "metadata", "path": "config.md" }, "id": "cfg" },
  { "tool": "ob_export_note_html", "params": { "path": "${cfg.data.metadata.type == 'report' ? 'reports/latest' : 'notes/latest'}", "clean": true } }
]}
```

## 错误处理

`pipe` 失败时返回结构化错误，包含：

```json
{
  "error": "步骤 3 \"ob_read_note\" 执行失败: 文件未找到",
  "trace": [
    { "step": 1, "tool": "ob_search_notes", "ok": true, "ms": 23, "summary": "array[5]" },
    { "step": 2, "tool": "ob_get_metadata", "ok": true, "ms": 8, "summary": "{tags, ctime, ...}" }
  ],
  "failedStep": {
    "tool": "ob_read_note",
    "params": { "path": "/missing.md" },
    "error": "文件未找到"
  },
  "stack": "步骤 3 \"ob_read_note\" 执行失败: 文件未找到\n  ✓ [1] ob_search_notes (23ms) → array[5]\n  ✓ [2] ob_get_metadata (8ms) → {tags, ctime, ...}\n  ✗ [3] ob_read_note → 文件未找到"
}
```

- `trace` — 失败前已成功的步骤（不含数据，省 token）
- `failedStep` — 失败步骤的上下文和错误信息
- `stack` — 人类可读的错误栈
