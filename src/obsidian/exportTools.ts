// ─── 导出工具注册 (HTML / Canvas / PDF) ───────────────────────────────────────

import { App, TFile, MarkdownRenderer, Component, normalizePath } from "obsidian";
import { McpToolDescriptor, McpToolHandler } from "../types/tool";
import { marked } from "marked";

type ToolEntry = { descriptor: McpToolDescriptor; handler: McpToolHandler };

// ── 辅助: 收集文档中所有样式表 ──────────────────────────────────────────────────

function collectAllStyles(): string {
  const parts: string[] = [];

  for (let i = 0; i < document.styleSheets.length; i++) {
    try {
      const ss = document.styleSheets[i];
      if (!ss.cssRules) continue;
      const rules = Array.from(ss.cssRules, (rule) => rule.cssText + "\n").join("");
      if (rules.trim()) parts.push(rules);
    } catch {
      // 跨域样式表静默跳过
    }
  }

  return parts.join("\n");
}

// ── 辅助: 获取 Obsidian 主题相关 CSS 变量 ──────────────────────────────────────

function collectThemeVars(): string {
  const styles = getComputedStyle(document.body);
  const vars: string[] = [];
  // 收集所有 -- 开头的 CSS 变量
  for (let i = 0; i < styles.length; i++) {
    const prop = styles[i];
    if (prop.startsWith("--")) {
      vars.push(`${prop}: ${styles.getPropertyValue(prop)};`);
    }
  }
  return `:root {\n${vars.join("\n")}\n}`;
}

// ── 辅助: 将计算样式内联到元素 ──────────────────────────────────────────────────

const INLINE_PROPS = [
  "color",
  "background-color",
  "font-family",
  "font-size",
  "font-weight",
  "font-style",
  "text-decoration",
  "text-align",
  "line-height",
  "letter-spacing",
  "word-spacing",
  "white-space",
  "word-break",
  "overflow-wrap",
  "margin-top",
  "margin-bottom",
  "margin-left",
  "margin-right",
  "padding-top",
  "padding-bottom",
  "padding-left",
  "padding-right",
  "border-top-width",
  "border-bottom-width",
  "border-left-width",
  "border-right-width",
  "border-top-color",
  "border-bottom-color",
  "border-left-color",
  "border-right-color",
  "border-top-style",
  "border-bottom-style",
  "border-left-style",
  "border-right-style",
  "border-radius",
  "display",
  "vertical-align",
  "opacity",
  "width",
  "max-width",
  "min-width",
  "height",
  "max-height",
  "min-height",
  "overflow",
  "overflow-x",
  "overflow-y",
  "text-overflow",
  "white-space",
  "list-style-type",
  "list-style-position",
  "text-indent",
  "text-transform",
  "font-variant",
  "box-shadow",
  "text-shadow",
  "background-image",
  "background-size",
  "background-position",
  "background-repeat",
];

function inlineComputedStyles(root: HTMLElement): void {
  const computed = window.getComputedStyle(root);
  const rules: string[] = [];

  for (const prop of INLINE_PROPS) {
    const value = computed.getPropertyValue(prop);
    if (value && value !== "initial" && value !== "normal" && value !== "auto") {
      rules.push(`${prop}: ${value}`);
    }
  }

  if (rules.length > 0) {
    root.setAttribute("style", rules.join("; ") + ";");
  }

  for (let i = 0; i < root.children.length; i++) {
    inlineComputedStyles(root.children[i] as HTMLElement);
  }
}

// ── 辅助: 图片路径解析 ──────────────────────────────────────────────────────────

function resolveImageFile(
  app: App,
  linktext: string,
  sourcePath: string
): TFile | null {
  const dest = app.metadataCache.getFirstLinkpathDest(linktext, sourcePath);
  if (dest instanceof TFile) return dest;

  const filename = linktext.includes("/")
    ? linktext.split("/").pop()!
    : linktext;
  const imageExts = ["png", "jpg", "jpeg", "gif", "svg", "webp", "bmp", "ico"];
  const match = app.vault
    .getFiles()
    .find((f) => f.name === filename && imageExts.includes(f.extension));
  return match ?? null;
}

