// analytics.ts - 智能内容分析模块
// 提供TF-IDF、文本相似度、知识图谱等高级分析功能

import { join, resolve, dirname, basename, extname } from 'path';
import { readdir, readFile } from 'node:fs/promises';
import matter from 'gray-matter';
import type { PathFilter } from './pathfilter.js';

// 分析结果类型
export interface KeywordResult {
  word: string;
  score: number;
}

export interface SimilarNoteResult {
  path: string;
  similarity: number;
}

export interface ConnectionSuggestion {
  note1: string;
  note2: string;
  similarity: number;
  reason: string;
}

export interface NoteRelationship {
  totalNotes: number;
  linkedNotes: number;
  orphanNotes: number;
  totalLinks: number;
  linkTypes: {
    wikilinks: number;
    markdownLinks: number;
    tagRelations: number;
  };
  topConnectedNotes: Array<{ path: string; connections: number }>;
  clusters: Array<{ tag: string; notes: string[] }>;
}

export interface KnowledgeGraph {
  nodes: Array<{
    id: string | number;
    name: string;
    path: string;
    type?: string;
  }>;
  edges: Array<{
    id: string;
    source: string | number;
    target: string | number;
    type: string;
  }>;
}

export class AnalyticsEngine {
  private vaultPath: string;
  private pathFilter: PathFilter;
  private stopWords: Set<string>;

  constructor(vaultPath: string, pathFilter: PathFilter) {
    this.vaultPath = resolve(vaultPath);
    this.pathFilter = pathFilter;
    this.stopWords = new Set([
      // 英文停用词
      'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
      'by', 'from', 'up', 'about', 'into', 'over', 'after', 'is', 'are', 'was', 'were',
      'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will', 'would',
      'should', 'could', 'can', 'may', 'might', 'must', 'shall', 'this', 'that', 'these',
      'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her', 'us',
      'them', 'my', 'your', 'his', 'her', 'its', 'our', 'their',
      // 中文停用词
      '的', '了', '在', '是', '我', '有', '和', '就', '不', '人', '都', '一',
      '一个', '上', '也', '很', '到', '说', '要', '去', '你', '会', '着',
      '没有', '看', '好', '自己', '这', '那', '他', '她', '们', '来',
      '出', '还', '可以', '都', '什么', '怎么', '为什么'
    ]);
  }

  // ============ 文本预处理 ============

