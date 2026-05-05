// dataview.ts - Dataview查询处理器

import { join, resolve, dirname, basename } from 'path';
import { readdir, readFile } from 'node:fs/promises';
import matter from 'gray-matter';
import type { PathFilter } from './pathfilter.js';
import type { DataviewNote } from './types.js';

export class DataviewProcessor {
  private vaultPath: string;
  private pathFilter: PathFilter;

  constructor(vaultPath: string, pathFilter: PathFilter) {
    this.vaultPath = vaultPath;
    this.pathFilter = pathFilter;
  }

  async processContent(content: string, currentNotePath: string): Promise<string> {
    let processedContent = content;

    // Process dataview blocks
    processedContent = await this.processDataviewBlocks(processedContent, currentNotePath);

    // Process inline dataview expressions
    processedContent = await this.processInlineExpressions(processedContent, currentNotePath);

    return processedContent;
  }

  private async processDataviewBlocks(content: string, currentNotePath: string): Promise<string> {
    const dataviewRegex = /```dataview\s*\n([\s\S]*?)\n```/g;
    const matches = [...content.matchAll(dataviewRegex)];

    let result = content;
    // Process in reverse order to preserve indices
    for (const match of matches.reverse()) {
      const fullMatch = match[0];
      const query = match[1].trim();
      const tableMarkdown = await this.executeDataviewQuery(query, currentNotePath);
      result = result.slice(0, match.index) + tableMarkdown + result.slice(match.index! + fullMatch.length);
    }

    return result;
  }