// ── 辅助: 渲染 Markdown 为独立 HTML ──────────────────────────────────────────────

async function renderNoteAsHtml(
  app: App,
  file: TFile
): Promise<string> {
  const markdown = await app.vault.read(file);

  // 创建临时容器
  const container = document.createElement("div");
  container.className = "markdown-rendered";
  container.style.position = "absolute";
  container.style.left = "-9999px";
  container.style.top = "0";
  container.style.width = "800px";
  document.body.appendChild(container);

  const component = new Component();
  try {
    component.load();

    // 使用 Obsidian 原生渲染器
    await MarkdownRenderer.render(
      app,
      markdown,
      container,
      file.path,
      component
    );

    // 等待一下确保渲染完全（特别是 mermaid/数学公式）
    await new Promise((r) => setTimeout(r, 150));

    // 内联计算样式
    inlineComputedStyles(container);

    // 收集主题变量和所有样式表
    const themeVars = collectThemeVars();
    const allStyles = collectAllStyles();

    // 序列化容器 HTML
    const bodyHtml = container.innerHTML;

    // 组装完整 HTML 文档
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${file.basename}</title>
<style>
/* ── CSS 变量 (主题) ── */
${themeVars}
</style>
<style>
/* ── 应用样式表 ── */
${allStyles}
</style>
</head>
<body class="theme-dark" style="background-color: var(--background-primary, #1e1e1e); color: var(--text-normal, #dcdcdc); font-family: var(--font-text, sans-serif); padding: 40px; max-width: 800px; margin: 0 auto;">
${bodyHtml}
</body>
</html>`;

    return html;
  } finally {
    component.unload();
    container.remove();
  }
}

// ── 辅助: 渲染 Markdown 为干净 HTML (不含 Obsidian 主题) ──────────────────────

const CLEAN_CSS = `body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans SC",sans-serif;max-width:820px;margin:0 auto;padding:20px 24px;line-height:1.7;color:#24292e;background:#fff}h1,h2,h3,h4{color:#1a1a2e;margin-top:1.5em;margin-bottom:0.5em}h1{font-size:1.8em;border-bottom:1px solid #e1e4e8;padding-bottom:0.3em}h2{font-size:1.4em;border-bottom:1px solid #e1e4e8;padding-bottom:0.3em}h3{font-size:1.15em}h4{font-size:1em}p{margin:0.8em 0}a{color:#0969da;text-decoration:none}a:hover{text-decoration:underline}code{background:#f1f3f5;padding:0.2em 0.4em;border-radius:3px;font-size:0.88em;font-family:"Cascadia Code",Consolas,monospace;color:#d63384}pre{background:#f6f8fa;padding:16px;border-radius:6px;overflow-x:auto;line-height:1.45;border:1px solid #e1e4e8}pre code{background:none;padding:0;font-size:0.85em;color:#24292e}table{border-collapse:collapse;width:100%;margin:1em 0;font-size:0.95em}th,td{border:1px solid #d1d5da;padding:8px 12px;text-align:left}th{background:#f6f8fa;font-weight:600}tr:nth-child(even){background:#fafbfc}blockquote{border-left:4px solid #0969da;padding:0.5em 1em;margin:1em 0;color:#57606a;background:#f6f8fa;border-radius:0 4px 4px 0}blockquote strong{color:#1a1a2e}hr{border:none;border-top:1px solid #e1e4e8;margin:2em 0}img{max-width:100%;border-radius:4px}ul,ol{padding-left:1.8em}li{margin:0.3em 0}strong{color:#1a1a2e}em{color:#57606a}del{color:#cf222e;background:#ffebe9;padding:0.1em 0.3em;border-radius:2px;text-decoration:line-through}mark{background:#fff3cd;padding:0.1em 0.3em;border-radius:2px;color:#856404}.task-list-item{list-style:none;margin-left:-1.2em}.task-list-item input{margin-right:0.4em}.footnote-backref{font-size:0.85em;margin-left:0.2em}.footnotes-sep{margin:2em 0;border:none;border-top:2px solid #e1e4e8}.footnotes{font-size:0.9em;color:#57606a}.footnotes ol{padding-left:1.5em}`;

// ── 辅助: 将 Markdown 字符串转为干净 HTML ──────────────────────────────────

function markdownToCleanHtml(
  app: App,
  md: string,
  sourcePath: string,
  title?: string
): string {
  let cleaned = md
    .replace(/==([^=]+)==/g, "<mark>$1</mark>")
    .replace(/%%[\s\S]*?%%/g, "")
    .replace(/ \^[a-zA-Z0-9_-]+$/gm, "")
    .replace(/!\[\[([^\]|]+?)(?:\|[^\]]*)?\]\]/g, (_m: string, ref: string) => {
      if (!sourcePath) return `![](${ref})`;
      const imageFile = resolveImageFile(app, ref.trim(), sourcePath);
      return imageFile ? `![](${imageFile.path})` : `![](${ref})`;
    })
    .replace(/^> \[!(\w+)\][+-]?\s*(.*)$/gm, "> **$1:** $2")
    .replace(/\[\[([^\]|#]+?)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]/g, (_m: string, page: string, alias: string) => alias || page)
    .replace(/\[\[#([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m: string, heading: string, alias: string) => alias || heading);

  const bodyHtml = marked.parse(cleaned, {
    gfm: true,
    breaks: false,
  }) as string;

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title || "Markdown"}</title>
<style>${CLEAN_CSS}</style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
}

async function renderNoteAsCleanHtml(
  app: App,
  file: TFile
): Promise<string> {
  const md = await app.vault.read(file);
  return markdownToCleanHtml(app, md, file.path, file.basename);
}

// ── 辅助: DOM 元素截图 (SVG foreignObject 方式) ────────────────────────────────

async function captureElementAsPng(
  element: HTMLElement
): Promise<ArrayBuffer> {
  const rect = element.getBoundingClientRect();
  const width = Math.ceil(rect.width) || 800;
  const height = Math.ceil(rect.height) || 600;

  // 克隆元素并内联样式，确保 SVG foreignObject 中正确渲染
  const clone = element.cloneNode(true) as HTMLElement;
  inlineComputedStyles(clone);

  // 构建 SVG
  const svgNs = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNs, "svg");
  svg.setAttribute("xmlns", svgNs);
  svg.setAttribute("width", String(width));
  svg.setAttribute("height", String(height));

  const fo = document.createElementNS(svgNs, "foreignObject");
  fo.setAttribute("width", "100%");
  fo.setAttribute("height", "100%");
  fo.appendChild(clone);
  svg.appendChild(fo);

  const svgStr = new XMLSerializer().serializeToString(svg);
  const svgBlob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);

  try {
    const canvas = document.createElement("canvas");
    canvas.width = width * 2; // 2x 高清
    canvas.height = height * 2;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(2, 2);

    await new Promise<void>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(url);
        resolve();
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Canvas 截图: SVG 图像加载失败"));
      };
      img.src = url;
    });

    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("Canvas 截图: toBlob 失败"));
            return;
          }
          blob.arrayBuffer().then(resolve).catch(reject);
        },
        "image/png"
      );
    });
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

