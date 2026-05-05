# MCP Bridge Tools

## Service

- Base URL: `http://127.0.0.1:27124`
- MCP HTTP endpoint: `POST http://127.0.0.1:27124/`
- Alternate MCP HTTP endpoint: `POST http://127.0.0.1:27124/mcp`
- Health check: `GET /health`
- List tools: `GET /mcp/tools`
- Call tool: `POST /mcp/call`
- List tool sources: `GET /mcp/sources`
- Audit log: `GET /mcp/audit` when `developerMode=true`

## Settings

- `port`: HTTP port
- `enableAuditLog`: record tool calls
- `writableFolders`: write whitelist; empty means whole vault is writable
- `allowCommandExecution`: enables `ob_cli_command`
- `enablePythonExecution`: enables `run_python`; default `false`
- `enableJavaScriptExecution`: enables `run_javascript`; default `false`
- `enableShellExecution`: enables `run_shell`; default `false`
- `enableLatexCompilation`: enables `compile_latex_pdf`; default `false`
- `pythonCommand`: Python executable, default `python`
- `nodeCommand`: Node.js executable, default `node`
- `shellCommand`: shell executable, default `powershell`
- `defaultLatexEngine`: default LaTeX engine, default `xelatex`
- `defaultExecutionTimeoutMs`: default timeout for Python/JavaScript/Shell
- `defaultLatexTimeoutMs`: default timeout for LaTeX compilation
- `maxOutputBytes`: stdout/stderr truncation limit per stream
- `developerMode`: enables `/mcp/audit`

## Call Format

For MCP clients using HTTP transport, point them at the base endpoint:

```text
http://127.0.0.1:27124/
```

Standard MCP flow on the HTTP endpoint:

1. `initialize`
2. `notifications/initialized`
3. `tools/list`
4. `tools/call`

The legacy helper endpoints `/mcp/tools` and `/mcp/call` are still available for manual debugging only.

## Tool Exposure

- MCP now exposes a fixed lightweight tool set instead of a configurable raw/all switch.
- Exposed tools include high-value aggregate tools, `pipe`, script execution tools when enabled, and a small set of safe plugin integrations.
- Low-level Obsidian API wrappers remain registered internally for `pipe` recipes but are not exposed as direct MCP tools.

Execution tools remain hidden until their specific enable setting is true:

- `run_python`
- `run_javascript`
- `run_shell`
- `compile_latex_pdf`

## Agent-Safe Tools

Agent-safe tools return a JSON envelope:

```json
{
  "ok": true,
  "action": "get",
  "data": {
    "path": "Inbox/Example.md",
    "content": "..."
  },
  "hints": ["Use ob_search if the path is ambiguous."]
}
```

Failure envelope:

```json
{
  "ok": false,
  "action": "get",
  "error": {
    "code": "NOT_FOUND",
    "message": "Note not found: \"Inbox/Missing.md\""
  },
  "hints": ["Search by title or omit the .md extension."]
}
```

### `ob_read`

- Read note content, batch notes, metadata, or link indexes.
- Actions: `get`, `batch_get`, `metadata`, `links`.

```json
{
  "action": "get",
  "path": "Inbox/Example"
}
```

```json
{
  "action": "batch_get",
  "paths": ["Inbox/A.md", "Projects/B.md"]
}
```

### `ob_write_note`

- Create, overwrite, append, or exact-replace note body content.
- Actions: `create_or_replace`, `append`, `replace`.

```json
{
  "action": "append",
  "path": "Inbox/Example.md",
  "content": "\n- Follow up"
}
```

```json
{
  "action": "replace",
  "path": "Inbox/Example.md",
  "oldString": "old text",
  "newString": "new text",
  "replaceAll": false
}
```

### `ob_write_metadata`

- Update frontmatter only; does not alter note body content.
- Action: `update_frontmatter`.

```json
{
  "action": "update_frontmatter",
  "path": "Inbox/Example.md",
  "set": {
    "status": "done"
  },
  "remove": ["draft"]
}
```

### `ob_file_ops`

- Move, rename, or delete notes using exact paths.
- Actions: `move`, `delete`.

```json
{
  "action": "move",
  "path": "Inbox/Example.md",
  "targetPath": "Archive/Example.md"
}
```

### `ob_search`

- Search text, list tags, find related notes, or bridge two notes.
- Actions: `text`, `tags`, `related`, `bridge`.

