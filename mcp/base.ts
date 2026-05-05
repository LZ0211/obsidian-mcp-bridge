// base.ts - Obsidian Bases 文件处理器
// 支持 .base 文件的解析和执行

import { join, resolve, dirname, basename, extname } from 'path';
import { readdir, readFile, stat } from 'node:fs/promises';
import matter from 'gray-matter';
import type { PathFilter } from './pathfilter.js';

// Base 文件结构
export interface BaseFile {
  filters?: FilterConfig;
  formulas?: Record<string, string>;
  properties?: Record<string, PropertyConfig>;
  summaries?: Record<string, string>;
  views?: ViewConfig[];
}

export interface FilterConfig {
  and?: (FilterConfig | string)[];
  or?: (FilterConfig | string)[];
  not?: (FilterConfig | string)[];
}

export interface PropertyConfig {
  displayName?: string;
}

export interface ViewConfig {
  type: 'table' | 'list' | 'calendar' | string;
  name?: string;
  limit?: number;
  groupBy?: {
    property: string;
    direction?: 'ASC' | 'DESC';
  };
  filters?: FilterConfig;
  order?: string[];
  summaries?: Record<string, string>;
}

// 笔记数据结构
interface NoteData {
  path: string;
  content: string;
  frontmatter: Record<string, any>;
  fileStats?: {
    size: number;
    ctime: Date;
    mtime: Date;
  };
}

// 执行上下文
interface ExecutionContext {
  vaultPath: string;
  currentFile?: NoteData;
  thisFile?: NoteData;
}

export class BaseProcessor {
  private vaultPath: string;
  private pathFilter: PathFilter;
  private cachedNotes: Map<string, NoteData> = new Map();

  constructor(vaultPath: string, pathFilter: PathFilter) {
    this.vaultPath = vaultPath;
    this.pathFilter = pathFilter;
  }