// ── 辅助: 通过扩展名查找文件 ──────────────────────────────────────────────────────

function resolveExportFile(
  app: App,
  outputPath: string | undefined,
  defaultName: string
): string {
  if (outputPath) {
    return normalizePath(outputPath);
  }
  return normalizePath(`${defaultName}`);
}

// ── 辅助: 确保输出目录存在 ──────────────────────────────────────────────────────────

async function ensureFolder(app: App, filePath: string): Promise<void> {
  const parts = filePath.split("/");
  parts.pop();
  const dirPath = parts.join("/");
  if (!dirPath) return;

  const existing = app.vault.getAbstractFileByPath(dirPath);
  if (existing) return;

  // 递归创建目录
  const segments = dirPath.split("/");
  let current = "";
  for (const seg of segments) {
    current += (current ? "/" : "") + seg;
    if (!app.vault.getAbstractFileByPath(current)) {
      await app.vault.createFolder(current);
    }
  }
}

// ── 辅助: 获取活动画布 view ───────────────────────────────────────────────────────

function getActiveCanvasView(app: App): {
  view: { file: TFile | null; contentEl: HTMLElement; getViewType(): string };
  canvasEl: HTMLElement;
} | null {
  const activeLeaf = app.workspace.activeLeaf;
  if (!activeLeaf) return null;

  const view = activeLeaf.view as unknown as {
    file: TFile | null;
    contentEl: HTMLElement;
    getViewType(): string;
  };

  if (view.getViewType() !== "canvas") return null;

  // 尝试找到 canvas 主容器
  const canvasEl =
    (view.contentEl.querySelector(".canvas-wrapper") as HTMLElement) ??
    view.contentEl;

  return { view, canvasEl };
}

