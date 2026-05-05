// ─── 图谱 MCP 工具注册 ────────────────────────────────────────────────────────

import { App } from "obsidian";
import { McpToolDescriptor, McpToolHandler } from "../types/tool";
import { GraphService } from "./graphService";

type ToolEntry = { descriptor: McpToolDescriptor; handler: McpToolHandler };

export function createGraphTools(app: App, graph: GraphService): ToolEntry[] {
  function requireGraphNode(path: string): void {
    if (!graph.getNode(path)) {
      throw new Error(`Graph node not found: "${path}"`);
    }
  }

  const tools: ToolEntry[] = [
    // ── get_backlinks
    {
      descriptor: {
        name: "ob_get_backlinks",
        description: "Get all notes that link TO the specified note (incoming links / backlinks). Each backlink includes source path, link type, surrounding context, and optional heading. Returns { path, backlinkCount, backlinks:[{from, type, context, heading?}] }.",
        inputSchema: {
          type: "object",
          properties: {
            path: { type: "string", description: "笔记路径" },
          },
          required: ["path"],
        },
      },
      handler: async (args) => {
        const path = args["path"] as string;
        requireGraphNode(path);
        const edges = graph.getInEdges(path);
        return {
          path,
          backlinkCount: edges.length,
          backlinks: edges.map((e) => ({
            from: e.from,
            type: e.type,
            context: e.context,
            heading: e.heading,
          })),
        };
      },
    },

    // ── get_outlinks
    {
      descriptor: {
        name: "ob_get_outlinks",
        description: "Get all notes that the specified note links TO (outgoing links). Each outlink includes target path, link type, and surrounding context. Returns { path, outlinkCount, outlinks:[{to, type, context}] }.",
        inputSchema: {
          type: "object",
          properties: {
            path: { type: "string", description: "笔记路径" },
          },
          required: ["path"],
        },
      },
      handler: async (args) => {
        const path = args["path"] as string;
        requireGraphNode(path);
        const edges = graph.getOutEdges(path);
        return {
          path,
          outlinkCount: edges.length,
          outlinks: edges.map((e) => ({
            to: e.to,
            type: e.type,
            context: e.context,
          })),
        };
      },
    },

    // ── expand_graph
    {
      descriptor: {
        name: "ob_expand_graph",
        description: "BFS-expand a local subgraph around a center note. depth controls hops (default 2), limitPerHop caps nodes per level (default 20). Returns { centerPath, nodeCount, edgeCount, nodes, edges }.",
        inputSchema: {
          type: "object",
          properties: {
            path: { type: "string", description: "起始笔记路径" },
            depth: {
              type: "integer",
              description: "扩展深度，默认 2",
              default: 2,
            },
            limitPerHop: {
              type: "integer",
              description: "每层最多节点数，默认 20",
              default: 20,
            },
          },
          required: ["path"],
        },
      },
      handler: async (args) => {
        const path = args["path"] as string;
        requireGraphNode(path);
        const depth = (args["depth"] as number | undefined) ?? 2;
        const limitPerHop = (args["limitPerHop"] as number | undefined) ?? 20;
        const result = graph.expandNeighbors(path, depth, limitPerHop);
        return {
          centerPath: path,
          nodeCount: result.nodes.length,
          edgeCount: result.edges.length,
          nodes: result.nodes,
          edges: result.edges,
        };
      },
    },

    // ── rank_related_notes
    {
      descriptor: {
        name: "ob_rank_related_notes",
        description:
          "Rank related notes by combining link distance, co-citation, tag overlap, heading similarity, and recency. Provide query (topic keywords) and/or startNote (graph distance anchor). depth controls how far to expand for co-citation (default 2). Returns { query, startNote, count, results }.",
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "搜索/主题查询词",
              default: "",
            },
            startNote: {
              type: "string",
              description: "可选：起始笔记路径，用于计算链接距离",
            },
            limit: {
              type: "integer",
              description: "最多返回数量，默认 10",
              default: 10,
            },
            depth: {
              type: "integer",
              description: "图扩展深度（影响共引计算），默认 2",
              default: 2,
            },
          },
        },
      },
      handler: async (args) => {
        const query = (args["query"] as string | undefined) ?? "";
        const startNote = args["startNote"] as string | undefined;
        if (startNote) {
          requireGraphNode(startNote);
        }
        const limit = (args["limit"] as number | undefined) ?? 10;
        const depth = (args["depth"] as number | undefined) ?? 2;
        const results = graph.rankRelatedNotes(query, startNote, limit, depth);
        return { query, startNote, count: results.length, results };
      },
    },

    // ── find_bridge_notes
    {
      descriptor: {
        name: "ob_find_bridge_notes",
        description: "Find notes that bridge between the neighborhoods of two notes in the link graph. Useful for discovering connecting themes. Returns { pathA, pathB, count, bridges }.",
        inputSchema: {
          type: "object",
          properties: {
            pathA: { type: "string", description: "第一个笔记路径" },
            pathB: { type: "string", description: "第二个笔记路径" },
            limit: {
              type: "integer",
              description: "最多返回数量，默认 5",
              default: 5,
            },
          },
          required: ["pathA", "pathB"],
        },
      },
      handler: async (args) => {
        const pathA = args["pathA"] as string;
        const pathB = args["pathB"] as string;
        requireGraphNode(pathA);
        requireGraphNode(pathB);
        const limit = (args["limit"] as number | undefined) ?? 5;
        const bridges = graph.findBridgeNotes(pathA, pathB, limit);
        return { pathA, pathB, count: bridges.length, bridges };
      },
    },
  ];

  return tools;
}
