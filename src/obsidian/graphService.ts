// ─── 图谱索引与检索服务 ───────────────────────────────────────────────────────
// 基于 metadataCache 构建内存图，提供双链驱动的检索能力

import { App, TFile } from "obsidian";
import { LocalGraph, NoteEdge, NoteNode, RankedNote } from "../types/graph";

const BFS_MAX_TOTAL_NODES = 500;

export class GraphService {
  private app: App;
  private graph: LocalGraph = { nodes: {}, outEdges: {}, inEdges: {} };
  private buildPromise: Promise<void> | null = null;

  constructor(app: App) {
    this.app = app;
  }

  // ── 图构建 ────────────────────────────────────────────────────────────────

  /** 惰性构建图索引，多次调用只执行一次，并发调用共享同一 promise */
  async buildIndex(): Promise<void> {
    if (this.buildPromise) return this.buildPromise;

    this.buildPromise = (async () => {
      this.graph = { nodes: {}, outEdges: {}, inEdges: {} };
      const files = this.app.vault.getMarkdownFiles();
      const startMs = Date.now();
      const BATCH = 60;

      for (let i = 0; i < files.length; i += BATCH) {
        const batch = files.slice(i, i + BATCH);
        await Promise.all(batch.map((file) => this.indexFile(file)));
      }

      const elapsed = Date.now() - startMs;
      console.log(`[MCPBridge] Graph indexed: ${files.length} notes in ${elapsed}ms`);
    })();

    return this.buildPromise;
  }

  /** 增量更新单个文件 */
  async indexFile(file: TFile): Promise<void> {
    const cache = this.app.metadataCache.getFileCache(file);
    const path = file.path;
    const content = await this.readContent(file);

    // 更新节点
    const node: NoteNode = {
      path,
      basename: file.basename,
      tags: cache?.tags?.map((t) => t.tag) ?? [],
      aliases: (cache?.frontmatter?.["aliases"] as string[] | undefined) ?? [],
      mtime: file.stat.mtime,
      frontmatter: cache?.frontmatter
        ? { ...cache.frontmatter }
        : undefined,
    };
    this.graph.nodes[path] = node;

    // 清理旧出边
    if (this.graph.outEdges[path]) {
      for (const oldEdge of this.graph.outEdges[path]) {
        const inList = this.graph.inEdges[oldEdge.to];
        if (inList) {
          this.graph.inEdges[oldEdge.to] = inList.filter(
            (e) => e.from !== path
          );
        }
      }
    }
    this.graph.outEdges[path] = [];

    // 读取 resolvedLinks 建立出边
    const resolvedLinks =
      this.app.metadataCache.resolvedLinks[path] ?? {};

    for (const targetPath of Object.keys(resolvedLinks)) {
      const rawLinks = cache?.links ?? [];
      const matchingLinks = rawLinks.filter((l) => {
        const dest = this.app.metadataCache.getFirstLinkpathDest(
          l.link,
          path
        );
        return dest?.path === targetPath;
      });

      for (const link of matchingLinks) {
        const context = this.extractLinkContext(content, link.original ?? link.link);
        const edge: NoteEdge = {
          from: path,
          to: targetPath,
          type: "wikilink",
          context,
          heading: link.displayText,
        };
        this.graph.outEdges[path].push(edge);

        if (!this.graph.inEdges[targetPath]) {
          this.graph.inEdges[targetPath] = [];
        }
        this.graph.inEdges[targetPath].push(edge);
      }

      if (matchingLinks.length === 0) {
        const edge: NoteEdge = { from: path, to: targetPath, type: "markdown" };
        this.graph.outEdges[path].push(edge);
        if (!this.graph.inEdges[targetPath]) {
          this.graph.inEdges[targetPath] = [];
        }
        this.graph.inEdges[targetPath].push(edge);
      }
    }
  }

  private async readContent(file: TFile): Promise<string> {
    try {
      return await this.app.vault.cachedRead(file);
    } catch {
      return "";
    }
  }

  private extractLinkContext(content: string, linkText: string): string {
    const idx = content.indexOf(linkText);
    if (idx === -1) return "";
    const start = Math.max(0, idx - 80);
    const end = Math.min(content.length, idx + linkText.length + 80);
    return content.slice(start, end).replace(/\n/g, " ").trim();
  }

  removeFile(path: string): void {
    delete this.graph.nodes[path];
    const outEdges = this.graph.outEdges[path] ?? [];
    for (const edge of outEdges) {
      if (this.graph.inEdges[edge.to]) {
        this.graph.inEdges[edge.to] = this.graph.inEdges[edge.to].filter(
          (e) => e.from !== path
        );
      }
    }
    delete this.graph.outEdges[path];
    delete this.graph.inEdges[path];
  }

  // ── 查询接口 ──────────────────────────────────────────────────────────────

  isReady(): boolean {
    return this.buildPromise !== null;
  }

  getNode(path: string): NoteNode | undefined {
    return this.graph.nodes[path];
  }

  getOutEdges(path: string): NoteEdge[] {
    return this.graph.outEdges[path] ?? [];
  }

  getInEdges(path: string): NoteEdge[] {
    return this.graph.inEdges[path] ?? [];
  }

