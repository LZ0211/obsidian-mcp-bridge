// filesystem.ts - 文件系统服务

import { join, resolve, relative, dirname, basename } from 'path';
import {
  readdir, stat, readFile, writeFile, unlink, mkdir, access, rename, copyFile, rmdir
} from 'node:fs/promises';
import { constants } from 'node:fs';
import { FrontmatterHandler } from './frontmatter.js';
import { PathFilter } from './pathfilter.js';
import { DataviewProcessor } from './dataview.js';
import { BaseProcessor, BaseFile, ViewConfig } from './base.js';
import { generateObsidianUri } from './uri.js';
import type {
  ParsedNote,
  NoteWriteParams,
  PatchNoteParams,
  PatchNoteResult,
  DeleteNoteParams,
  DeleteResult,
  DirectoryListing,
  MoveNoteParams,
  MoveFileParams,
  MoveResult,
  BatchReadParams,
  BatchReadResult,
  TagManagementParams,
  TagManagementResult,
  VaultStats
} from './types.js';

export class FileSystemService {
  private frontmatterHandler: FrontmatterHandler;
  private pathFilter: PathFilter;
  private dataviewProcessor: DataviewProcessor;

  constructor(private vaultPath: string) {
    this.vaultPath = resolve(vaultPath);
    this.pathFilter = new PathFilter();
    this.frontmatterHandler = new FrontmatterHandler();
    this.dataviewProcessor = new DataviewProcessor(this.vaultPath, this.pathFilter);
  }

  private resolvePath(relativePath: string): string {
    if (!relativePath) {
      relativePath = '';
    }
    relativePath = relativePath.trim();
    const normalizedPath = relativePath.startsWith('/') ? relativePath.slice(1) : relativePath;
    const fullPath = resolve(join(this.vaultPath, normalizedPath));
    const relativeToVault = relative(this.vaultPath, fullPath);
    if (relativeToVault.startsWith('..')) {
      throw new Error(`Path traversal not allowed: ${relativePath}`);
    }
    return fullPath;
  }

