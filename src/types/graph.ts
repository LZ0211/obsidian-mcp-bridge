// ─── 图谱数据类型定义 ─────────────────────────────────────────────────────────

export type LinkType = "wikilink" | "embed" | "markdown";

/** 图谱边 */
export interface NoteEdge {
  from: string;
  to: string;
  type: LinkType;
  /** 链接所在段落原文上下文（前后各 80 字符） */
  context?: string;
  /** 链接所在的标题 */
  heading?: string;
}

/** 图谱节点 */
export interface NoteNode {
  path: string;
  basename: string;
  tags: string[];
  aliases: string[];
  /** 最后修改时间戳（ms） */
  mtime: number;
  frontmatter?: Record<string, unknown>;
}

/** 内存图谱索引 */
export interface LocalGraph {
  nodes: Record<string, NoteNode>;
  /** path → 出边列表 */
  outEdges: Record<string, NoteEdge[]>;
  /** path → 入边列表 */
  inEdges: Record<string, NoteEdge[]>;
}

/** 相关笔记排序结果 */
export interface RankedNote {
  path: string;
  score: number;
  reasons: {
    textScore: number;
    backlinkScore: number;
    outlinkScore: number;
    coCitationScore: number;
    metadataScore: number;
    recencyScore: number;
    mocBoost: number;
  };
  matchedContexts: LinkContext[];
}

/** 链接上下文信息 */
export interface LinkContext {
  source: string;
  heading?: string;
  excerpt: string;
}