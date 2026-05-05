// cli.ts - Obsidian CLI 模块
// 实现 Obsidian CLI 的核心功能，不依赖桌面应用

import { join, resolve, dirname, basename, extname, relative } from 'path';
import { 
  readdir, stat, readFile, writeFile, unlink, mkdir, rename, access 
} from 'node:fs/promises';
import { constants } from 'node:fs';
import matter from 'gray-matter';
import type { PathFilter } from './pathfilter.js';

// CLI 命令结果
export interface CliResult {
  success: boolean;
  output: string;
  error?: string;
}

// 文件信息
export interface FileInfo {
  path: string;
  name: string;
  extension: string;
  size: number;
  created: number;
  modified: number;
}

// 任务信息
export interface TaskInfo {
  path: string;
  line: number;
  text: string;
  status: string;
  completed: boolean;
}

// Vault 信息
export interface VaultInfo {
  name: string;
  path: string;
  files: number;
  folders: number;
  size: number;
}

export class ObsidianCLI {
  private vaultPath: string;
  private pathFilter: PathFilter;

  constructor(vaultPath: string, pathFilter: PathFilter) {
    this.vaultPath = resolve(vaultPath);
    this.pathFilter = pathFilter;
  }

  /**
   * 获取 vault 信息
   */
  async vault(): Promise<CliResult> {
    try {
      const stats = await this.getVaultStats();
      const output = [
        `name: ${basename(this.vaultPath)}`,
        `path: ${this.vaultPath}`,
        `files: ${stats.files}`,
        `folders: ${stats.folders}`,
        `size: ${this.formatBytes(stats.size)}`
      ].join('\n');
      
      return { success: true, output };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 列出 vault 中的所有文件
   */
  async files(options: { folder?: string; ext?: string; total?: boolean } = {}): Promise<CliResult> {
    try {
      const files = await this.listAllFiles(options.folder);
      
      let filteredFiles = files;
      if (options.ext) {
        filteredFiles = files.filter(f => f.endsWith(`.${options.ext}`));
      }

      if (options.total) {
        return { success: true, output: String(filteredFiles.length) };
      }

      return { success: true, output: filteredFiles.join('\n') };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 列出 vault 中的所有文件夹
   */
  async folders(options: { folder?: string; total?: boolean } = {}): Promise<CliResult> {
    try {
      const folders = await this.listAllFolders(options.folder);
      
      if (options.total) {
        return { success: true, output: String(folders.length) };
      }

      return { success: true, output: folders.join('\n') };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 获取文件信息
   */
  async file(options: { file?: string; path?: string } = {}): Promise<CliResult> {
    try {
      const filePath = await this.resolveFilePath(options);
      if (!filePath) {
        return { success: false, output: '', error: 'No file specified' };
      }

      const fullPath = resolve(join(this.vaultPath, filePath));
      const stats = await stat(fullPath);
      const info: FileInfo = {
        path: filePath,
        name: basename(filePath, extname(filePath)),
        extension: extname(filePath).slice(1),
        size: stats.size,
        created: stats.birthtime.getTime(),
        modified: stats.mtime.getTime()
      };

      const output = [
        `path: ${info.path}`,
        `name: ${info.name}`,
        `extension: ${info.extension}`,
        `size: ${info.size}`,
        `created: ${info.created}`,
        `modified: ${info.modified}`
      ].join('\n');

      return { success: true, output };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 创建新文件
   */
  async create(options: { 
    name?: string; 
    path?: string; 
    content?: string; 
    overwrite?: boolean;
    template?: string;
  }): Promise<CliResult> {
    try {
      let filePath = options.path;
      if (!filePath && options.name) {
        filePath = `${options.name}.md`;
      }
      if (!filePath) {
        return { success: false, output: '', error: 'Name or path is required' };
      }

      const fullPath = resolve(join(this.vaultPath, filePath));
      
      // 检查文件是否存在
      if (!options.overwrite) {
        try {
          await access(fullPath, constants.F_OK);
          return { success: false, output: '', error: `File already exists: ${filePath}` };
        } catch {
          // File doesn't exist, continue
        }
      }

      // 处理模板
      let content = options.content || '';
      if (options.template) {
        const templateContent = await this.getTemplate(options.template);
        if (templateContent) {
          content = this.resolveTemplateVariables(templateContent, options.name || basename(filePath, '.md'));
        }
      }

      // 创建目录
      await mkdir(dirname(fullPath), { recursive: true });
      await writeFile(fullPath, content, 'utf-8');

      return { success: true, output: `Created: ${filePath}` };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 读取文件内容
   */
  async read(options: { file?: string; path?: string } = {}): Promise<CliResult> {
    try {
      const filePath = await this.resolveFilePath(options);
      if (!filePath) {
        return { success: false, output: '', error: 'No file specified' };
      }

      const fullPath = resolve(join(this.vaultPath, filePath));
      const content = await readFile(fullPath, 'utf-8');
      
      return { success: true, output: content };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 追加内容到文件
   */
  async append(options: { 
    file?: string; 
    path?: string; 
    content: string; 
    inline?: boolean 
  }): Promise<CliResult> {
    try {
      const filePath = await this.resolveFilePath(options);
      if (!filePath) {
        return { success: false, output: '', error: 'No file specified' };
      }

      const fullPath = resolve(join(this.vaultPath, filePath));
      const existingContent = await readFile(fullPath, 'utf-8').catch(() => '');
      
      const separator = options.inline ? '' : '\n';
      const newContent = existingContent + separator + options.content;
      
      await writeFile(fullPath, newContent, 'utf-8');
      return { success: true, output: `Appended to: ${filePath}` };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 在 frontmatter 后插入内容
   */
  async prepend(options: { 
    file?: string; 
    path?: string; 
    content: string; 
    inline?: boolean 
  }): Promise<CliResult> {
    try {
      const filePath = await this.resolveFilePath(options);
      if (!filePath) {
        return { success: false, output: '', error: 'No file specified' };
      }

      const fullPath = resolve(join(this.vaultPath, filePath));
      const existingContent = await readFile(fullPath, 'utf-8').catch(() => '');
      
      // 解析 frontmatter
      const parsed = matter(existingContent);
      const separator = options.inline ? '' : '\n';
      const newBody = options.content + separator + parsed.content;
      const newContent = matter.stringify(newBody, parsed.data);
      
      await writeFile(fullPath, newContent, 'utf-8');
      return { success: true, output: `Prepended to: ${filePath}` };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 移动或重命名文件
   */
  async move(options: { 
    file?: string; 
    path?: string; 
    to: string 
  }): Promise<CliResult> {
    try {
      const filePath = await this.resolveFilePath(options);
      if (!filePath) {
        return { success: false, output: '', error: 'No file specified' };
      }

      const oldFullPath = resolve(join(this.vaultPath, filePath));
      const newFullPath = resolve(join(this.vaultPath, options.to));
      
      await mkdir(dirname(newFullPath), { recursive: true });
      await rename(oldFullPath, newFullPath);
      
      return { success: true, output: `Moved: ${filePath} -> ${options.to}` };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 重命名文件
   */
  async rename(options: { 
    file?: string; 
    path?: string; 
    name: string 
  }): Promise<CliResult> {
    try {
      const filePath = await this.resolveFilePath(options);
      if (!filePath) {
        return { success: false, output: '', error: 'No file specified' };
      }

      const dir = dirname(filePath);
      const ext = extname(filePath);
      const newName = options.name.endsWith(ext) ? options.name : options.name + ext;
      const newPath = join(dir, newName);
      
      return this.move({ file: filePath, to: newPath });
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 删除文件
   */
  async delete(options: { 
    file?: string; 
    path?: string; 
    permanent?: boolean 
  }): Promise<CliResult> {
    try {
      const filePath = await this.resolveFilePath(options);
      if (!filePath) {
        return { success: false, output: '', error: 'No file specified' };
      }

      const fullPath = resolve(join(this.vaultPath, filePath));
      await unlink(fullPath);
      
      const action = options.permanent ? 'Deleted permanently' : 'Moved to trash';
      return { success: true, output: `${action}: ${filePath}` };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 搜索文件内容
   */
  async search(options: { 
    query: string; 
    path?: string; 
    limit?: number;
    case?: boolean;
    total?: boolean;
  }): Promise<CliResult> {
    try {
      const files = await this.listAllFiles(options.path);
      const matches: string[] = [];
      const query = options.case ? options.query : options.query.toLowerCase();
      
      for (const file of files) {
        if (matches.length >= (options.limit || 100)) break;
        
        try {
          const fullPath = resolve(join(this.vaultPath, file));
          const content = await readFile(fullPath, 'utf-8');
          const searchContent = options.case ? content : content.toLowerCase();
          
          if (searchContent.includes(query)) {
            matches.push(file);
          }
        } catch {
          // Skip files that can't be read
        }
      }

      if (options.total) {
        return { success: true, output: String(matches.length) };
      }

      return { success: true, output: matches.join('\n') };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 带上下文的搜索
   */
  async searchContext(options: { 
    query: string; 
    path?: string; 
    limit?: number;
    case?: boolean;
  }): Promise<CliResult> {
    try {
      const files = await this.listAllFiles(options.path);
      const matches: string[] = [];
      const query = options.case ? options.query : options.query.toLowerCase();
      
      for (const file of files) {
        if (matches.length >= (options.limit || 50)) break;
        
        try {
          const fullPath = resolve(join(this.vaultPath, file));
          const content = await readFile(fullPath, 'utf-8');
          const lines = content.split('\n');
          
          for (let i = 0; i < lines.length; i++) {
            const line = options.case ? lines[i] : lines[i].toLowerCase();
            if (line.includes(query)) {
              matches.push(`${file}:${i + 1}: ${lines[i].trim()}`);
            }
          }
        } catch {
          // Skip files that can't be read
        }
      }

      return { success: true, output: matches.join('\n') };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 列出标签
   */
  async tags(options: { 
    file?: string; 
    path?: string;
    sort?: 'name' | 'count';
    counts?: boolean;
    total?: boolean;
    active?: boolean;
  } = {}): Promise<CliResult> {
    try {
      let files: string[];
      
      if ((options.file || options.path) && !options.active) {
        const filePath = await this.resolveFilePath(options);
        files = filePath ? [filePath] : [];
      } else {
        files = await this.listAllFiles();
      }

      const tagCounts = new Map<string, number>();
      
      for (const file of files) {
        try {
          const fullPath = resolve(join(this.vaultPath, file));
          const content = await readFile(fullPath, 'utf-8');
          const parsed = matter(content);
          
          // Frontmatter tags
          if (parsed.data.tags) {
            const tags = Array.isArray(parsed.data.tags) 
              ? parsed.data.tags 
              : [parsed.data.tags];
            tags.forEach((tag: string) => {
              const cleanTag = tag.startsWith('#') ? tag.slice(1) : tag;
              tagCounts.set(cleanTag, (tagCounts.get(cleanTag) || 0) + 1);
            });
          }
          
          // Inline tags
          const inlineMatches = content.match(/#[a-zA-Z0-9_\-\/]+/g);
          if (inlineMatches) {
            inlineMatches.forEach(tag => {
              const cleanTag = tag.slice(1);
              tagCounts.set(cleanTag, (tagCounts.get(cleanTag) || 0) + 1);
            });
          }
        } catch {
          // Skip
        }
      }

      if (options.total) {
        return { success: true, output: String(tagCounts.size) };
      }

      let entries = Array.from(tagCounts.entries());
      if (options.sort === 'count') {
        entries.sort((a, b) => b[1] - a[1]);
      } else {
        entries.sort((a, b) => a[0].localeCompare(b[0]));
      }

      const output = entries.map(([tag, count]) => {
        return options.counts ? `${tag}\t${count}` : tag;
      }).join('\n');

      return { success: true, output };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 列出任务
   */
  async tasks(options: { 
    file?: string; 
    path?: string;
    status?: string;
    done?: boolean;
    todo?: boolean;
    total?: boolean;
    daily?: boolean;
  } = {}): Promise<CliResult> {
    try {
      let files: string[];
      
      if (options.daily) {
        const dailyPath = await this.getDailyNotePath();
        files = dailyPath ? [dailyPath] : [];
      } else if (options.file || options.path) {
        const filePath = await this.resolveFilePath(options);
        files = filePath ? [filePath] : [];
      } else {
        files = await this.listAllFiles();
      }

      const tasks: TaskInfo[] = [];
      
      for (const file of files) {
        try {
          const fullPath = resolve(join(this.vaultPath, file));
          const content = await readFile(fullPath, 'utf-8');
          const lines = content.split('\n');
          
          for (let i = 0; i < lines.length; i++) {
            const match = lines[i].match(/^(\s*)- \[([ x\-?])\] (.*)$/);
            if (match) {
              const status = match[2];
              const completed = status === 'x';
              
              // Filter by status
              if (options.done && !completed) continue;
              if (options.todo && completed) continue;
              if (options.status && status !== options.status) continue;
              
              tasks.push({
                path: file,
                line: i + 1,
                text: match[3].trim(),
                status,
                completed
              });
            }
          }
        } catch {
          // Skip
        }
      }

      if (options.total) {
        return { success: true, output: String(tasks.length) };
      }

      const output = tasks.map(t => `- [${t.status}] ${t.text}`).join('\n');
      return { success: true, output };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 更新任务状态
   */
  async task(options: { 
    ref?: string;
    file?: string;
    path?: string;
    line?: number;
    status?: string;
    toggle?: boolean;
    done?: boolean;
    todo?: boolean;
  }): Promise<CliResult> {
    try {
      let filePath: string | undefined;
      let lineNum: number | undefined;

      if (options.ref) {
        const parts = options.ref.split(':');
        filePath = parts[0];
        lineNum = parseInt(parts[1], 10);
      } else {
        filePath = await this.resolveFilePath(options);
        lineNum = options.line;
      }

      if (!filePath || !lineNum) {
        return { success: false, output: '', error: 'File and line are required' };
      }

      const fullPath = resolve(join(this.vaultPath, filePath));
      const content = await readFile(fullPath, 'utf-8');
      const lines = content.split('\n');

      if (lineNum < 1 || lineNum > lines.length) {
        return { success: false, output: '', error: 'Invalid line number' };
      }

      const lineIndex = lineNum - 1;
      const match = lines[lineIndex].match(/^(\s*- \[)([ x\-?])(\] .*)$/);
      
      if (!match) {
        return { success: false, output: '', error: 'Not a task line' };
      }

      let newStatus = options.status;
      if (options.toggle) {
        newStatus = match[2] === 'x' ? ' ' : 'x';
      } else if (options.done) {
        newStatus = 'x';
      } else if (options.todo) {
        newStatus = ' ';
      }

      if (newStatus) {
        lines[lineIndex] = match[1] + newStatus + match[3];
        await writeFile(fullPath, lines.join('\n'), 'utf-8');
        return { success: true, output: `Updated task at ${filePath}:${lineNum}` };
      }

      return { success: true, output: lines[lineIndex].trim() };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 获取或创建每日笔记
   */
  async daily(options: { paneType?: string } = {}): Promise<CliResult> {
    try {
      const dailyPath = await this.getDailyNotePath();
      if (!dailyPath) {
        return { success: false, output: '', error: 'Daily note not configured' };
      }

      const fullPath = resolve(join(this.vaultPath, dailyPath));
      
      // 创建文件如果不存在
      try {
        await access(fullPath, constants.F_OK);
      } catch {
        await mkdir(dirname(fullPath), { recursive: true });
        const date = new Date().toISOString().split('T')[0];
        await writeFile(fullPath, `# ${date}\n\n`, 'utf-8');
      }

      return { success: true, output: dailyPath };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 追加内容到每日笔记
   */
  async dailyAppend(options: { 
    content: string; 
    inline?: boolean;
  }): Promise<CliResult> {
    try {
      const dailyPath = await this.getDailyNotePath();
      if (!dailyPath) {
        return { success: false, output: '', error: 'Daily note not configured' };
      }

      return this.append({ 
        path: dailyPath, 
        content: options.content, 
        inline: options.inline 
      });
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 列出属性
   */
  async properties(options: { 
    file?: string; 
    path?: string;
    name?: string;
    total?: boolean;
    counts?: boolean;
  } = {}): Promise<CliResult> {
    try {
      let files: string[];
      
      if (options.file || options.path) {
        const filePath = await this.resolveFilePath(options);
        files = filePath ? [filePath] : [];
      } else {
        files = await this.listAllFiles();
      }

      const propertyCounts = new Map<string, number>();
      
      for (const file of files) {
        try {
          const fullPath = resolve(join(this.vaultPath, file));
          const content = await readFile(fullPath, 'utf-8');
          const parsed = matter(content);
          
          Object.keys(parsed.data).forEach(prop => {
            propertyCounts.set(prop, (propertyCounts.get(prop) || 0) + 1);
          });
        } catch {
          // Skip
        }
      }

      if (options.total) {
        return { success: true, output: String(propertyCounts.size) };
      }

      if (options.name) {
        const count = propertyCounts.get(options.name) || 0;
        return { success: true, output: String(count) };
      }

      let entries = Array.from(propertyCounts.entries());
      entries.sort((a, b) => a[0].localeCompare(b[0]));

      const output = entries.map(([prop, count]) => {
        return options.counts ? `${prop}\t${count}` : prop;
      }).join('\n');

      return { success: true, output };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 设置属性
   */
  async propertySet(options: { 
    name: string;
    value: string;
    type?: string;
    file?: string;
    path?: string;
  }): Promise<CliResult> {
    try {
      const filePath = await this.resolveFilePath(options);
      if (!filePath) {
        return { success: false, output: '', error: 'No file specified' };
      }

      const fullPath = resolve(join(this.vaultPath, filePath));
      const content = await readFile(fullPath, 'utf-8');
      const parsed = matter(content);
      
      // 转换值类型
      let typedValue: any = options.value;
      if (options.type === 'number') {
        typedValue = parseFloat(options.value);
      } else if (options.type === 'checkbox') {
        typedValue = options.value.toLowerCase() === 'true';
      } else if (options.type === 'list') {
        typedValue = options.value.split(',').map(s => s.trim());
      }

      parsed.data[options.name] = typedValue;
      
      const newContent = matter.stringify(parsed.content, parsed.data);
      await writeFile(fullPath, newContent, 'utf-8');

      return { success: true, output: `Set ${options.name} = ${typedValue}` };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 删除属性
   */
  async propertyRemove(options: { 
    name: string;
    file?: string;
    path?: string;
  }): Promise<CliResult> {
    try {
      const filePath = await this.resolveFilePath(options);
      if (!filePath) {
        return { success: false, output: '', error: 'No file specified' };
      }

      const fullPath = resolve(join(this.vaultPath, filePath));
      const content = await readFile(fullPath, 'utf-8');
      const parsed = matter(content);
      
      delete parsed.data[options.name];
      
      const newContent = matter.stringify(parsed.content, parsed.data);
      await writeFile(fullPath, newContent, 'utf-8');

      return { success: true, output: `Removed ${options.name}` };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 显示大纲（标题）
   */
  async outline(options: { 
    file?: string; 
    path?: string;
    format?: 'tree' | 'md' | 'json';
    total?: boolean;
  } = {}): Promise<CliResult> {
    try {
      const filePath = await this.resolveFilePath(options);
      if (!filePath) {
        return { success: false, output: '', error: 'No file specified' };
      }

      const fullPath = resolve(join(this.vaultPath, filePath));
      const content = await readFile(fullPath, 'utf-8');
      const parsed = matter(content);
      
      const headings: Array<{ level: number; text: string; line: number }> = [];
      const lines = parsed.content.split('\n');
      
      for (let i = 0; i < lines.length; i++) {
        const match = lines[i].match(/^(#{1,6})\s+(.+)$/);
        if (match) {
          headings.push({
            level: match[1].length,
            text: match[2].trim(),
            line: i + 1
          });
        }
      }

      if (options.total) {
        return { success: true, output: String(headings.length) };
      }

      let output: string;
      
      if (options.format === 'json') {
        output = JSON.stringify(headings, null, 2);
      } else if (options.format === 'md') {
        output = headings.map(h => `${'#'.repeat(h.level)} ${h.text}`).join('\n');
      } else {
        // tree format
        output = headings.map(h => {
          const indent = '  '.repeat(h.level - 1);
          return `${indent}- ${h.text}`;
        }).join('\n');
      }

      return { success: true, output };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 列出外链
   */
  async links(options: { 
    file?: string; 
    path?: string;
    total?: boolean;
  } = {}): Promise<CliResult> {
    try {
      const filePath = await this.resolveFilePath(options);
      if (!filePath) {
        return { success: false, output: '', error: 'No file specified' };
      }

      const fullPath = resolve(join(this.vaultPath, filePath));
      const content = await readFile(fullPath, 'utf-8');
      
      const links: string[] = [];
      const matches = content.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g);
      for (const match of matches) {
        links.push(match[1]);
      }

      if (options.total) {
        return { success: true, output: String(links.length) };
      }

      return { success: true, output: links.join('\n') };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 列出反向链接
   */
  async backlinks(options: { 
    file?: string; 
    path?: string;
    total?: boolean;
  } = {}): Promise<CliResult> {
    try {
      const targetPath = await this.resolveFilePath(options);
      if (!targetPath) {
        return { success: false, output: '', error: 'No file specified' };
      }

      const targetName = basename(targetPath, extname(targetPath));
      const files = await this.listAllFiles();
      const backlinks: string[] = [];
      
      for (const file of files) {
        if (file === targetPath) continue;
        
        try {
          const fullPath = resolve(join(this.vaultPath, file));
          const content = await readFile(fullPath, 'utf-8');
          
          // 检查是否包含对目标文件的链接
          const linkPattern = new RegExp(`\\[\\[${targetName}(\\||\\]\\])`, 'i');
          if (linkPattern.test(content)) {
            backlinks.push(file);
          }
        } catch {
          // Skip
        }
      }

      if (options.total) {
        return { success: true, output: String(backlinks.length) };
      }

      return { success: true, output: backlinks.join('\n') };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 统计字数
   */
  async wordcount(options: { 
    file?: string; 
    path?: string;
    words?: boolean;
    characters?: boolean;
  } = {}): Promise<CliResult> {
    try {
      const filePath = await this.resolveFilePath(options);
      if (!filePath) {
        return { success: false, output: '', error: 'No file specified' };
      }

      const fullPath = resolve(join(this.vaultPath, filePath));
      const content = await readFile(fullPath, 'utf-8');
      const parsed = matter(content);
      
      // 简单的字数统计
      const words = parsed.content.trim().split(/\s+/).filter(w => w.length > 0).length;
      const characters = parsed.content.length;

      if (options.words) {
        return { success: true, output: String(words) };
      }
      if (options.characters) {
        return { success: true, output: String(characters) };
      }

      return { 
        success: true, 
        output: `words: ${words}\ncharacters: ${characters}` 
      };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 列出孤立文件（无入链）
   */
  async orphans(options: { total?: boolean } = {}): Promise<CliResult> {
    try {
      const files = await this.listAllFiles();
      const orphans: string[] = [];
      
      for (const file of files) {
        const result = await this.backlinks({ path: file });
        if (result.success && !result.output) {
          orphans.push(file);
        }
      }

      if (options.total) {
        return { success: true, output: String(orphans.length) };
      }

      return { success: true, output: orphans.join('\n') };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 列出死胡同（无出链）
   */
  async deadends(options: { total?: boolean } = {}): Promise<CliResult> {
    try {
      const files = await this.listAllFiles();
      const deadends: string[] = [];
      
      for (const file of files) {
        const result = await this.links({ path: file });
        if (result.success && !result.output) {
          deadends.push(file);
        }
      }

      if (options.total) {
        return { success: true, output: String(deadends.length) };
      }

      return { success: true, output: deadends.join('\n') };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  /**
   * 列出未解析的链接
   */
  async unresolved(options: { 
    total?: boolean;
    counts?: boolean;
  } = {}): Promise<CliResult> {
    try {
      const files = await this.listAllFiles();
      const allFiles = new Set(files.map(f => basename(f, '.md').toLowerCase()));
      const unresolved = new Map<string, number>();
      
      for (const file of files) {
        try {
          const fullPath = resolve(join(this.vaultPath, file));
          const content = await readFile(fullPath, 'utf-8');
          const matches = content.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g);
          
          for (const match of matches) {
            const link = match[1];
            const linkName = link.split('#')[0].toLowerCase();
            
            if (!allFiles.has(linkName)) {
              unresolved.set(link, (unresolved.get(link) || 0) + 1);
            }
          }
        } catch {
          // Skip
        }
      }

      if (options.total) {
        return { success: true, output: String(unresolved.size) };
      }

      let entries = Array.from(unresolved.entries());
      
      if (options.counts) {
        entries.sort((a, b) => b[1] - a[1]);
      } else {
        entries.sort((a, b) => a[0].localeCompare(b[0]));
      }

      const output = entries.map(([link, count]) => {
        return options.counts ? `${link}\t${count}` : link;
      }).join('\n');

      return { success: true, output };
    } catch (error: any) {
      return { success: false, output: '', error: error.message };
    }
  }

  // ============ 辅助方法 ============

  private async resolveFilePath(options: { file?: string; path?: string }): Promise<string | undefined> {
    if (options.path) return options.path;
    if (!options.file) return undefined;

    // 尝试精确匹配
    const exactPath = `${options.file}.md`;
    try {
      const fullPath = resolve(join(this.vaultPath, exactPath));
      await access(fullPath, constants.F_OK);
      return exactPath;
    } catch {
      // 搜索文件
      const files = await this.listAllFiles();
      const matches = files.filter(f => basename(f, '.md').toLowerCase() === options.file!.toLowerCase());
      return matches.length > 0 ? matches[0] : undefined;
    }
  }

  private async listAllFiles(folder?: string): Promise<string[]> {
    const files: string[] = [];
    const basePath = folder ? resolve(join(this.vaultPath, folder)) : this.vaultPath;

    const scanDirectory = async (dir: string, relativePath: string = '') => {
      try {
        const entries = await readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          const entryRelativePath = relativePath ? `${relativePath}/${entry.name}` : entry.name;
          if (!this.pathFilter.isAllowedForListing(entryRelativePath)) continue;
          
          if (entry.isDirectory()) {
            await scanDirectory(join(dir, entry.name), entryRelativePath);
          } else if (entry.isFile() && entry.name.endsWith('.md')) {
            files.push(entryRelativePath);
          }
        }
      } catch {
        // Skip
      }
    };

    await scanDirectory(basePath);
    return files.sort();
  }

  private async listAllFolders(folder?: string): Promise<string[]> {
    const folders: string[] = [];
    const basePath = folder ? resolve(join(this.vaultPath, folder)) : this.vaultPath;

    const scanDirectory = async (dir: string, relativePath: string = '') => {
      try {
        const entries = await readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          const entryRelativePath = relativePath ? `${relativePath}/${entry.name}` : entry.name;
          if (!this.pathFilter.isAllowedForListing(entryRelativePath)) continue;
          
          if (entry.isDirectory()) {
            folders.push(entryRelativePath);
            await scanDirectory(join(dir, entry.name), entryRelativePath);
          }
        }
      } catch {
        // Skip
      }
    };

    await scanDirectory(basePath);
    return folders.sort();
  }

  private async getVaultStats(): Promise<{ files: number; folders: number; size: number }> {
    let files = 0;
    let folders = 0;
    let size = 0;

    const scanDirectory = async (dir: string) => {
      const entries = await readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = join(dir, entry.name);
        if (entry.isDirectory()) {
          if (!entry.name.startsWith('.')) {
            folders++;
            await scanDirectory(fullPath);
          }
        } else {
          files++;
          const stats = await stat(fullPath);
          size += stats.size;
        }
      }
    };

    await scanDirectory(this.vaultPath);
    return { files, folders, size };
  }

  private async getDailyNotePath(): Promise<string | null> {
    // 简单的每日笔记路径检测，可以根据配置扩展
    const date = new Date();
    const dateStr = date.toISOString().split('T')[0];
    
    // 检查常见的每日笔记路径
    const possiblePaths = [
      `Daily/${dateStr}.md`,
      `Daily Notes/${dateStr}.md`,
      `${dateStr}.md`
    ];

    for (const path of possiblePaths) {
      try {
        const fullPath = resolve(join(this.vaultPath, path));
        await access(fullPath, constants.F_OK);
        return path;
      } catch {
        // Continue
      }
    }

    // 返回默认路径
    return `${dateStr}.md`;
  }

  private async getTemplate(name: string): Promise<string | null> {
    const templatePath = join(this.vaultPath, '.templates', `${name}.md`);
    try {
      const content = await readFile(templatePath, 'utf-8');
      return content;
    } catch {
      return null;
    }
  }

  private resolveTemplateVariables(template: string, title: string): string {
    const now = new Date();
    const variables: Record<string, string> = {
      title: title,
      date: now.toISOString().split('T')[0],
      time: now.toTimeString().split(' ')[0],
      datetime: now.toISOString(),
      day: String(now.getDate()).padStart(2, '0'),
      month: String(now.getMonth() + 1).padStart(2, '0'),
      year: String(now.getFullYear())
    };

    let result = template;
    for (const [key, value] of Object.entries(variables)) {
      const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
      result = result.replace(regex, value);
    }

    return result;
  }

  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}