  /**
   * 预处理文本：清理Markdown、分词、过滤停用词
   */
  preprocessText(text: string): string[] {
    const cleanText = text
      .replace(/#{1,6}\s/g, '') // 移除标题标记
      .replace(/\*\*|__|\*|_/g, '') // 移除加粗和斜体
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // 移除链接，保留文本
      .replace(/\[\[([^\]]+)\]\]/g, '$1') // 移除 wikilinks
      .replace(/```[\s\S]*?```/g, '') // 移除代码块
      .replace(/`[^`]+`/g, '') // 移除内联代码
      .replace(/[0-9]+/g, '') // 移除数字
      .replace(/[^\u4e00-\u9fa5a-zA-Z\s]/g, ' ') // 只保留中文、英文和空格
      .toLowerCase();

    return cleanText
      .split(/\s+/)
      .filter(word => word.length > 1 && !this.stopWords.has(word));
  }

  /**
   * 检查是否为停用词
   */
  isStopWord(word: string): boolean {
    return this.stopWords.has(word);
  }

  // ============ TF-IDF 算法 ============

  /**
   * 计算TF-IDF向量
   */
  calculateTfIdf(documents: string[][]): Map<string, number>[] {
    const documentCount = documents.length;
    const wordDocumentCount = new Map<string, number>();

    // 计算每个词在多少文档中出现（DF）
    documents.forEach(doc => {
      const uniqueWords = new Set(doc);
      uniqueWords.forEach(word => {
        wordDocumentCount.set(word, (wordDocumentCount.get(word) || 0) + 1);
      });
    });

    // 为每个文档计算 TF-IDF
    return documents.map(doc => {
      const wordCount = new Map<string, number>();
      doc.forEach(word => {
        wordCount.set(word, (wordCount.get(word) || 0) + 1);
      });

      const tfIdf = new Map<string, number>();
      wordCount.forEach((count, word) => {
        const tf = count / doc.length;
        const idf = Math.log(documentCount / (wordDocumentCount.get(word) || 1));
        tfIdf.set(word, tf * idf);
      });

      return tfIdf;
    });
  }

  /**
   * 计算余弦相似度
   */
  calculateCosineSimilarity(
    vec1: Map<string, number>,
    vec2: Map<string, number>
  ): number {
    const words1 = new Set(vec1.keys());
    const words2 = new Set(vec2.keys());
    const allWords = new Set([...words1, ...words2]);

    let dotProduct = 0;
    let norm1 = 0;
    let norm2 = 0;

    allWords.forEach(word => {
      const val1 = vec1.get(word) || 0;
      const val2 = vec2.get(word) || 0;
      dotProduct += val1 * val2;
      norm1 += val1 * val1;
      norm2 += val2 * val2;
    });

    if (norm1 === 0 || norm2 === 0) return 0;
    return dotProduct / (Math.sqrt(norm1) * Math.sqrt(norm2));
  }

  // ============ 关键词提取 ============

  /**
   * 提取关键词
   */
  async extractKeywords(
    notePath: string,
    maxKeywords: number = 10
  ): Promise<KeywordResult[]> {
    const content = await this.readNoteContent(notePath);
    if (!content) {
      throw new Error(`Note not found: ${notePath}`);
    }

    const words = this.preprocessText(content);
    if (words.length === 0) {
      return [];
    }

    // 获取所有笔记作为文档集合
    const allFiles = await this.listVaultFiles();
    const documents: string[][] = [];

    for (const file of allFiles) {
      try {
        const fileContent = await this.readNoteContent(file);
        if (fileContent) {
          documents.push(this.preprocessText(fileContent));
        }
      } catch {
        continue;
      }
    }

    // 计算 TF-IDF
    const tfIdfScores = this.calculateTfIdf(documents);
    const currentDocIndex = allFiles.indexOf(notePath);

    let scores: Map<string, number>;
    if (currentDocIndex === -1) {
      // 如果当前文档不在列表中，单独计算
      const singleDocTfIdf = this.calculateTfIdf([words]);
      scores = singleDocTfIdf[0];
    } else {
      scores = tfIdfScores[currentDocIndex];
    }

    return Array.from(scores.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, maxKeywords)
      .map(([word, score]) => ({ word, score }));
  }

  // ============ 摘要生成 ============

  /**
   * 生成文本摘要
   */
  async generateSummary(
    notePath: string,
    maxSentences: number = 3
  ): Promise<string> {
    const content = await this.readNoteContent(notePath);
    if (!content) {
      throw new Error(`Note not found: ${notePath}`);
    }

    // 清理内容
    const cleanContent = content
      .replace(/#{1,6}\s/g, '')
      .replace(/\*\*|__|\*|_/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .replace(/\[\[([^\]]+)\]\]/g, '$1')
      .replace(/```[\s\S]*?```/g, '')
      .replace(/`[^`]+`/g, '');

    // 分句
    const sentences = cleanContent
      .split(/[。！？.!?]\s*/)
      .filter(s => s.trim().length > 10)
      .map(s => s.trim());

    if (sentences.length === 0) {
      return '无法生成摘要：内容太少或格式不支持';
    }

    if (sentences.length <= maxSentences) {
      return sentences.join('。') + '。';
    }

    // 提取关键词用于评分
    const keywords = await this.extractKeywords(notePath, 20);
    const keywordSet = new Set(keywords.map(k => k.word));

    // 句子评分
    const sentenceScores = sentences.map((sentence, index) => {
      let score = sentence.length;
      const words = this.preprocessText(sentence);
      const keywordCount = words.filter(w => keywordSet.has(w)).length;
      score += keywordCount * 10;

      // 位置加权
      if (index === 0) score += 5;
      if (index === sentences.length - 1) score += 3;

      return { sentence, score, index };
    });

    // 选择得分最高的句子，保持原始顺序
    const selectedSentences = sentenceScores
      .sort((a, b) => b.score - a.score)
      .slice(0, maxSentences)
      .sort((a, b) => a.index - b.index)
      .map(item => item.sentence);

    return selectedSentences.join('。') + '。';
  }

  // ============ 标签建议 ============