  /**
   * 解析 .base 文件
   */
  parseBaseFile(content: string): BaseFile {
    try {
      // 使用 gray-matter 解析，.base 文件是 YAML 格式
      const parsed = matter(content);
      const baseData = parsed.data as BaseFile;
      
      // 验证必需字段
      if (!baseData.views || baseData.views.length === 0) {
        // 没有视图定义时创建一个默认的 table 视图
        baseData.views = [{ type: 'table', name: 'Default Table' }];
      }

      return baseData;
    } catch (error) {
      throw new Error(`Failed to parse base file: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * 执行 base 文件并生成 Markdown 输出
   */
  async executeBase(
    baseContent: string, 
    basePath: string,
    embeddingFilePath?: string
  ): Promise<string> {
    const baseFile = this.parseBaseFile(baseContent);
    const vaultPath = this.vaultPath;
    
    // 确定 this 指向的文件
    let thisFile: NoteData | undefined;
    if (embeddingFilePath) {
      thisFile = await this.loadNote(embeddingFilePath);
    } else {
      thisFile = await this.loadNote(basePath);
    }

    const context: ExecutionContext = {
      vaultPath,
      thisFile
    };

    // 获取所有笔记
    const allNotes = await this.getAllNotes();
    
    // 应用全局 filters
    let filteredNotes = allNotes;
    if (baseFile.filters) {
      filteredNotes = await this.applyFilters(allNotes, baseFile.filters, context);
    }

    // 预计算 formulas
    const computedFormulas = new Map<string, Map<string, any>>();
    if (baseFile.formulas) {
      for (const note of filteredNotes) {
        const formulasForNote = new Map<string, any>();
        for (const [name, formula] of Object.entries(baseFile.formulas)) {
          try {
            const value = await this.evaluateFormula(formula, note, baseFile, context);
            formulasForNote.set(name, value);
          } catch (e) {
            formulasForNote.set(name, null);
          }
        }
        computedFormulas.set(note.path, formulasForNote);
      }
    }

    // 渲染视图
    let output = '';
    for (const view of baseFile.views || []) {
      output += await this.renderView(view, filteredNotes, baseFile, computedFormulas, context);
      output += '\n\n';
    }

    return output.trim();
  }

  /**
   * 渲染单个视图
   */
  private async renderView(
    view: ViewConfig,
    notes: NoteData[],
    baseFile: BaseFile,
    computedFormulas: Map<string, Map<string, any>>,
    context: ExecutionContext
  ): Promise<string> {
    // 应用视图级别的 filters
    let viewNotes = notes;
    if (view.filters) {
      viewNotes = await this.applyFilters(notes, view.filters, context);
    }

    // 限制数量
    if (view.limit) {
      viewNotes = viewNotes.slice(0, view.limit);
    }

    // 根据视图类型渲染
    switch (view.type) {
      case 'table':
        return this.renderTableView(view, viewNotes, baseFile, computedFormulas, context);
      case 'list':
        return this.renderListView(view, viewNotes, baseFile, computedFormulas, context);
      default:
        return `> Unsupported view type: ${view.type}`;
    }
  }

  /**
   * 渲染表格视图
   */
  private renderTableView(
    view: ViewConfig,
    notes: NoteData[],
    baseFile: BaseFile,
    computedFormulas: Map<string, Map<string, any>>,
    context: ExecutionContext
  ): string {
    // 确定显示的列
    const columns = view.order || this.inferColumns(baseFile, notes);
    
    if (columns.length === 0) {
      return '> No columns defined for table view';
    }

    // 获取列的显示名称
    const columnHeaders = columns.map(col => {
      const config = baseFile.properties?.[col];
      return config?.displayName || this.formatColumnName(col);
    });

    // 构建表头
    let table = `| ${columnHeaders.join(' | ')} |\n`;
    table += `| ${columns.map(() => '---').join(' | ')} |\n`;

    // 添加数据行
    for (const note of notes) {
      const values = columns.map(col => {
        const value = this.getPropertyValue(col, note, baseFile, computedFormulas, context);
        return this.formatValueForDisplay(value);
      });
      table += `| ${values.join(' | ')} |\n`;
    }

    if (notes.length === 0) {
      table += `| ${columns.map(() => '*No results*').join(' | ')} |\n`;
    }

    // 添加汇总行
    if (view.summaries && notes.length > 0) {
      table += `| ${columns.map(() => '---').join(' | ')} |\n`;
      const summaryValues = columns.map(col => {
        const summaryName = view.summaries?.[col];
        if (summaryName) {
          const value = this.calculateSummary(summaryName, col, notes, baseFile, computedFormulas);
          return this.formatValueForDisplay(value);
        }
        return '';
      });
      table += `| ${summaryValues.join(' | ')} |\n`;
    }

    return table;
  }

  /**
   * 渲染列表视图
   */
  private renderListView(
    view: ViewConfig,
    notes: NoteData[],
    baseFile: BaseFile,
    computedFormulas: Map<string, Map<string, any>>,
    context: ExecutionContext
  ): string {
    if (notes.length === 0) {
      return '> No results';
    }

    let list = '';
    for (const note of notes) {
      const displayName = note.frontmatter?.title || basename(note.path, '.md');
      list += `- [[${displayName}]]\n`;
    }

    return list;
  }

  /**
   * 应用 filters
   */
  private async applyFilters(
    notes: NoteData[],
    filters: FilterConfig,
    context: ExecutionContext
  ): Promise<NoteData[]> {
    const results: NoteData[] = [];
    
    for (const note of notes) {
      const matches = await this.evaluateFilter(filters, note, context);
      if (matches) {
        results.push(note);
      }
    }

    return results;
  }

  /**
   * 评估 filter 条件
   */
  private async evaluateFilter(
    filter: FilterConfig | string,
    note: NoteData,
    context: ExecutionContext
  ): Promise<boolean> {
    if (typeof filter === 'string') {
      // 字符串 filter 是表达式
      return this.evaluateFilterExpression(filter, note, context);
    }

    if (filter.and) {
      for (const subFilter of filter.and) {
        const result = await this.evaluateFilter(subFilter, note, context);
        if (!result) return false;
      }
      return true;
    }

    if (filter.or) {
      for (const subFilter of filter.or) {
        const result = await this.evaluateFilter(subFilter, note, context);
        if (result) return true;
      }
      return false;
    }

    if (filter.not) {
      for (const subFilter of filter.not) {
        const result = await this.evaluateFilter(subFilter, note, context);
        if (result) return false;
      }
      return true;
    }

    return true;
  }

  /**
   * 评估 filter 表达式
   */
  private evaluateFilterExpression(
    expression: string,
    note: NoteData,
    context: ExecutionContext
  ): boolean {
    try {
      // 替换变量引用
      let evaluableExpr = expression;

      // 处理函数调用
      evaluableExpr = this.replaceFunctions(evaluableExpr, note, context);

      // 替换属性引用
      evaluableExpr = evaluableExpr.replace(/\b(file|note|this|formula)\.([a-zA-Z_][a-zA-Z0-9_.]*)\b/g, (match, obj, prop) => {
        const value = this.getObjectProperty(obj, prop, note, context);
        return this.valueToExpression(value);
      });

      // 替换单独的变量名
      evaluableExpr = evaluableExpr.replace(/\b([a-zA-Z_][a-zA-Z0-9_]*)\b/g, (match) => {
        if (['true', 'false', 'null', 'undefined', 'and', 'or', 'not'].includes(match.toLowerCase())) {
          return match;
        }
        // 尝试从 note frontmatter 获取
        const value = note.frontmatter[match];
        return this.valueToExpression(value);
      });

      // 安全评估
      const result = Function('"use strict"; return (' + evaluableExpr + ')')();
      return Boolean(result);
    } catch (error) {
      return false;
    }
  }

  /**
   * 替换函数调用
   */
  private replaceFunctions(
    expression: string,
    note: NoteData,
    context: ExecutionContext
  ): string {
    // file.hasTag("tag")
    expression = expression.replace(/file\.hasTag\s*\(\s*["']([^"']+)["']\s*\)/g, (match, tag) => {
      const hasTag = this.hasTag(note, tag);
      return hasTag ? 'true' : 'false';
    });

    // file.hasLink("link")
    expression = expression.replace(/file\.hasLink\s*\(\s*["']([^"']+)["']\s*\)/g, (match, link) => {
      const hasLink = this.hasLink(note, link);
      return hasLink ? 'true' : 'false';
    });

    // file.inFolder("folder")
    expression = expression.replace(/file\.inFolder\s*\(\s*["']([^"']+)["']\s*\)/g, (match, folder) => {
      const inFolder = dirname(note.path).includes(folder);
      return inFolder ? 'true' : 'false';
    });

    // file.hasLinks()
    expression = expression.replace(/file\.hasLinks\s*\(\s*\)/g, () => {
      const hasLinks = /\[\[([^\]]+)\]\]/.test(note.content);
      return hasLinks ? 'true' : 'false';
    });

    // date("2025-01-01")
    expression = expression.replace(/date\s*\(\s*["']([^"']+)["']\s*\)/g, (match, dateStr) => {
      const timestamp = new Date(dateStr).getTime();
      return String(timestamp);
    });

    // now()
    expression = expression.replace(/\bnow\s*\(\s*\)/g, () => {
      return String(Date.now());
    });

    // today()
    expression = expression.replace(/\btoday\s*\(\s*\)/g, () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return String(today.getTime());
    });

    return expression;
  }

  /**
   * 获取对象属性值
   */
  private getObjectProperty(
    objName: string,
    property: string,
    note: NoteData,
    context: ExecutionContext
  ): any {
    switch (objName) {
      case 'file':
        return this.getFileProperty(property, note);
      case 'note':
        return this.getNoteProperty(property, note);
      case 'this':
        if (context.thisFile) {
          return this.getFileProperty(property, context.thisFile);
        }
        return null;
      default:
        return null;
    }
  }

  /**
   * 获取文件属性
   */
  private getFileProperty(property: string, note: NoteData): any {
    const parts = property.split('.');
    const firstPart = parts[0];

    switch (firstPart) {
      case 'name':
        return basename(note.path, extname(note.path));
      case 'path':
        return note.path;
      case 'folder':
        return dirname(note.path);
      case 'ext':
        return extname(note.path).slice(1);
      case 'size':
        return note.fileStats?.size || 0;
      case 'ctime':
        return note.fileStats?.ctime?.getTime() || Date.now();
      case 'mtime':
        return note.fileStats?.mtime?.getTime() || Date.now();
      case 'tags':
        return this.extractTags(note);
      case 'links':
        return this.extractLinks(note);
      case 'backlinks':
        return []; // 需要扫描整个 vault，性能开销大
      default:
        // 嵌套属性，如 ctime.year
        if (parts.length > 1) {
          const date = firstPart === 'ctime' ? note.fileStats?.ctime :
                      firstPart === 'mtime' ? note.fileStats?.mtime : null;
          if (date) {
            return this.getDateProperty(date, parts[1]);
          }
        }
        return null;
    }
  }

  /**
   * 获取笔记属性 (frontmatter)
   */
  private getNoteProperty(property: string, note: NoteData): any {
    const parts = property.split('.');
    let value: any = note.frontmatter;
    for (const part of parts) {
      value = value?.[part];
      if (value === undefined) break;
    }
    return value;
  }

  /**
   * 获取日期属性
   */
  private getDateProperty(date: Date, property: string): any {
    switch (property) {
      case 'year':
        return date.getFullYear();
      case 'month':
        return date.getMonth() + 1;
      case 'day':
        return date.getDate();
      case 'hour':
        return date.getHours();
      case 'minute':
        return date.getMinutes();
      case 'second':
        return date.getSeconds();
      default:
        return date.getTime();
    }
  }

  /**
   * 评估 formula
   */
  private async evaluateFormula(
    formula: string,
    note: NoteData,
    baseFile: BaseFile,
    context: ExecutionContext
  ): Promise<any> {
    try {
      // 替换属性引用
      let evaluableExpr = formula;

      // file.property
      evaluableExpr = evaluableExpr.replace(/\bfile\.([a-zA-Z_][a-zA-Z0-9_.]*)\b/g, (match, prop) => {
        const value = this.getFileProperty(prop, note);
        return this.valueToExpression(value);
      });

      // note.property
      evaluableExpr = evaluableExpr.replace(/\bnote\.([a-zA-Z_][a-zA-Z0-9_.]*)\b/g, (match, prop) => {
        const value = this.getNoteProperty(prop, note);
        return this.valueToExpression(value);
      });

      // this.property
      evaluableExpr = evaluableExpr.replace(/\bthis\.([a-zA-Z_][a-zA-Z0-9_.]*)\b/g, (match, prop) => {
        if (context.thisFile) {
          const value = this.getFileProperty(prop, context.thisFile);
          return this.valueToExpression(value);
        }
        return 'null';
      });

      // formula.other_formula
      evaluableExpr = evaluableExpr.replace(/\bformula\.([a-zA-Z_][a-zA-Z0-9_]*)\b/g, (match, formulaName) => {
        // 这里需要处理循环引用，暂时返回 null
        return 'null';
      });

      // 无前缀的属性 (视为 note.property)
      evaluableExpr = evaluableExpr.replace(/\b([a-zA-Z_][a-zA-Z0-9_]*)\b/g, (match) => {
        if (['if', 'true', 'false', 'null', 'toFixed', 'round', 'mean', 'sum'].includes(match)) {
          return match;
        }
        const value = note.frontmatter[match];
        return this.valueToExpression(value);
      });

      // 处理函数
      evaluableExpr = this.processFormulaFunctions(evaluableExpr);

      // 安全评估
      const result = Function('"use strict"; return (' + evaluableExpr + ')')();
      return result;
    } catch (error) {
      return null;
    }
  }

  /**
   * 处理 formula 中的函数
   */
  private processFormulaFunctions(expr: string): string {
    // if(condition, then, else)
    expr = expr.replace(/if\s*\(\s*([^,]+)\s*,\s*([^,]+)\s*,\s*([^)]+)\s*\)/g, (match, cond, thenVal, elseVal) => {
      return `(${cond} ? ${thenVal} : ${elseVal})`;
    });

    // toFixed(n)
    expr = expr.replace(/\.toFixed\s*\(\s*(\d+)\s*\)/g, '.toFixed($1)');

    // date manipulation with strings
    expr = expr.replace(/(\w+)\s*\+\s*["']([^"']+)["']/g, (match, date, duration) => {
      return `addDuration(${date}, "${duration}")`;
    });

    return expr;
  }

  /**
   * 获取属性值 (用于显示)
   */
  private getPropertyValue(
    property: string,
    note: NoteData,
    baseFile: BaseFile,
    computedFormulas: Map<string, Map<string, any>>,
    context: ExecutionContext
  ): any {
    // 检查是否是 formula 属性
    if (property.startsWith('formula.')) {
      const formulaName = property.slice(8);
      const formulasForNote = computedFormulas.get(note.path);
      return formulasForNote?.get(formulaName);
    }

    // 检查是否是 file 属性
    if (property.startsWith('file.')) {
      return this.getFileProperty(property.slice(5), note);
    }

    // 检查是否是 note 属性
    if (property.startsWith('note.')) {
      return this.getNoteProperty(property.slice(5), note);
    }

    // 默认尝试 frontmatter
    return note.frontmatter[property];
  }

  /**
   * 计算汇总
   */
  private calculateSummary(
    summaryName: string,
    property: string,
    notes: NoteData[],
    baseFile: BaseFile,
    computedFormulas: Map<string, Map<string, any>>,
    context?: ExecutionContext
  ): any {
    const values: number[] = [];

    for (const note of notes) {
      const value = this.getPropertyValue(property, note, baseFile, computedFormulas, context!);
      if (typeof value === 'number') {
        values.push(value);
      }
    }

    if (values.length === 0) return null;

    switch (summaryName.toLowerCase()) {
      case 'average':
      case 'mean':
        return values.reduce((a, b) => a + b, 0) / values.length;
      case 'sum':
        return values.reduce((a, b) => a + b, 0);
      case 'min':
        return Math.min(...values);
      case 'max':
        return Math.max(...values);
      case 'range':
        return Math.max(...values) - Math.min(...values);
      case 'median':
        const sorted = [...values].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
      case 'count':
        return values.length;
      default:
        // 尝试自定义 summary 公式
        const customFormula = baseFile.summaries?.[summaryName];
        if (customFormula) {
          try {
            const expr = customFormula.replace(/\bvalues\b/g, JSON.stringify(values));
            return Function('"use strict"; return (' + expr + ')')();
          } catch {
            return null;
          }
        }
        return null;
    }
  }

  /**
   * 推断表格列
   */
  private inferColumns(baseFile: BaseFile, notes: NoteData[]): string[] {
    const columns = new Set<string>();

    // 添加 file.name 作为默认列
    columns.add('file.name');

    // 从 properties 中添加
    if (baseFile.properties) {
      Object.keys(baseFile.properties).forEach(col => columns.add(col));
    }

    // 从 formulas 中添加
    if (baseFile.formulas) {
      Object.keys(baseFile.formulas).forEach(name => columns.add(`formula.${name}`));
    }

    // 从笔记的 frontmatter 中推断常见属性
    const commonProps = ['title', 'author', 'date', 'tags', 'status', 'priority'];
    for (const prop of commonProps) {
      if (notes.some(n => n.frontmatter[prop] !== undefined)) {
        columns.add(prop);
      }
    }

    return Array.from(columns);
  }

  /**
   * 格式化为表达式字符串
   */
  private valueToExpression(value: any): string {
    if (value === null || value === undefined) return 'null';
    if (typeof value === 'string') return JSON.stringify(value);
    if (typeof value === 'number') return String(value);
    if (typeof value === 'boolean') return String(value);
    if (Array.isArray(value)) return JSON.stringify(value);
    return JSON.stringify(value);
  }

  /**
   * 格式化值用于显示
   */
  private formatValueForDisplay(value: any): string {
    if (value === null || value === undefined) return '-';
    if (typeof value === 'boolean') return value ? '✓' : '✗';
    if (typeof value === 'number') {
      // 格式化数字，保留适当小数位
      if (Number.isInteger(value)) return String(value);
      return value.toFixed(2);
    }
    if (Array.isArray(value)) {
      return value.map(v => this.formatValueForDisplay(v)).join(', ');
    }
    if (typeof value === 'object') {
      return JSON.stringify(value);
    }
    // 字符串值，转义管道符
    return String(value).replace(/\|/g, '\\|');
  }

  /**
   * 格式化列名
   */
  private formatColumnName(column: string): string {
    if (column.startsWith('formula.')) {
      return column.slice(8);
    }
    if (column.startsWith('file.')) {
      return column.slice(5);
    }
    if (column.startsWith('note.')) {
      return column.slice(5);
    }
    return column;
  }

  /**
   * 提取标签
   */
  private extractTags(note: NoteData): string[] {
    const tags: string[] = [];

    // frontmatter tags
    if (note.frontmatter.tags) {
      if (Array.isArray(note.frontmatter.tags)) {
        tags.push(...note.frontmatter.tags);
      } else if (typeof note.frontmatter.tags === 'string') {
        tags.push(...note.frontmatter.tags.split(',').map((t: string) => t.trim()));
      }
    }

    // 内联标签
    const inlineMatches = note.content.match(/#[a-zA-Z0-9_\-\/]+/g);
    if (inlineMatches) {
      tags.push(...inlineMatches.map(t => t.slice(1)));
    }

    return [...new Set(tags)];
  }

  /**
   * 提取链接
   */
  private extractLinks(note: NoteData): string[] {
    const links: string[] = [];
    const matches = note.content.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g);
    for (const match of matches) {
      links.push(match[1]);
    }
    return links;
  }

  /**
   * 检查是否有标签
   */
  private hasTag(note: NoteData, tag: string): boolean {
    const tags = this.extractTags(note);
    const cleanTag = tag.startsWith('#') ? tag.slice(1) : tag;
    return tags.some(t => t === cleanTag || t === tag);
  }

  /**
   * 检查是否有链接
   */
  private hasLink(note: NoteData, link: string): boolean {
    const links = this.extractLinks(note);
    const cleanLink = link.replace(/\[\[|\]\]/g, '');
    return links.some(l => l === cleanLink || l === link);
  }

  /**
   * 加载单个笔记
   */
  private async loadNote(relativePath: string): Promise<NoteData> {
    if (this.cachedNotes.has(relativePath)) {
      return this.cachedNotes.get(relativePath)!;
    }

    const fullPath = resolve(join(this.vaultPath, relativePath));
    try {
      const content = await readFile(fullPath, 'utf-8');
      const parsed = matter(content);
      const fileStats = await stat(fullPath);

      const note: NoteData = {
        path: relativePath,
        content: parsed.content,
        frontmatter: parsed.data,
        fileStats: {
          size: fileStats.size,
          ctime: fileStats.birthtime,
          mtime: fileStats.mtime
        }
      };

      this.cachedNotes.set(relativePath, note);
      return note;
    } catch (error) {
      return {
        path: relativePath,
        content: '',
        frontmatter: {}
      };
    }
  }

  /**
   * 获取所有笔记
   */
  private async getAllNotes(): Promise<NoteData[]> {
    const notes: NoteData[] = [];
    this.cachedNotes.clear();

    const scanDirectory = async (dir: string, relativePath: string = '') => {
      try {
        const entries = await readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          const entryRelativePath = relativePath ? `${relativePath}/${entry.name}` : entry.name;
          if (!this.pathFilter.isAllowedForListing(entryRelativePath)) continue;

          if (entry.isDirectory()) {
            await scanDirectory(join(dir, entry.name), entryRelativePath);
          } else if (entry.isFile() && entry.name.endsWith('.md')) {
            const note = await this.loadNote(entryRelativePath);
            notes.push(note);
          }
        }
      } catch (error) {
        // Skip inaccessible directories
      }
    };

    await scanDirectory(this.vaultPath);
    return notes;
  }
}