  async readNote(notePath: string, processDataview: boolean = false): Promise<ParsedNote> {
    const fullPath = this.resolvePath(notePath);

    if (!this.pathFilter.isAllowed(notePath)) {
      throw new Error(`Access denied: ${notePath}`);
    }

    const isDir = await this.isDirectory(notePath);
    if (isDir) {
      throw new Error(`Cannot read directory as file: ${notePath}`);
    }

    try {
      const content = await readFile(fullPath, 'utf-8');
      const parsed = this.frontmatterHandler.parse(content);

      // Process Dataview syntax if requested
      if (processDataview) {
        parsed.content = await this.dataviewProcessor.processContent(parsed.content, notePath);
        parsed.originalContent = content;
      }

      return parsed;
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        throw new Error(`File not found: ${notePath}`);
      }
      throw new Error(`Failed to read file: ${notePath} - ${error.message}`);
    }
  }

  async writeNote(params: NoteWriteParams): Promise<void> {
    const { path, content, frontmatter, mode = 'overwrite' } = params;
    const fullPath = this.resolvePath(path);

    if (!this.pathFilter.isAllowed(path)) {
      throw new Error(`Access denied: ${path}`);
    }

    if (content === undefined || content === null) {
      throw new Error(`Content is required for writing a note: ${path}`);
    }

    if (frontmatter) {
      const validation = this.frontmatterHandler.validate(frontmatter);
      if (!validation.isValid) {
        throw new Error(`Invalid frontmatter: ${validation.errors.join(', ')}`);
      }
    }

    try {
      let finalContent: string;

      if (mode === 'overwrite') {
        finalContent = frontmatter
          ? this.frontmatterHandler.stringify(frontmatter, content)
          : content;
      } else {
        let existingNote: ParsedNote;
        try {
          existingNote = await this.readNote(path);
        } catch (error) {
          finalContent = frontmatter
            ? this.frontmatterHandler.stringify(frontmatter, content)
            : content;
        }

        if (existingNote!) {
          const mergedFrontmatter = frontmatter
            ? { ...existingNote.frontmatter, ...frontmatter }
            : existingNote.frontmatter;

          if (mode === 'append') {
            finalContent = this.frontmatterHandler.stringify(
              mergedFrontmatter,
              existingNote.content + content
            );
          } else {
            finalContent = this.frontmatterHandler.stringify(
              mergedFrontmatter,
              content + existingNote.content
            );
          }
        }
      }

      await mkdir(dirname(fullPath), { recursive: true });
      await writeFile(fullPath, finalContent!, 'utf-8');
    } catch (error: any) {
      throw new Error(`Failed to write file: ${path} - ${error.message}`);
    }
  }

  async patchNote(params: PatchNoteParams): Promise<PatchNoteResult> {
    const { path, oldString, newString, replaceAll = false } = params;

    if (!this.pathFilter.isAllowed(path)) {
      return { success: false, path, message: `Access denied: ${path}` };
    }

    if (!oldString || oldString.trim() === '') {
      return { success: false, path, message: 'oldString cannot be empty' };
    }

    if (newString === undefined || newString === null) {
      return { success: false, path, message: 'newString cannot be null or undefined' };
    }

    if (oldString === newString) {
      return { success: false, path, message: 'oldString and newString must be different' };
    }

    try {
      const note = await this.readNote(path);
      const fullContent = note.originalContent;
      const occurrences = fullContent.split(oldString).length - 1;

      if (occurrences === 0) {
        return {
          success: false,
          path,
          message: `String not found: "${oldString.substring(0, 50)}${oldString.length > 50 ? '...' : ''}"`,
          matchCount: 0
        };
      }

      if (!replaceAll && occurrences > 1) {
        return {
          success: false,
          path,
          message: `Found ${occurrences} occurrences. Use replaceAll=true to replace all.`,
          matchCount: occurrences
        };
      }

      const updatedContent = replaceAll
        ? fullContent.split(oldString).join(newString)
        : fullContent.replace(oldString, newString);

      const fullPath = this.resolvePath(path);
      await writeFile(fullPath, updatedContent, 'utf-8');

      return {
        success: true,
        path,
        message: `Replaced ${replaceAll ? occurrences : 1} occurrence(s)`,
        matchCount: occurrences
      };
    } catch (error: any) {
      return { success: false, path, message: `Failed: ${error.message}` };
    }
  }

  async listDirectory(path: string = ''): Promise<DirectoryListing> {
    const normalizedPath = path === '.' ? '' : path;
    const fullPath = this.resolvePath(normalizedPath);

    try {
      const entries = await readdir(fullPath, { withFileTypes: true });
      const files: string[] = [];
      const directories: string[] = [];

      for (const entry of entries) {
        const entryPath = normalizedPath ? `${normalizedPath}/${entry.name}` : entry.name;
        if (!this.pathFilter.isAllowedForListing(entryPath)) {
          continue;
        }
        if (entry.isDirectory()) {
          directories.push(entry.name);
        } else if (entry.isFile()) {
          files.push(entry.name);
        }
      }

      return { files: files.sort(), directories: directories.sort() };
    } catch (error: any) {
      throw new Error(`Failed to list directory: ${path} - ${error.message}`);
    }
  }

  async exists(path: string): Promise<boolean> {
    const fullPath = this.resolvePath(path);
    if (!this.pathFilter.isAllowed(path)) return false;
    try {
      await access(fullPath, constants.F_OK);
      return true;
    } catch {
      return false;
    }
  }

  async isDirectory(path: string): Promise<boolean> {
    const fullPath = this.resolvePath(path);
    if (!this.pathFilter.isAllowed(path)) return false;
    try {
      const stats = await stat(fullPath);
      return stats.isDirectory();
    } catch {
      return false;
    }
  }

  async deleteNote(params: DeleteNoteParams): Promise<DeleteResult> {
    const { path, confirmPath } = params;

    if (path !== confirmPath) {
      return { success: false, path, message: "Deletion cancelled: paths don't match" };
    }

    const fullPath = this.resolvePath(path);
    if (!this.pathFilter.isAllowed(path)) {
      return { success: false, path, message: `Access denied: ${path}` };
    }

    try {
      const isDir = await this.isDirectory(path);
      if (isDir) {
        return { success: false, path, message: `Cannot delete directory: ${path}` };
      }
      await unlink(fullPath);
      return { success: true, path, message: `Deleted: ${path}` };
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        return { success: false, path, message: `File not found: ${path}` };
      }
      return { success: false, path, message: `Failed: ${error.message}` };
    }
  }

  async moveNote(params: MoveNoteParams): Promise<MoveResult> {
    const { oldPath, newPath, overwrite = false } = params;

    if (!this.pathFilter.isAllowed(oldPath) || !this.pathFilter.isAllowed(newPath)) {
      return { success: false, oldPath, newPath, message: `Access denied` };
    }

    const oldFullPath = this.resolvePath(oldPath);
    const newFullPath = this.resolvePath(newPath);

    try {
      let content: string;
      try {
        content = await readFile(oldFullPath, 'utf-8');
      } catch (error: any) {
        if (error.code === 'ENOENT') {
          return { success: false, oldPath, newPath, message: `Source not found: ${oldPath}` };
        }
        throw error;
      }

      await mkdir(dirname(newFullPath), { recursive: true });

      try {
        if (overwrite) {
          await writeFile(newFullPath, content, 'utf-8');
        } else {
          await writeFile(newFullPath, content, { encoding: 'utf-8', flag: 'wx' });
        }
      } catch (error: any) {
        if (error.code === 'EEXIST') {
          return { success: false, oldPath, newPath, message: `Target exists: ${newPath}` };
        }
        throw error;
      }

      await unlink(oldFullPath);
      return { success: true, oldPath, newPath, message: `Moved to ${newPath}` };
    } catch (error: any) {
      return { success: false, oldPath, newPath, message: `Failed: ${error.message}` };
    }
  }

  async moveFile(params: MoveFileParams): Promise<MoveResult> {
    const { oldPath, newPath, confirmOldPath, confirmNewPath, overwrite = false } = params;

    if (oldPath !== confirmOldPath || newPath !== confirmNewPath) {
      return { success: false, oldPath, newPath, message: "Move cancelled: confirmation failed" };
    }

    if (!this.pathFilter.isAllowedForListing(oldPath) || !this.pathFilter.isAllowedForListing(newPath)) {
      return { success: false, oldPath, newPath, message: `Access denied` };
    }

    const oldFullPath = this.resolvePath(oldPath);
    const newFullPath = this.resolvePath(newPath);

    try {
      const sourceStat = await stat(oldFullPath);
      if (sourceStat.isDirectory()) {
        return { success: false, oldPath, newPath, message: `Source is directory: ${oldPath}` };
      }
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        return { success: false, oldPath, newPath, message: `Source not found: ${oldPath}` };
      }
      throw error;
    }

    try {
      if (!overwrite) {
        try {
          await access(newFullPath, constants.F_OK);
          return { success: false, oldPath, newPath, message: `Target exists: ${newPath}` };
        } catch (error: any) {
          if (error.code !== 'ENOENT') throw error;
        }
      }

      await mkdir(dirname(newFullPath), { recursive: true });

      if (overwrite) {
        try {
          const targetStat = await stat(newFullPath);
          if (targetStat.isDirectory()) {
            return { success: false, oldPath, newPath, message: `Target is directory: ${newPath}` };
          }
          await unlink(newFullPath);
        } catch (error: any) {
          if (error.code !== 'ENOENT') throw error;
        }
      }

      try {
        await rename(oldFullPath, newFullPath);
      } catch (error: any) {
        if (error.code === 'EXDEV') {
          await copyFile(oldFullPath, newFullPath);
          await unlink(oldFullPath);
        } else {
          throw error;
        }
      }

      return { success: true, oldPath, newPath, message: `Moved to ${newPath}` };
    } catch (error: any) {
      return { success: false, oldPath, newPath, message: `Failed: ${error.message}` };
    }
  }

  async readMultipleNotes(params: BatchReadParams): Promise<BatchReadResult> {
    const { paths, includeContent = true, includeFrontmatter = true } = params;

    if (paths.length > 10) {
      throw new Error('Maximum 10 files per batch');
    }

    const results = await Promise.allSettled(
      paths.map(async (path) => {
        if (!this.pathFilter.isAllowed(path)) {
          throw new Error(`Access denied: ${path}`);
        }
        const note = await this.readNote(path);
        const result: any = { path, obsidianUri: generateObsidianUri(this.vaultPath, path) };
        if (includeFrontmatter) result.frontmatter = note.frontmatter;
        if (includeContent) result.content = note.content;
        return result;
      })
    );

    const successful: any[] = [];
    const failed: any[] = [];

    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        successful.push(result.value);
      } else {
        failed.push({ path: paths[index] || '', error: result.reason instanceof Error ? result.reason.message : 'Unknown' });
      }
    });

    return { successful, failed };
  }

  async manageTags(params: TagManagementParams): Promise<TagManagementResult> {
    const { path, operation, tags = [] } = params;

    if (!this.pathFilter.isAllowed(path)) {
      return { path, operation, tags: [], success: false, message: `Access denied: ${path}` };
    }

    try {
      const note = await this.readNote(path);
      let currentTags: string[] = [];

      if (note.frontmatter.tags) {
        if (Array.isArray(note.frontmatter.tags)) {
          currentTags = note.frontmatter.tags;
        } else if (typeof note.frontmatter.tags === 'string') {
          currentTags = [note.frontmatter.tags];
        }
      }

      const inlineTagMatches = note.content.match(/#[a-zA-Z0-9_-]+/g) || [];
      const inlineTags = inlineTagMatches.map(tag => tag.slice(1));
      currentTags = [...new Set([...currentTags, ...inlineTags])];

      if (operation === 'list') {
        return { path, operation, tags: currentTags, success: true };
      }

      let newTags = [...currentTags];
      if (operation === 'add') {
        for (const tag of tags) {
          if (!newTags.includes(tag)) newTags.push(tag);
        }
      } else if (operation === 'remove') {
        newTags = newTags.filter(tag => !tags.includes(tag));
      }

      const updatedFrontmatter = { ...note.frontmatter };
      if (newTags.length > 0) {
        updatedFrontmatter.tags = newTags;
      } else {
        delete updatedFrontmatter.tags;
      }

      await this.writeNote({ path, content: note.content, frontmatter: updatedFrontmatter, mode: 'overwrite' });

      return { path, operation, tags: newTags, success: true, message: `Successfully ${operation}ed tags` };
    } catch (error: any) {
      return { path, operation, tags: [], success: false, message: error.message };
    }
  }

  getVaultPath(): string {
    return this.vaultPath;
  }

  async getVaultStats(recentCount: number = 5): Promise<VaultStats> {
    let totalNotes = 0;
    let totalFolders = 0;
    let totalSize = 0;
    const recentFiles: Array<{ path: string; modified: number }> = [];

    const scanDirectory = async (dirPath: string, relativePath: string = '') => {
      const entries = await readdir(dirPath, { withFileTypes: true });
      for (const entry of entries) {
        const entryRelativePath = relativePath ? `${relativePath}/${entry.name}` : entry.name;
        const fullEntryPath = join(dirPath, entry.name);

        if (entry.isDirectory()) {
          if (!this.pathFilter.isAllowedForListing(entryRelativePath)) continue;
          totalFolders++;
          await scanDirectory(fullEntryPath, entryRelativePath);
        } else if (entry.isFile()) {
          if (!this.pathFilter.isAllowed(entryRelativePath)) continue;
          totalNotes++;
          const stats = await stat(fullEntryPath);
          totalSize += stats.size;

          const fileInfo = { path: entryRelativePath, modified: stats.mtime.getTime() };
          const insertIndex = recentFiles.findIndex(f => f.modified < fileInfo.modified);
          if (insertIndex === -1) {
            if (recentFiles.length < recentCount) recentFiles.push(fileInfo);
          } else {
            recentFiles.splice(insertIndex, 0, fileInfo);
            if (recentFiles.length > recentCount) recentFiles.pop();
          }
        }
      }
    };

    await scanDirectory(this.vaultPath);
    return { totalNotes, totalFolders, totalSize, recentlyModified: recentFiles };
  }

  async listVaultFiles(folder?: string): Promise<string[]> {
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
          } else if (entry.isFile() && (entry.name.endsWith('.md') || entry.name.endsWith('.base'))) {
            files.push(entryRelativePath);
          }
        }
      } catch (error) {
        // Skip
      }
    };

    await scanDirectory(basePath);
    return files.sort();
  }

  getTemplatesPath(): string {
    return join(this.vaultPath, '.templates');
  }

  /**
   * 执行 .base 文件并返回渲染后的 Markdown
   */
  async executeBaseFile(basePath: string, embeddingFilePath?: string): Promise<string> {
    const fullPath = this.resolvePath(basePath);

    if (!this.pathFilter.isAllowed(basePath)) {
      throw new Error(`Access denied: ${basePath}`);
    }

    if (!basePath.endsWith('.base')) {
      throw new Error(`Not a base file: ${basePath}`);
    }

    try {
      const content = await readFile(fullPath, 'utf-8');
      const baseProcessor = new BaseProcessor(this.vaultPath, this.pathFilter);
      return await baseProcessor.executeBase(content, basePath, embeddingFilePath);
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        throw new Error(`File not found: ${basePath}`);
      }
      throw new Error(`Failed to execute base file: ${basePath} - ${error.message}`);
    }
  }

  /**
   * 读取 .base 文件原始内容
   */
  async readBaseFile(basePath: string): Promise<BaseFile> {
    const fullPath = this.resolvePath(basePath);

    if (!this.pathFilter.isAllowed(basePath)) {
      throw new Error(`Access denied: ${basePath}`);
    }

    if (!basePath.endsWith('.base')) {
      throw new Error(`Not a base file: ${basePath}`);
    }

    try {
      const content = await readFile(fullPath, 'utf-8');
      const baseProcessor = new BaseProcessor(this.vaultPath, this.pathFilter);
      return baseProcessor.parseBaseFile(content);
    } catch (error: any) {
      if (error.code === 'ENOENT') {
        throw new Error(`File not found: ${basePath}`);
      }
      throw new Error(`Failed to read base file: ${basePath} - ${error.message}`);
    }
  }

  /**
   * 列出所有 base 文件
   */
  async listBaseFiles(folder?: string): Promise<string[]> {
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
          } else if (entry.isFile() && entry.name.endsWith('.base')) {
            files.push(entryRelativePath);
          }
        }
      } catch (error) {
        // Skip
      }
    };

    await scanDirectory(basePath);
    return files.sort();
  }
}