  /**
   * 基于内容分析建议标签
   */
  async suggestTags(
    notePath: string,
    maxTags: number = 5
  ): Promise<Array<{ tag: string; relevance: number }>> {
    const content = await this.readNoteContent(notePath);
    if (!content) {
      throw new Error(`Note not found: ${notePath}`);
    }

    // 提取当前笔记的关键词
    const keywords = await this.extractKeywords(notePath, 20);
    const keywordSet = new Set(keywords.map(k => k.word));

    // 获取所有现有标签
    const allFiles = await this.listVaultFiles();
    const existingTags = new Map<string, number>();

    for (const file of allFiles) {
      try {
        const fileContent = await this.readNoteContent(file);
        if (fileContent) {
          const tags = this.extractTagsFromContent(fileContent);
          tags.forEach(tag => {
            const cleanTag = tag.startsWith('#') ? tag.slice(1) : tag;
            existingTags.set(cleanTag, (existingTags.get(cleanTag) || 0) + 1);
          });
        }
      } catch {
        continue;
      }
    }

    const suggestions: Array<{ tag: string; relevance: number }> = [];

    // 1. 直接使用关键词作为标签建议
    keywords.slice(0, maxTags).forEach(keyword => {
      if (keyword.word.length >= 2 && !this.isStopWord(keyword.word)) {
        suggestions.push({
          tag: keyword.word,
          relevance: keyword.score
        });
      }
    });

    // 2. 基于现有标签的相似性
    existingTags.forEach((count, tag) => {
      if (count >= 2) {
        const tagWords = this.preprocessText(tag);
        const similarity =
          tagWords.filter(w => keywordSet.has(w)).length /
          Math.max(tagWords.length, 1);

        if (similarity > 0.3) {
          suggestions.push({
            tag: tag,
            relevance: similarity * Math.log(count + 1)
          });
        }
      }
    });

    // 去重并排序
    const uniqueSuggestions = new Map<string, number>();
    suggestions.forEach(s => {
      const existing = uniqueSuggestions.get(s.tag) || 0;
      uniqueSuggestions.set(s.tag, Math.max(existing, s.relevance));
    });

    return Array.from(uniqueSuggestions.entries())
      .map(([tag, relevance]) => ({ tag, relevance }))
      .sort((a, b) => b.relevance - a.relevance)
      .slice(0, maxTags);
  }

  // ============ 相似笔记查找 ============

