// frontmatter.ts - Frontmatter处理

import matter from 'gray-matter';
import type { ParsedNote, FrontmatterValidationResult } from './types.js';

export class FrontmatterHandler {
  parse(content: string): ParsedNote {
    try {
      const parsed = matter(content);
      return {
        frontmatter: parsed.data,
        content: parsed.content,
        originalContent: content
      };
    } catch (error) {
      return {
        frontmatter: {},
        content: content,
        originalContent: content
      };
    }
  }

  stringify(frontmatterData: Record<string, any>, content: string): string {
    if (!frontmatterData || Object.keys(frontmatterData).length === 0) {
      return content;
    }
    return matter.stringify(content, frontmatterData);
  }

  validate(frontmatterData: Record<string, any>): FrontmatterValidationResult {
    const result: FrontmatterValidationResult = {
      isValid: true,
      errors: [],
      warnings: []
    };

    try {
      matter.stringify('', frontmatterData);
    } catch (error) {
      result.isValid = false;
      result.errors.push(`Invalid YAML structure: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    return result;
  }

  extractFrontmatter(content: string): Record<string, any> {
    const parsed = this.parse(content);
    return parsed.frontmatter;
  }

  updateFrontmatter(content: string, updates: Record<string, any>): string {
    const parsed = this.parse(content);
    const updatedFrontmatter = { ...parsed.frontmatter, ...updates };
    return this.stringify(updatedFrontmatter, parsed.content);
  }
}