  /**
   * BFS 扩展，获取起始节点的邻居子图。
   * @param maxTotalNodes 总节点数上限（含起始节点），默认 500
   */
  expandNeighbors(
    startPath: string,
    depth = 2,
    limitPerHop = 20,
    maxTotalNodes = BFS_MAX_TOTAL_NODES
  ): { nodes: NoteNode[]; edges: NoteEdge[] } {
    const visitedNodes = new Set<string>([startPath]);
    const resultEdges: NoteEdge[] = [];
    let frontier = [startPath];

    for (let d = 0; d < depth; d++) {
      const nextFrontier: string[] = [];
      for (const current of frontier) {
        const neighbors = [
          ...this.getOutEdges(current),
          ...this.getInEdges(current),
        ];
        let count = 0;
        for (const edge of neighbors) {
          const neighbor = edge.from === current ? edge.to : edge.from;
          if (!visitedNodes.has(neighbor)) {
            visitedNodes.add(neighbor);
            resultEdges.push(edge);
            nextFrontier.push(neighbor);
            count++;
            if (count >= limitPerHop) break;
            if (visitedNodes.size >= maxTotalNodes) break;
          }
        }
        if (visitedNodes.size >= maxTotalNodes) break;
      }
      frontier = nextFrontier;
      if (frontier.length === 0 || visitedNodes.size >= maxTotalNodes) break;
    }

    const nodes = Array.from(visitedNodes)
      .map((p) => this.graph.nodes[p])
      .filter(Boolean) as NoteNode[];

    return { nodes, edges: resultEdges };
  }

  rankRelatedNotes(
    query: string,
    startPath: string | undefined,
    limit = 10,
    depth = 2
  ): RankedNote[] {
    const queryLower = query.toLowerCase();
    const queryTerms = queryLower.split(/\s+/).filter(Boolean);

    const candidates =
      startPath && this.graph.nodes[startPath]
        ? this.expandNeighbors(startPath, depth, BFS_MAX_TOTAL_NODES).nodes
        : Object.values(this.graph.nodes);

    const startOutPaths = new Set(
      startPath ? this.getOutEdges(startPath).map((e) => e.to) : []
    );
    const startInPaths = new Set(
      startPath ? this.getInEdges(startPath).map((e) => e.from) : []
    );

    const coCitationTargets = new Set(
      startPath ? this.getOutEdges(startPath).map((e) => e.to) : []
    );

    const now = Date.now();
    const ONE_MONTH = 30 * 24 * 60 * 60 * 1000;

    const ranked: RankedNote[] = candidates
      .filter((n) => n.path !== startPath)
      .map((node) => {
        const searchText = [
          node.basename,
          ...node.tags,
          ...node.aliases,
          node.frontmatter?.["title"] ?? "",
        ]
          .join(" ")
          .toLowerCase();

        const textScore =
          queryTerms.length > 0
            ? queryTerms.filter((t) => searchText.includes(t)).length /
              queryTerms.length
            : 0;

        const backlinkCount = this.getInEdges(node.path).length;
        const backlinkScore = Math.min(backlinkCount / 10, 1);

        const outlinkScore = startOutPaths.has(node.path)
          ? 1
          : startInPaths.has(node.path)
          ? 0.5
          : 0;

        const sharedTargets = this.getOutEdges(node.path).filter((e) =>
          coCitationTargets.has(e.to)
        ).length;
        const coCitationScore = Math.min(sharedTargets / 5, 1);

        const metadataScore =
          queryTerms.length > 0
            ? node.tags.some((tag) =>
                queryTerms.some((t) => tag.toLowerCase().includes(t))
              )
              ? 1
              : 0
            : 0;

        const recencyScore = Math.max(
          0,
          1 - (now - node.mtime) / ONE_MONTH
        );

        const mocBoost =
          /moc|index|map of content/i.test(node.path) ? 1 : 0;

        const score =
          0.35 * textScore +
          0.20 * backlinkScore +
          0.15 * outlinkScore +
          0.10 * coCitationScore +
          0.10 * metadataScore +
          0.05 * recencyScore +
          0.05 * mocBoost;

        const matchedContexts = this.getInEdges(node.path)
          .slice(0, 3)
          .map((edge) => ({
            source: edge.from,
            heading: edge.heading,
            excerpt: edge.context ?? "",
          }));

        return {
          path: node.path,
          score,
          reasons: {
            textScore,
            backlinkScore,
            outlinkScore,
            coCitationScore,
            metadataScore,
            recencyScore,
            mocBoost,
          },
          matchedContexts,
        } satisfies RankedNote;
      })
      .filter((r) => r.score > 0.01)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    return ranked;
  }

  findBridgeNotes(pathA: string, pathB: string, limit = 5): NoteNode[] {
    const neighborA = new Set([
      pathA,
      ...this.getOutEdges(pathA).map((e) => e.to),
      ...this.getInEdges(pathA).map((e) => e.from),
    ]);
    const neighborB = new Set([
      pathB,
      ...this.getOutEdges(pathB).map((e) => e.to),
      ...this.getInEdges(pathB).map((e) => e.from),
    ]);

    const bridges: NoteNode[] = [];
    for (const path of neighborA) {
      if (neighborB.has(path) && path !== pathA && path !== pathB) {
        const node = this.graph.nodes[path];
        if (node) bridges.push(node);
      }
    }

    return bridges.slice(0, limit);
  }
}