```json
{
  "action": "text",
  "query": "project alpha",
  "folder": "Projects/",
  "limit": 10
}
```

```json
{
  "action": "related",
  "path": "Projects/Alpha.md",
  "limit": 5
}
```

Request:

```json
{
  "name": "ob_read_note",
  "arguments": {
    "path": "Inbox/Example.md"
  }
}
```

Success response:

```json
{
  "content": [
    {
      "type": "text",
      "text": "{\"path\":\"Inbox/Example.md\",\"content\":\"...\"}"
    }
  ]
}
```

MCP `initialize` request example:

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "initialize",
  "params": {
    "protocolVersion": "2025-03-26",
    "capabilities": {},
    "clientInfo": {
      "name": "example-client",
      "version": "1.0.0"
    }
  }
}
```

MCP `notifications/initialized` example:

```json
{
  "jsonrpc": "2.0",
  "method": "notifications/initialized"
}
```

MCP `tools/list` example:

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/list",
  "params": {}
}
```

`tools/list` response also includes `routing` metadata:

- `groupedBySource`: tools grouped by source (for routing hints)

MCP `tools/call` example:

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "tools/call",
  "params": {
    "name": "ob_read_note",
    "arguments": {
      "path": "Inbox/Example.md"
    }
  }
}
```

Error response:

```json
{
  "content": [
    {
      "type": "text",
      "text": "Error: File not found: \"Inbox/Missing.md\""
    }
  ],
  "isError": true
}
```

---

## Internal Low-Level Tools

Use internal low-level tools through `pipe` recipes, code, or plugin internals. MCP clients should prefer the exposed aggregate tools and `pipe` rather than direct low-level calls.

### Vault Tools

### `ob_list_notes`

- List Markdown notes, optionally filtered by folder prefix
- Arguments:

```json
{
  "folder": "Projects/",
  "limit": 100
}
```

### `ob_read_note`

- Read one note with content and metadata
- Arguments:

```json
{
  "path": "Inbox/A.md"
}
```

### `ob_read_notes`

- Batch-read multiple notes
- Arguments:

```json
{
  "paths": ["Inbox/A.md", "Projects/B.md"]
}
```

### `ob_write_note`

- Create or overwrite a note
- Auto-creates parent folders
- Arguments:

```json
{
  "path": "Inbox/New.md",
  "content": "# Title\nBody"
}
```

### `ob_append_to_note`

- Append content to a note
- Can create the file if `createIfMissing=true`
- Arguments:

```json
{
  "path": "Inbox/A.md",
  "content": "\n- item",
  "createIfMissing": false
}
```

### `ob_update_note`

- Replace exact text in a note
- Arguments:

```json
{
  "path": "Inbox/A.md",
  "oldString": "old",
  "newString": "new",
  "replaceAll": true
}
```

### `ob_update_frontmatter`

- Atomically update frontmatter fields
- Arguments:

```json
{
  "path": "Inbox/A.md",
  "set": {
    "status": "done",
    "rating": 5
  },
  "remove": ["draft"]
}
```

### `ob_get_note_metadata`

- Return note metadata without content
- Arguments:

```json
{
  "path": "Inbox/A.md"
}
```

### `ob_get_file_cache`

- Return the raw `metadataCache.getFileCache(file)` result
- Useful for links, embeds, sections, lists, frontmatter and headings
- Arguments:

```json
{
  "path": "Inbox/A.md"
}
```

### `ob_resolve_link`

- Resolve a link using Obsidian link resolution rules
- Uses official `metadataCache.getFirstLinkpathDest()` and `fileToLinktext()`
- Arguments:

```json
{
  "linkpath": "Project Alpha",
  "sourcePath": "Inbox/A.md",
  "omitMdExtension": true
}
```

### `ob_get_link_index`

- Return resolved and unresolved link maps for one source note
- Uses `metadataCache.resolvedLinks` and `metadataCache.unresolvedLinks`
- Arguments:

```json
{
  "path": "Inbox/A.md"
}
```

### `ob_list_tags`

- Count tag occurrences across the vault or one folder prefix
- Arguments:

```json
{
  "folder": "Projects/",
  "limit": 100
}
```

### `ob_search_notes`

- Search path, title, tags and content
- Returns scored results with excerpt and line number
- Arguments:

```json
{
  "query": "project alpha",
  "folder": "Projects/",
  "limit": 20,
  "searchContent": true,
  "searchFrontmatter": false,
  "caseSensitive": false
}
```

### `ob_move_note`

- Move or rename a note
- Uses `FileManager.renameFile()` so Obsidian can update links per user preferences
- Arguments:

```json
{
  "oldPath": "Inbox/A.md",
  "newPath": "Projects/A.md"
}
```

### `ob_delete_note`

- Delete a note
- Sends to trash by default; permanently deletes if `permanent=true`
- Arguments:

```json
{
  "path": "Inbox/A.md",
  "permanent": false
}
```

### `ob_manage_folder`

- Create, rename, move or delete folders
- Arguments:

```json
{
  "operation": "create",
  "path": "Projects/2026"
}
```

Rename or move:

```json
{
  "operation": "rename",
  "path": "OldFolder",
  "newPath": "NewFolder"
}
```

Delete:

```json
{
  "operation": "delete",
  "path": "Projects/2026",
  "permanent": false
}
```

---

## Workspace Tools

### `ob_get_active_note`

- Return the currently active note, if any

### `ob_open_note`

- Open a note in Obsidian
- Arguments:

```json
{
  "path": "Inbox/A.md",
  "newLeaf": false
}
```

### `ob_list_open_tabs`

- List file-backed tabs currently open

### `ob_list_workspace_leaves`

- List all workspace leaves
- Can filter by `viewType`
- Useful for checking editor, markdown, canvas or sidebar state
- Arguments:

```json
{
  "viewType": "markdown"
}
```

---

## Command Tools

### `ob_cli_command_docs`

- Query command docs (aligned with Obsidian CLI `commands` behavior)
- Supports single-command lookup (`id`) or filtered listing (`filter` / `prefix`)
- Includes command source, callback capability, and hotkey docs
- Arguments:

```json
{
  "id": "workspace:split-right"
}
```

or:

```json
{
  "prefix": "workspace:",
  "filter": "split",
  "limit": 50
}
```

### `ob_cli_command`

- Execute one command by ID (aligned with Obsidian CLI `command` behavior)
- Requires `allowCommandExecution=true`
- Arguments:

```json
{
  "id": "workspace:split-right"
}
```

### `ob_list_installed_plugins`

- List installed community plugins and whether they are enabled

---

## Sandbox Tools

### `eval_js`

- Run JavaScript in a compute-only sandbox (no file/network/process I/O)
- Only enable for trusted MCP clients; Node `vm` is a convenience sandbox, not a hard security boundary
- **IMPORTANT**: Code runs as a function body — you MUST use `return` to get a value back (e.g. `return input.a + input.b`). Without `return`, the result is `undefined`.
- The `input` parameter is the sole data input — pass everything you need in this single object, accessible as `input` inside the code.
- Returns JSON-serializable `result` and `durationMs`
- Arguments:

```json
{
  "code": "return (input.a + input.b) * 2;",
  "input": { "a": 3, "b": 4 },
  "timeoutMs": 200
}
```

---

## Process Tools

These tools execute local code or commands. They are desktop-only, disabled by default, and run from the vault root unless a vault-relative `cwd` is provided.

Inline Python, JavaScript and LaTeX content is written under `.mcp-bridge-temp` with unique file names. The plugin removes that temp directory on startup before creating new temp files.

Common response fields:

```json
{
  "success": true,
  "exitCode": 0,
  "stdout": "hello\n",
  "stderr": "",
  "durationMs": 123,
  "cwd": "D:\\Vault",
  "command": "python Scripts/example.py",
  "timedOut": false,
  "stdoutTruncated": false,
  "stderrTruncated": false
}
```

### `run_python`

- Execute Python code or a vault-relative Python script path
- Requires `enablePythonExecution=true`
- Arguments:

```json
{
  "code": "print('hello from python')",
  "args": [],
  "cwd": "Projects/",
  "timeoutMs": 30000
}
```

Alternative file mode:

```json
{
  "path": "Scripts/example.py",
  "args": ["one", "two"]
}
```

### `run_javascript`

- Execute JavaScript code or a vault-relative JavaScript script path with Node.js
- Requires `enableJavaScriptExecution=true`
- Arguments:

```json
{
  "code": "console.log('hello from node')",
  "cwd": "Projects/",
  "timeoutMs": 30000
}
```

Alternative file mode:

```json
{
  "path": "Scripts/example.js",
  "args": ["one", "two"]
}
```

### `run_shell`

- Execute one local shell command
- Requires `enableShellExecution=true`
- Arguments:

```json
{
  "command": "Get-ChildItem",
  "cwd": "Projects/",
  "timeoutMs": 30000
}
```

### `compile_latex_pdf`

- Compile LaTeX content or a vault-relative `.tex` file into PDF
- Requires `enableLatexCompilation=true`
- Default engine is `xelatex`; per-call `engine` may be `xelatex`, `pdflatex`, or `lualatex`
- Returns extra `pdfPath` and `logPath`
- Arguments:

```json
{
  "content": "\\documentclass{article}\\begin{document}Hello\\end{document}",
  "jobname": "hello",
  "engine": "xelatex",
  "cwd": "Papers/",
  "timeoutMs": 60000
}
```

Alternative file mode:

```json
{
  "path": "Papers/example.tex",
  "jobname": "example"
}
```

---

## Graph Tools

### `ob_get_backlinks`

- Return incoming links for a note with context

### `ob_get_outlinks`

- Return outgoing links for a note with context

### `ob_expand_graph`

- BFS-expand a local graph neighborhood
- Arguments:

```json
{
  "path": "Projects/A.md",
  "depth": 2,
  "limitPerHop": 20
}
```

### `ob_rank_related_notes`

- Rank notes by backlinks, outlinks, text, tags, recency and MOC hints
- Arguments:

```json
{
  "query": "alpha",
  "startNote": "Projects/A.md",
  "limit": 10,
  "depth": 2
}
```

### `ob_find_bridge_notes`

- Find notes bridging two topics
- Arguments:

```json
{
  "pathA": "Topic/A.md",
  "pathB": "Topic/B.md",
  "limit": 5
}
```

---

## Dataview Tools

- Registered only when the Dataview plugin is installed and enabled
- Based on the documented Dataview plugin API

### `dataview_query`

- Run DQL and return structured query output
- Arguments:

```json
{
  "query": "TABLE file.name FROM #project",
  "originFile": "Inbox/A.md"
}
```

### `dataview_query_markdown`

- Run DQL and return rendered Markdown
- Arguments:

```json
{
  "query": "TABLE file.name FROM #project",
  "originFile": "Inbox/A.md"
}
```

### `dataview_get_page`

- Return one Dataview page object
- Arguments:

```json
{
  "path": "Projects/A.md",
  "originFile": "Inbox/A.md"
}
```

### `dataview_list_pages`

- Return Dataview page collection for a source expression
- Arguments:

```json
{
  "source": "#project",
  "originFile": "Inbox/A.md"
}
```

### `dataview_list_page_paths`

- Return plain page paths for a source expression
- Easier to consume than raw Dataview page collections
- Arguments:

```json
{
  "source": "#project",
  "originFile": "Inbox/A.md"
}
```

### `dataview_evaluate`

- Evaluate a Dataview expression with optional context
- Arguments:

```json
{
  "expression": "length(rows)",
  "context": {
    "rows": [1, 2, 3]
  },
  "originFile": "Inbox/A.md"
}
```

---

## Templater Tools

- Registered only when Templater is installed and enabled

### `templater_create_from_template`

- Create a new note from a Templater template
- Arguments:

```json
{
  "templatePath": "Templates/Daily.md",
  "targetPath": "Daily/2026-04-09.md"
}
```

---

## Source Groups

- `obsidian/vault`
- `obsidian/workspace`
- `obsidian/commands`
- `obsidian/sandbox`
- `obsidian/process`
- `obsidian/graph`
- `adapter/dataview`
- `adapter/templater`
- `inject/<plugin-id>` for tools injected by other plugins

---

## Useful `curl` Examples

List tools:

```bash
curl http://127.0.0.1:27124/mcp/tools
```

Read a note:

```bash
curl -X POST http://127.0.0.1:27124/mcp/call \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"ob_read_note\",\"arguments\":{\"path\":\"Inbox/A.md\"}}"
```

Resolve a link:

```bash
curl -X POST http://127.0.0.1:27124/mcp/call \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"ob_resolve_link\",\"arguments\":{\"linkpath\":\"Project Alpha\",\"sourcePath\":\"Inbox/A.md\"}}"
```

Run Dataview query:

```bash
curl -X POST http://127.0.0.1:27124/mcp/call \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"dataview_query_markdown\",\"arguments\":{\"query\":\"TABLE file.name FROM #project\"}}"
```