  private async processInlineExpressions(content: string, currentNotePath: string): Promise<string> {
    // Match inline expressions: `= expression` or `=this.property`
    const inlineRegex = /`\s*=\s*([^`]+)`/g;
    
    let result = content;
    let match;
    const note = await this.readNoteForDataview(currentNotePath);

    // Use a loop to handle all matches
    while ((match = inlineRegex.exec(result)) !== null) {
      const fullMatch = match[0];
      const expression = match[1].trim();
      const value = await this.evaluateInlineExpression(expression, note, currentNotePath);
      
      // Replace this occurrence and reset regex to continue from beginning
      result = result.replace(fullMatch, value);
      inlineRegex.lastIndex = 0;
    }

    return result;
  }

  private async executeDataviewQuery(query: string, currentNotePath: string): Promise<string> {
    const lines = query.split('\n').map(l => l.trim()).filter(l => l);
    if (lines.length === 0) return '> Empty dataview query';

    const firstLine = lines[0].toLowerCase();

    if (firstLine.startsWith('table')) {
      return await this.executeTableQuery(lines, currentNotePath);
    } else if (firstLine.startsWith('list')) {
      return await this.executeListQuery(lines, currentNotePath);
    } else if (firstLine.startsWith('task')) {
      return await this.executeTaskQuery(lines, currentNotePath);
    } else if (firstLine.startsWith('calendar')) {
      return await this.executeCalendarQuery(lines, currentNotePath);
    }

    return '> Unsupported dataview query type';
  }

  private async executeTableQuery(lines: string[], currentNotePath: string): Promise<string> {
    const firstLine = lines[0];
    const fromMatch = lines.join(' ').match(/from\s+(\S+)/i);
    const whereMatch = lines.join(' ').match(/where\s+(.+)(?:\s+(?:sort|limit|group|flatten|$))/i);

    let fields: string[] = [];
    const tableMatch = firstLine.match(/table\s+(.+)/i);
    if (tableMatch) {
      fields = tableMatch[1]
        .split(/,\s*/)
        .map(f => f.trim())
        .filter(f => f && !f.toLowerCase().startsWith('from'));
    }

    if (fields.length === 0) {
      fields = ['file.name', 'file.path'];
    }

    const source = fromMatch ? fromMatch[1] : '""';
    const whereCondition = whereMatch ? whereMatch[1].trim() : null;

    const notes = await this.getNotesFromSource(source, currentNotePath);
    const filteredNotes = whereCondition 
      ? notes.filter(note => this.evaluateWhereCondition(whereCondition, note))
      : notes;

    // Build markdown table
    let table = '| ' + fields.join(' | ') + ' |\n';
    table += '| ' + fields.map(() => '---').join(' | ') + ' |\n';

    for (const note of filteredNotes) {
      const values = fields.map(field => {
        const value = this.getFieldValue(field, note);
        return this.formatValueForTable(value);
      });
      table += '| ' + values.join(' | ') + ' |\n';
    }

    if (filteredNotes.length === 0) {
      table += '| *No results* |' + fields.slice(1).map(() => '').join(' |') + ' |\n';
    }

    return table;
  }

  private async executeListQuery(lines: string[], currentNotePath: string): Promise<string> {
    const fromMatch = lines.join(' ').match(/from\s+(\S+)/i);
    const whereMatch = lines.join(' ').match(/where\s+(.+)/i);

    const source = fromMatch ? fromMatch[1] : '""';
    const whereCondition = whereMatch ? whereMatch[1] : null;

    const notes = await this.getNotesFromSource(source, currentNotePath);
    const filteredNotes = whereCondition 
      ? notes.filter(note => this.evaluateWhereCondition(whereCondition, note))
      : notes;

    let list = '';
    for (const note of filteredNotes) {
      const title = note.frontmatter?.title || basename(note.path, '.md');
      list += `- [[${title}]]\n`;
    }

    return list || '> No results found';
  }

  private async executeTaskQuery(lines: string[], currentNotePath: string): Promise<string> {
    const fromMatch = lines.join(' ').match(/from\s+(\S+)/i);
    const whereMatch = lines.join(' ').match(/where\s+(.+)/i);
    const completedMatch = lines.join(' ').match(/completed\s*[=:!]+\s*(true|false)/i);

    const source = fromMatch ? fromMatch[1] : '""';
    const whereCondition = whereMatch ? whereMatch[1] : null;
    const showCompleted = completedMatch ? completedMatch[1].toLowerCase() === 'true' : true;

    const notes = await this.getNotesFromSource(source, currentNotePath);
    const filteredNotes = whereCondition 
      ? notes.filter(note => this.evaluateWhereCondition(whereCondition, note))
      : notes;

    let tasks = '';
    let totalTasks = 0;

    for (const note of filteredNotes) {
      // Match tasks: - [ ] or - [x]
      const taskRegex = /- \[([ x])\] (.+)/g;
      const taskMatches = [...note.content.matchAll(taskRegex)];
      
      const noteTasks: string[] = [];
      for (const match of taskMatches) {
        const isCompleted = match[1] === 'x';
        const taskText = match[2].trim();
        
        // Filter by completed status if specified
        if (completedMatch && isCompleted !== showCompleted) {
          continue;
        }
        
        const checkbox = isCompleted ? '- [x]' : '- [ ]';
        noteTasks.push(`${checkbox} ${taskText}`);
        totalTasks++;
      }

      if (noteTasks.length > 0) {
        tasks += `**${basename(note.path, '.md')}**\n`;
        tasks += noteTasks.join('\n') + '\n\n';
      }
    }

    return tasks || '> No tasks found';
  }

  private async executeCalendarQuery(lines: string[], currentNotePath: string): Promise<string> {
    return '> Calendar queries are not supported in this implementation\n\n' +
           '> Query preview:\n```\n' + lines.join('\n') + '\n```';
  }

  private async getNotesFromSource(source: string, currentNotePath: string): Promise<DataviewNote[]> {
    const notes: DataviewNote[] = [];
    const cleanSource = source.replace(/^["']|["']$/g, '');

    if (cleanSource.startsWith('#')) {
      // Tag-based source
      const tag = cleanSource.startsWith('#') ? cleanSource : '#' + cleanSource;
      const allFiles = await this.listVaultFiles();
      for (const file of allFiles) {
        const note = await this.readNoteForDataview(file);
        const tags = this.extractTags(note);
        if (tags.includes(tag) || tags.some(t => t.startsWith(tag + '/'))) {
          notes.push(note);
        }
      }
    } else if (cleanSource === '""' || cleanSource === '' || cleanSource === '/') {
      // All notes
      const allFiles = await this.listVaultFiles();
      for (const file of allFiles) {
        notes.push(await this.readNoteForDataview(file));
      }
    } else if (cleanSource.startsWith('"') && cleanSource.endsWith('"')) {
      // Folder path
      const folderPath = cleanSource.slice(1, -1);
      const allFiles = await this.listVaultFiles();
      for (const file of allFiles) {
        if (file.startsWith(folderPath) || file.startsWith(folderPath + '/')) {
          notes.push(await this.readNoteForDataview(file));
        }
      }
    } else if (cleanSource.toLowerCase() === 'this') {
      // Current note
      notes.push(await this.readNoteForDataview(currentNotePath));
    } else {
      // Try as folder or tag
      const allFiles = await this.listVaultFiles();
      for (const file of allFiles) {
        if (file.includes(cleanSource)) {
          notes.push(await this.readNoteForDataview(file));
        }
      }
    }

    return notes;
  }

  private async readNoteForDataview(relativePath: string): Promise<DataviewNote> {
    const fullPath = resolve(join(this.vaultPath, relativePath));
    try {
      const content = await readFile(fullPath, 'utf-8');
      const parsed = matter(content);
      return {
        path: relativePath,
        frontmatter: parsed.data,
        content: parsed.content
      };
    } catch (error) {
      return {
        path: relativePath,
        frontmatter: {},
        content: ''
      };
    }
  }

  private async listVaultFiles(): Promise<string[]> {
    const files: string[] = [];

    const scanDirectory = async (dir: string, relativePath: string = '') => {
      try {
        const entries = await readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          const entryRelativePath = relativePath ? `${relativePath}/${entry.name}` : entry.name;
          if (!this.pathFilter.isAllowedForListing(entryRelativePath)) {
            continue;
          }
          if (entry.isDirectory()) {
            await scanDirectory(join(dir, entry.name), entryRelativePath);
          } else if (entry.isFile() && entry.name.endsWith('.md')) {
            files.push(entryRelativePath);
          }
        }
      } catch (error) {
        // Skip inaccessible directories
      }
    };

    await scanDirectory(this.vaultPath);
    return files.sort();
  }

  private extractTags(note: DataviewNote): string[] {
    const tags: string[] = [];

    // Frontmatter tags
    if (note.frontmatter.tags) {
      if (Array.isArray(note.frontmatter.tags)) {
        tags.push(...note.frontmatter.tags.map((t: string) => t.startsWith('#') ? t : '#' + t));
      } else if (typeof note.frontmatter.tags === 'string') {
        const parsedTags = note.frontmatter.tags.split(',').map((t: string) => {
          const trimmed = t.trim();
          return trimmed.startsWith('#') ? trimmed : '#' + trimmed;
        });
        tags.push(...parsedTags);
      }
    }

    // Inline tags
    const inlineMatches = note.content.match(/#[a-zA-Z0-9_\-\/]+/g);
    if (inlineMatches) {
      tags.push(...inlineMatches);
    }

    return [...new Set(tags)];
  }

  private evaluateWhereCondition(condition: string, note: DataviewNote): boolean {
    try {
      // Simple condition evaluation
      // Support: field = value, field != value, contains(field, value), field > value, etc.
      
      // Replace field references with actual values
      const evaluableCondition = condition.replace(/\b([a-zA-Z_][a-zA-Z0-9_.]*)\b/g, (match) => {
        const lowerMatch = match.toLowerCase();
        if (['true', 'false', 'null', 'undefined', 'and', 'or', 'not', 'contains'].includes(lowerMatch)) {
          return match;
        }
        const value = this.getFieldValue(match, note);
        if (typeof value === 'string') {
          return JSON.stringify(value);
        }
        if (Array.isArray(value)) {
          return JSON.stringify(value);
        }
        if (value === null || value === undefined) {
          return 'null';
        }
        return String(value);
      });

      // Handle contains function
      const containsCondition = evaluableCondition.replace(
        /contains\s*\(\s*([^,]+)\s*,\s*([^)]+)\s*\)/gi,
        (match, arr, searchVal) => {
          try {
            const array = JSON.parse(arr);
            const searchValue = JSON.parse(searchVal);
            if (Array.isArray(array)) {
              return array.includes(searchValue).toString();
            }
            return 'false';
          } catch {
            return 'false';
          }
        }
      );

      // Simple evaluation
      const result = Function('"use strict"; return (' + containsCondition + ')')();
      return Boolean(result);
    } catch (error) {
      return false;
    }
  }

  private getFieldValue(field: string, note: DataviewNote): any {
    const fieldLower = field.toLowerCase();

    // File metadata
    if (fieldLower === 'file.name') {
      return basename(note.path, '.md');
    }
    if (fieldLower === 'file.path') {
      return note.path;
    }
    if (fieldLower === 'file.folder') {
      return dirname(note.path);
    }
    if (fieldLower === 'file.ext') {
      return '.md';
    }
    if (fieldLower === 'file.size') {
      return note.content.length;
    }
    if (fieldLower === 'file.ctime' || fieldLower === 'file.cday') {
      return new Date().toISOString().split('T')[0];
    }
    if (fieldLower === 'file.mtime' || fieldLower === 'file.mday') {
      return new Date().toISOString().split('T')[0];
    }
    if (fieldLower === 'file.tags') {
      return this.extractTags(note);
    }
    if (fieldLower === 'file.inlinks') {
      return []; // Would need to scan all notes to find backlinks
    }
    if (fieldLower === 'file.outlinks') {
      const links = [...note.content.matchAll(/\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g)];
      return links.map(m => m[1]);
    }
    if (fieldLower === 'file.etags') {
      return this.extractTags(note).filter(t => t.startsWith('#'));
    }
    if (fieldLower === 'file.link') {
      return `[[${basename(note.path, '.md')}]]`;
    }

    // Frontmatter fields (support nested paths like author.name)
    if (field.includes('.')) {
      const parts = field.split('.');
      let value: any = note.frontmatter;
      for (const part of parts) {
        value = value?.[part];
        if (value === undefined) break;
      }
      return value;
    }

    return note.frontmatter[field] ?? note.frontmatter[fieldLower] ?? null;
  }

  private formatValueForTable(value: any): string {
    if (value === null || value === undefined) {
      return '-';
    }
    if (Array.isArray(value)) {
      if (value.length === 0) return '-';
      return value.map(v => {
        if (typeof v === 'string' && v.startsWith('[[') && v.endsWith(']]')) {
          return v;
        }
        if (typeof v === 'string' && !v.includes('|') && !v.includes(']')) {
          return `[[${v}]]`;
        }
        return this.formatValueForTable(v);
      }).join(', ');
    }
    if (typeof value === 'object') {
      return JSON.stringify(value);
    }
    if (typeof value === 'boolean') {
      return value ? '✓' : '✗';
    }
    if (typeof value === 'string') {
      // Preserve wikilinks
      if (value.startsWith('[[') && value.endsWith(']]')) {
        return value;
      }
      // Convert file paths to wikilinks
      if (value.endsWith('.md') && !value.includes(' ')) {
        return `[[${basename(value, '.md')}]]`;
      }
    }
    return String(value).replace(/\|/g, '\\|');
  }

  private async evaluateInlineExpression(expression: string, note: DataviewNote, currentNotePath: string): Promise<string> {
    // Handle this.property
    if (expression.startsWith('this.')) {
      const field = expression.slice(5);
      const value = this.getFieldValue(field, note);
      return this.formatValueForTable(value);
    }

    // Handle file.property
    if (expression.startsWith('file.')) {
      const field = expression;
      const value = this.getFieldValue(field, note);
      return this.formatValueForTable(value);
    }

    // Handle date functions
    if (expression.includes('date(') || expression.includes('dur(')) {
      try {
        // Simple date extraction
        const dateMatch = expression.match(/date\s*\(\s*["']?([^"')]+)["']?\s*\)/);
        if (dateMatch) {
          const dateStr = dateMatch[1];
          const date = new Date(dateStr);
          if (!isNaN(date.getTime())) {
            return date.toISOString().split('T')[0];
          }
        }
      } catch {
        // Fall through
      }
    }

    // Handle simple calculations
    try {
      // Check if it's a simple arithmetic expression
      if (/^[\d\s\+\-\*\/\(\)\.]+$/.test(expression)) {
        const result = Function('"use strict"; return (' + expression + ')')();
        return String(result);
      }
    } catch {
      // Fall through
    }

    // Return original if can't evaluate
    return '`=' + expression + '`';
  }
}