  /**
   * 查找相似笔记
   */
  async findSimilarNotes(
    refNotePath: string,
    threshold: number = 0.3,
    maxResults: number = 5
  ): Promise<SimilarNoteResult[]> {
    const refContent = await this.readNoteContent(refNotePath);
    if (!refContent) {
      throw new Error(`Reference note not found: ${refNotePath}`);
    }

    // 获取所有笔记
    const allFiles = await this.listVaultFiles();
    const documents: string[][] = [];
    const filePaths: string[] = [];

    for (const file of allFiles) {
      try {
        const content = await this.readNoteContent(file);
        if (content) {
          documents.push(this.preprocessText(content));
          filePaths.push(file);
        }
      } catch {
        continue;
      }
    }

    // 计算 TF-IDF 向量
    const tfIdfVectors = this.calculateTfIdf(documents);
    const refIndex = filePaths.indexOf(refNotePath);

    if (refIndex === -1) {
      throw new Error('Reference note not found in processed documents');
    }

    const refVector = tfIdfVectors[refIndex];
    const similarities: SimilarNoteResult[] = [];

    // 计算与其他笔记的相似度
    tfIdfVectors.forEach((vector, index) => {
      if (index !== refIndex) {
        const similarity = this.calculateCosineSimilarity(refVector, vector);
        if (similarity >= threshold) {
          similarities.push({
            path: filePaths[index],
            similarity
          });
        }
      }
    });

    return similarities
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, maxResults);
  }

  // ============ 笔记关系分析 ============

  /**
   * 分析笔记之间的关系
   */
  async analyzeNoteRelationships(
    includeBacklinks: boolean = true,
    includeTagRelations: boolean = true
  ): Promise<NoteRelationship> {
    const allFiles = await this.listVaultFiles();
    const relationships: NoteRelationship = {
      totalNotes: allFiles.length,
      linkedNotes: 0,
      orphanNotes: 0,
      totalLinks: 0,
      linkTypes: {
        wikilinks: 0,
        markdownLinks: 0,
        tagRelations: 0
      },
      topConnectedNotes: [],
      clusters: []
    };

    const noteConnections = new Map<string, Set<string>>();
    const tagGroups = new Map<string, string[]>();

    for (const file of allFiles) {
      try {
        const content = await this.readNoteContent(file);
        if (!content) continue;

        const connections = new Set<string>();

        if (includeBacklinks) {
          // 提取 wikilinks
          const wikilinkMatches = content.match(/\[\[([^\]]+)\]\]/g);
          if (wikilinkMatches) {
            wikilinkMatches.forEach(match => {
              const linkedNote = match.slice(2, -2).split('|')[0] + '.md';
              connections.add(linkedNote);
              relationships.linkTypes.wikilinks++;
            });
          }

          // 提取 markdown 链接
          const markdownLinkMatches = content.match(/\[([^\]]+)\]\(([^)]+\.md)\)/g);
          if (markdownLinkMatches) {
            markdownLinkMatches.forEach(match => {
              const linkMatch = match.match(/\[([^\]]+)\]\(([^)]+\.md)\)/);
              if (linkMatch) {
                connections.add(linkMatch[2]);
                relationships.linkTypes.markdownLinks++;
              }
            });
          }
        }

        if (includeTagRelations) {
          // 提取标签关系
          const tags = this.extractTagsFromContent(content);
          tags.forEach(tag => {
            if (!tagGroups.has(tag)) {
              tagGroups.set(tag, []);
            }
            tagGroups.get(tag)!.push(file);
          });
        }

        if (connections.size > 0) {
          relationships.linkedNotes++;
          noteConnections.set(file, connections);
          relationships.totalLinks += connections.size;
        } else {
          relationships.orphanNotes++;
        }
      } catch {
        continue;
      }
    }

    // 计算标签关系
    if (includeTagRelations) {
      tagGroups.forEach((notes, tag) => {
        if (notes.length > 1) {
          relationships.clusters.push({ tag, notes });
          for (let i = 0; i < notes.length; i++) {
            for (let j = i + 1; j < notes.length; j++) {
              relationships.linkTypes.tagRelations++;
            }
          }
        }
      });
    }

    // 计算最具连接性的笔记
    const connectionCounts = new Map<string, number>();
    noteConnections.forEach((connections, note) => {
      connectionCounts.set(note, connections.size);
    });

    relationships.topConnectedNotes = Array.from(connectionCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([path, connections]) => ({ path, connections }));

    return relationships;
  }

  // ============ 知识图谱生成 ============

  /**
   * 生成知识图谱数据
   */
  async generateKnowledgeGraph(
    format: 'json' | 'cytoscape' = 'json',
    includeOrphans: boolean = true
  ): Promise<KnowledgeGraph> {
    const allFiles = await this.listVaultFiles();
    const nodes: KnowledgeGraph['nodes'] = [];
    const edges: KnowledgeGraph['edges'] = [];
    const nodeMap = new Map<string, string | number>();

    // 创建节点
    allFiles.forEach((file, index) => {
      const nodeId = format === 'cytoscape' ? `n${index}` : index;
      nodeMap.set(file, nodeId);

      nodes.push({
        id: nodeId,
        name: basename(file, '.md'),
        path: file,
        type: 'note'
      });
    });

    // 分析连接关系
    for (const file of allFiles) {
      try {
        const content = await this.readNoteContent(file);
        if (!content) continue;

        const sourceId = nodeMap.get(file);

        // 提取 wikilinks
        const wikilinkMatches = content.match(/\[\[([^\]]+)\]\]/g);
        if (wikilinkMatches) {
          wikilinkMatches.forEach(match => {
            const linkedNote = match.slice(2, -2).split('|')[0] + '.md';
            const targetId = nodeMap.get(linkedNote);

            if (targetId !== undefined) {
              edges.push({
                id: `e${edges.length}`,
                source: sourceId!,
                target: targetId,
                type: 'wikilink'
              });
            }
          });
        }

        // 提取 markdown 链接
        const markdownLinkMatches = content.match(/\[([^\]]+)\]\(([^)]+\.md)\)/g);
        if (markdownLinkMatches) {
          markdownLinkMatches.forEach(match => {
            const linkMatch = match.match(/\[([^\]]+)\]\(([^)]+\.md)\)/);
            if (linkMatch) {
              const targetId = nodeMap.get(linkMatch[2]);
              if (targetId !== undefined) {
                edges.push({
                  id: `e${edges.length}`,
                  source: sourceId!,
                  target: targetId,
                  type: 'markdown'
                });
              }
            }
          });
        }
      } catch {
        continue;
      }
    }

    // 过滤孤立节点
    if (!includeOrphans) {
      const connectedNodeIds = new Set<string | number>();
      edges.forEach(edge => {
        connectedNodeIds.add(edge.source);
        connectedNodeIds.add(edge.target);
      });

      const filteredNodes = nodes.filter(node => {
        return connectedNodeIds.has(node.id);
      });

      return { nodes: filteredNodes, edges };
    }

    return { nodes, edges };
  }

  // ============ 孤立笔记查找 ============

  /**
   * 查找孤立笔记（无入链和出链）
   */
  async findOrphanNotes(excludeTagged: boolean = false): Promise<string[]> {
    const allFiles = await this.listVaultFiles();
    const linkedNotes = new Set<string>();
    const orphanNotes: string[] = [];

    // 查找所有被引用的笔记
    for (const file of allFiles) {
      try {
        const content = await this.readNoteContent(file);
        if (!content) continue;

        // 提取 wikilinks
        const wikilinkMatches = content.match(/\[\[([^\]]+)\]\]/g);
        if (wikilinkMatches) {
          wikilinkMatches.forEach(match => {
            const linkedNote = match.slice(2, -2).split('|')[0] + '.md';
            linkedNotes.add(linkedNote);
          });
        }

        // 提取 markdown 链接
        const markdownLinkMatches = content.match(/\[([^\]]+)\]\(([^)]+\.md)\)/g);
        if (markdownLinkMatches) {
          markdownLinkMatches.forEach(match => {
            const linkMatch = match.match(/\[([^\]]+)\]\(([^)]+\.md)\)/);
            if (linkMatch) {
              linkedNotes.add(linkMatch[2]);
            }
          });
        }
      } catch {
        continue;
      }
    }

    // 查找没有入链和出链的笔记
    for (const file of allFiles) {
      try {
        const content = await this.readNoteContent(file);
        if (!content) continue;

        const hasOutgoingLinks =
          /\[\[([^\]]+)\]\]/.test(content) ||
          /\[([^\]]+)\]\(([^)]+\.md)\)/.test(content);

        const hasIncomingLinks = linkedNotes.has(file);

        let hasTags = false;
        if (excludeTagged) {
          const tags = this.extractTagsFromContent(content);
          hasTags = tags.length > 0;
        }

        if (!hasOutgoingLinks && !hasIncomingLinks && (!excludeTagged || !hasTags)) {
          orphanNotes.push(file);
        }
      } catch {
        continue;
      }
    }

    return orphanNotes.sort();
  }

  // ============ 连接建议 ============

  /**
   * 建议潜在连接
   */
  async suggestConnections(
    threshold: number = 0.4,
    maxSuggestions: number = 10
  ): Promise<ConnectionSuggestion[]> {
    const allFiles = await this.listVaultFiles();
    const suggestions: ConnectionSuggestion[] = [];

    // 获取现有连接
    const existingConnections = new Set<string>();
    for (const file of allFiles) {
      try {
        const content = await this.readNoteContent(file);
        if (!content) continue;

        // 记录 wikilinks
        const wikilinkMatches = content.match(/\[\[([^\]]+)\]\]/g);
        if (wikilinkMatches) {
          wikilinkMatches.forEach(match => {
            const linkedNote = match.slice(2, -2).split('|')[0] + '.md';
            existingConnections.add(`${file}|${linkedNote}`);
            existingConnections.add(`${linkedNote}|${file}`);
          });
        }

        // 记录 markdown 链接
        const markdownLinkMatches = content.match(/\[([^\]]+)\]\(([^)]+\.md)\)/g);
        if (markdownLinkMatches) {
          markdownLinkMatches.forEach(match => {
            const linkMatch = match.match(/\[([^\]]+)\]\(([^)]+\.md)\)/);
            if (linkMatch) {
              existingConnections.add(`${file}|${linkMatch[2]}`);
              existingConnections.add(`${linkMatch[2]}|${file}`);
            }
          });
        }
      } catch {
        continue;
      }
    }

    // 计算所有笔记的 TF-IDF 向量
    const documents: string[][] = [];
    const filePaths: string[] = [];

    for (const file of allFiles) {
      try {
        const content = await this.readNoteContent(file);
        if (content) {
          documents.push(this.preprocessText(content));
          filePaths.push(file);
        }
      } catch {
        continue;
      }
    }

    const tfIdfVectors = this.calculateTfIdf(documents);

    // 计算所有笔记对之间的相似度
    for (let i = 0; i < filePaths.length; i++) {
      for (let j = i + 1; j < filePaths.length; j++) {
        const file1 = filePaths[i];
        const file2 = filePaths[j];
        const connectionKey = `${file1}|${file2}`;

        if (existingConnections.has(connectionKey)) {
          continue;
        }

        const similarity = this.calculateCosineSimilarity(
          tfIdfVectors[i],
          tfIdfVectors[j]
        );

        if (similarity >= threshold) {
          const reason = await this.analyzeSimilarityReason(
            file1,
            file2,
            tfIdfVectors[i],
            tfIdfVectors[j]
          );

          suggestions.push({
            note1: file1,
            note2: file2,
            similarity,
            reason
          });
        }
      }
    }

    return suggestions
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, maxSuggestions);
  }

  /**
   * 分析相似性原因
   */
  private async analyzeSimilarityReason(
    file1: string,
    file2: string,
    vector1: Map<string, number>,
    vector2: Map<string, number>
  ): Promise<string> {
    const commonWords: Array<{ word: string; score: number }> = [];

    vector1.forEach((score1, word) => {
      const score2 = vector2.get(word);
      if (score2 && score2 > 0) {
        commonWords.push({
          word: word,
          score: (score1 + score2) / 2
        });
      }
    });

    const topCommonWords = commonWords
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map(item => item.word);

    if (topCommonWords.length === 0) {
      return '内容相似';
    }

    // 检查是否有共同标签
    try {
      const content1 = await this.readNoteContent(file1);
      const content2 = await this.readNoteContent(file2);

      if (content1 && content2) {
        const tags1 = new Set(this.extractTagsFromContent(content1));
        const tags2 = new Set(this.extractTagsFromContent(content2));
        const commonTags = Array.from(tags1).filter(tag => tags2.has(tag));

        if (commonTags.length > 0) {
          return `共同标签: ${commonTags.slice(0, 2).map(t => '#' + t).join(', ')}`;
        }
      }
    } catch {
      // 忽略错误
    }

    return `关键词相似: ${topCommonWords.join(', ')}`;
  }

  // ============ 辅助方法 ============

  private async readNoteContent(notePath: string): Promise<string | null> {
    const fullPath = resolve(join(this.vaultPath, notePath));
    try {
      const content = await readFile(fullPath, 'utf-8');
      const parsed = matter(content);
      return parsed.content;
    } catch {
      return null;
    }
  }

  private async listVaultFiles(): Promise<string[]> {
    const files: string[] = [];

    const scanDirectory = async (dir: string, relativePath: string = '') => {
      try {
        const entries = await readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          const entryRelativePath = relativePath
            ? `${relativePath}/${entry.name}`
            : entry.name;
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

    await scanDirectory(this.vaultPath);
    return files.sort();
  }

  private extractTagsFromContent(content: string): string[] {
    const tags: string[] = [];

    // Frontmatter tags
    const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---/);
    if (frontmatterMatch) {
      const tagsMatch = frontmatterMatch[1].match(/tags:\s*\[(.*?)\]/);
      if (tagsMatch) {
        const frontmatterTags = tagsMatch[1]
          .split(',')
          .map(t => t.trim().replace(/["'#]/g, ''))
          .filter(t => t.length > 0);
        tags.push(...frontmatterTags);
      }
    }

    // Inline tags
    const inlineTagMatches = content.match(/#[a-zA-Z0-9_\-\/]+/g);
    if (inlineTagMatches) {
      const inlineTags = inlineTagMatches.map(tag => tag.substring(1));
      tags.push(...inlineTags);
    }

    return [...new Set(tags)];
  }
}