// ── 辅助: 从 HTML 生成 PDF (使用 Electron printToPDF 或回退) ──────────────────

async function htmlToPdf(html: string): Promise<ArrayBuffer> {
  // 尝试 Electron 原生 printToPDF（如果可用）
  try {
    const electronWindow = (window as unknown as { electron?: { remote?: { getCurrentWindow(): unknown } } }).electron;
    if (electronWindow?.remote) {
      // 创建隐藏 iframe
      const iframe = document.createElement("iframe");
      iframe.style.display = "none";
      document.body.appendChild(iframe);

      try {
        const doc = iframe.contentDocument!;
        doc.open();
        doc.write(html);
        doc.close();

        await new Promise((r) => setTimeout(r, 300));

        // 尝试通过 remote 调用 printToPDF
        const bw = (electronWindow.remote.getCurrentWindow() as { webContents?: { printToPDF?(opts: unknown): Promise<Buffer> } });
        if (bw?.webContents?.printToPDF) {
          const pdfBuffer = await bw.webContents.printToPDF({
            printBackground: true,
            preferCSSPageSize: true,
          });
          return (pdfBuffer as Buffer).buffer as ArrayBuffer;
        }
      } finally {
        iframe.remove();
      }
    }
  } catch {
    // Electron API 不可用，尝试其他方式
  }

  // 回退: 尝试用当前窗口或创建 iframe 触发打印
  // 此路径无法返回二进制 PDF，抛出明确错误
  throw new Error(
    "无法直接生成 PDF: Electron printToPDF API 不可用。" +
    "请使用 ob_export_note_html 导出 HTML 后手动转换为 PDF，" +
    "或在 Obsidian 中选中笔记使用菜单 '导出为 PDF'。"
  );
}

// ── 主入口: 创建导出工具 ─────────────────────────────────────────────────────────

