// pathfilter.ts - 路径过滤

import type { PathFilterConfig } from './types.js';

export class PathFilter {
  private ignoredPatterns: string[];
  private allowedExtensions: string[];

  constructor(config?: PathFilterConfig) {
    this.ignoredPatterns = [
      '.obsidian',
      '.obsidian/**',
      '.git',
      '.git/**',
      'node_modules',
      'node_modules/**',
      '.DS_Store',
      'Thumbs.db',
      ...(config?.ignoredPatterns || [])
    ];

    this.allowedExtensions = [
      '.md',
      '.markdown',
      '.txt',
      '.base',
      '.canvas',
      ...(config?.allowedExtensions || [])
    ];
  }

  private simpleGlobMatch(pattern: string, path: string): boolean {
    const normalizedPattern = pattern.replace(/\\/g, '/');
    let regexPattern = normalizedPattern
      .replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')
      .replace(/\\*\\*/g, '.*')
      .replace(/\\*/g, '[^/]*')
      .replace(/\\?/g, '[^/]');
    regexPattern = '^' + regexPattern + '$';
    const regex = new RegExp(regexPattern);
    return regex.test(path);
  }

  isAllowed(path: string): boolean {
    const normalizedPath = path.replace(/\\/g, '/');
    if (this.isIgnoredPath(normalizedPath)) {
      return false;
    }
    if (this.allowedExtensions.length > 0 && this.isFile(normalizedPath)) {
      const hasAllowedExtension = this.allowedExtensions.some(ext =>
        normalizedPath.toLowerCase().endsWith(ext.toLowerCase())
      );
      if (!hasAllowedExtension) {
        return false;
      }
    }
    return true;
  }

  isAllowedForListing(path: string): boolean {
    const normalizedPath = path.replace(/\\/g, '/');
    return !this.isIgnoredPath(normalizedPath);
  }

  private isIgnoredPath(normalizedPath: string): boolean {
    for (const pattern of this.ignoredPatterns) {
      if (this.simpleGlobMatch(pattern, normalizedPath)) {
        return true;
      }
    }
    return false;
  }

  private isFile(path: string): boolean {
    if (path.endsWith('/')) {
      return false;
    }
    const lastSlashIndex = path.lastIndexOf('/');
    const lastComponent = lastSlashIndex === -1 ? path : path.substring(lastSlashIndex + 1);
    const lastDotIndex = lastComponent.lastIndexOf('.');
    if (lastDotIndex === -1 || lastDotIndex === 0) {
      return false;
    }
    const extension = lastComponent.substring(lastDotIndex + 1);
    return extension.length >= 1 && extension.length <= 10 && /^[a-zA-Z0-9]+$/.test(extension);
  }

  filterPaths(paths: string[]): string[] {
    return paths.filter(path => this.isAllowed(path));
  }
}