export function createExportTools(app: App): ToolEntry[] {
  return [
    // ═══════════════════════════════════════════════════════════════════════════
    // ob_export_note_html — 导出笔记为自包含 HTML
    // ═══════════════════════════════════════════════════════════════════════════
    {
      descriptor: {
        name: "ob_export_note_html",
        description:
          "Export a note or raw Markdown to self-contained HTML. Provide EITHER \"content\" (raw markdown string) OR \"path\" (vault note path), not both. " +
          "clean:true (default) = lightweight CSS (~20KB); clean:false = full Obsidian theme rendering (path mode only). " +
          "returnContent:true returns the HTML string directly (no file written), ideal for pipe workflows. " +
          "Images ![[img.png]] are resolved to vault-relative paths (use sourcePath in content mode to help resolution). " +
          "Returns { success, source, sizeBytes, mode, path?, content?, contentReturned? }.",
        inputSchema: {
          type: "object",
          properties: {
            content: {
              type: "string",
              description: "Raw Markdown string to convert. Mutually exclusive with path — provide exactly one. Takes priority over path if both provided.",
            },
            path: {
              type: "string",
              description: "Vault note path to export. Mutually exclusive with content. Defaults to active note if neither is provided.",
            },
            sourcePath: {
              type: "string",
              description: "可选。content 模式下辅助解析 ![[图片]] wikilink 的源路径，默认 vault 根。",
            },
            outputPath: {
              type: "string",
              description: "可选。输出 .html 文件路径（Vault 内），默认 {笔记名}.html。returnContent 模式下可选。",
            },
            clean: {
              type: "boolean",
              description: "可选，默认 true。true=轻量 HTML；false=完整 Obsidian 主题渲染。content 模式强制轻量。",
            },
            returnContent: {
              type: "boolean",
              description: "可选，默认 false。true=直接返回 HTML 内容（不写文件），适合 pipe 流水线。",
            },
          },
        },
      },
      handler: async (args) => {
        const rawContent = (args["content"] as string | undefined)?.trim();
        const filePath = (args["path"] as string | undefined)?.trim();
        const clean = args["clean"] !== false;
        const returnContent = args["returnContent"] === true;
        const sourcePath = (args["sourcePath"] as string | undefined)?.trim() || "";

        // ── content 模式：直接转换字符串 ──
        if (rawContent) {
          const html = markdownToCleanHtml(app, rawContent, sourcePath);
          const result: Record<string, unknown> = {
            success: true,
            source: "content",
            sizeBytes: new Blob([html]).size,
            mode: "content",
          };

          if (returnContent) {
            result.content = html;
            result.contentReturned = true;
            return result;
          }

          const outPath = (args["outputPath"] as string | undefined)?.trim() || "markdown-export.html";
          const normalizedOut = resolveExportFile(app, outPath, "markdown-export.html");
          await ensureFolder(app, normalizedOut);
          const existing = app.vault.getAbstractFileByPath(normalizedOut);
          if (existing instanceof TFile) {
            await app.vault.modify(existing, html);
          } else {
            await app.vault.create(normalizedOut, html);
          }
          result.path = normalizedOut;
          return result;
        }

        // ── path 模式：读取笔记文件 ──
        let file: TFile | null = null;

        if (filePath) {
          const f = app.vault.getAbstractFileByPath(normalizePath(filePath));
          if (!(f instanceof TFile) || f.extension !== "md") {
            throw new Error(`未找到 Markdown 笔记: "${filePath}"`);
          }
          file = f;
        } else {
          file = app.workspace.getActiveFile();
          if (!file) {
            throw new Error("没有活动笔记且未指定 path 或 content 参数。");
          }
        }

        const html = clean
          ? await renderNoteAsCleanHtml(app, file)
          : await renderNoteAsHtml(app, file);

        const result: Record<string, unknown> = {
          success: true,
          source: file.path,
          sizeBytes: new Blob([html]).size,
          mode: clean ? "clean" : "full",
        };

        // returnContent 模式：直接返回 HTML，跳过文件写入
        if (returnContent) {
          result.content = html;
          result.contentReturned = true;
          return result;
        }

        // 文件写入模式
        const outPath =
          (args["outputPath"] as string | undefined)?.trim() ||
          `${file.basename}.html`;
        const normalizedOut = resolveExportFile(app, outPath, `${file.basename}.html`);
        await ensureFolder(app, normalizedOut);
        const existing = app.vault.getAbstractFileByPath(normalizedOut);
        if (existing instanceof TFile) {
          await app.vault.modify(existing, html);
        } else {
          await app.vault.create(normalizedOut, html);
        }

        result.path = normalizedOut;
        return result;
      },
    },

    // ═══════════════════════════════════════════════════════════════════════════
    // ob_export_canvas_image — 导出画布为 PNG 图片
    // ═══════════════════════════════════════════════════════════════════════════
    {
      descriptor: {
        name: "ob_export_canvas_image",
        description:
          "Capture the currently active Canvas view as a PNG screenshot. Requires a .canvas file to be the active tab in Obsidian. " +
          "Rendered at 2x resolution. Returns { success:true, path, sizeBytes, format:\"image/png\" }. " +
          "Throws if the active tab is not a Canvas view.",
        inputSchema: {
          type: "object",
          properties: {
            outputPath: {
              type: "string",
              description: "可选。输出的 .png 文件路径（Vault 内），默认输出到根目录下 canvas-export.png。",
            },
          },
        },
      },
      handler: async (args) => {
        const canvasInfo = getActiveCanvasView(app);
        if (!canvasInfo) {
          throw new Error(
            "当前活动标签页不是 Canvas 视图。请先在 Obsidian 中打开 .canvas 文件。"
          );
        }

        const outPath =
          (args["outputPath"] as string | undefined)?.trim() || "canvas-export.png";
        const normalizedOut = normalizePath(outPath.endsWith(".png") ? outPath : outPath + ".png");

        const pngBuffer = await captureElementAsPng(canvasInfo.canvasEl);
        await ensureFolder(app, normalizedOut);

        const existing = app.vault.getAbstractFileByPath(normalizedOut);
        if (existing instanceof TFile) {
          await app.vault.modifyBinary(existing, pngBuffer);
        } else {
          await app.vault.createBinary(normalizedOut, pngBuffer);
        }

        return {
          success: true,
          path: normalizedOut,
          sizeBytes: pngBuffer.byteLength,
          format: "image/png",
        };
      },
    },

    // ═══════════════════════════════════════════════════════════════════════════
    // ob_export_note_pdf — 导出笔记为 PDF
    // ═══════════════════════════════════════════════════════════════════════════
    {
      descriptor: {
        name: "ob_export_note_pdf",
        description:
          "Export a note as PDF. Tries Electron printToPDF first; falls back to saving the rendered HTML and prompting manual conversion. " +
          "Path is optional — uses the active note if omitted. " +
          "Returns { success:true, path, source, sizeBytes } on success, or { success:false, reason, message, htmlPath, hint } on fallback.",
        inputSchema: {
          type: "object",
          properties: {
            path: {
              type: "string",
              description: "可选。笔记的 Vault 内路径，不传则使用当前活动笔记。",
            },
            outputPath: {
              type: "string",
              description: "可选。输出的 .pdf 文件路径（Vault 内），默认输出到根目录下 {笔记名}.pdf。",
            },
          },
        },
      },
      handler: async (args) => {
        const filePath = (args["path"] as string | undefined)?.trim();
        let file: TFile | null = null;

        if (filePath) {
          const f = app.vault.getAbstractFileByPath(normalizePath(filePath));
          if (!(f instanceof TFile) || f.extension !== "md") {
            throw new Error(`未找到 Markdown 笔记: "${filePath}"`);
          }
          file = f;
        } else {
          file = app.workspace.getActiveFile();
          if (!file) {
            throw new Error("没有活动笔记且未指定 path 参数。");
          }
        }

        // 渲染为 HTML
        const html = await renderNoteAsHtml(app, file);

        // 尝试 Electron printToPDF
        let pdfBuffer: ArrayBuffer;
        try {
          pdfBuffer = await htmlToPdf(html);
        } catch (pdfError) {
          // 回退: 保存 HTML 并告知用户
          const htmlPath = normalizePath(
            `${file.basename}.export.html`
          );
          await ensureFolder(app, htmlPath);
          const existing = app.vault.getAbstractFileByPath(htmlPath);
          if (existing instanceof TFile) {
            await app.vault.modify(existing, html);
          } else {
            await app.vault.create(htmlPath, html);
          }

          return {
            success: false,
            reason: "electron_pdf_unavailable",
            message:
              "Electron printToPDF API 不可用，已将笔记渲染为 HTML 保存。" +
              "请在 Obsidian 中打开此文件并使用菜单 '导出为 PDF'，或用浏览器打开 HTML 文件打印为 PDF。",
            htmlPath,
            hint: (pdfError as Error).message,
          };
        }

        const outPath =
          (args["outputPath"] as string | undefined)?.trim() ||
          `${file.basename}.pdf`;
        const normalizedOut = normalizePath(
          outPath.endsWith(".pdf") ? outPath : outPath + ".pdf"
        );

        await ensureFolder(app, normalizedOut);
        const existing = app.vault.getAbstractFileByPath(normalizedOut);
        if (existing instanceof TFile) {
          await app.vault.modifyBinary(existing, pdfBuffer);
        } else {
          await app.vault.createBinary(normalizedOut, pdfBuffer);
        }

        return {
          success: true,
          path: normalizedOut,
          source: file.path,
          sizeBytes: pdfBuffer.byteLength,
        };
      },
    },
  ];
}
