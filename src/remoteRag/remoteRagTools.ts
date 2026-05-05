import type { McpBridgeSettings } from "../settings/defaults";
import type { McpToolDescriptor, McpToolHandler } from "../types/tool";
import { searchRemoteRag } from "./remoteRagSearch";
import type { RemoteRagResult } from "./types";

type ToolEntry = {
  descriptor: McpToolDescriptor;
  handler: McpToolHandler;
};

function toCitation(result: RemoteRagResult): string | undefined {
  const documentName = result.metadata?.documentName;
  const page = result.metadata?.page;

  if (documentName && typeof page === "number") {
    return `${documentName} 第 ${page} 页`;
  }

  return documentName;
}

function toAgentHit(result: RemoteRagResult) {
  return {
    provider: result.metadata?.provider ?? "ragflow",
    source: result.metadata?.documentName ?? result.path,
    snippet: result.snippet,
    score: result.score,
    citation: toCitation(result),
    url: result.metadata?.sourceUrl,
  };
}

export function createRemoteRagTools(
  getSettings: () => McpBridgeSettings
): ToolEntry[] {
  return [
    {
      descriptor: {
        name: "remote_rag_search",
        description:
          "Search a remote knowledge base (RagFlow) for evidence. Always call this BEFORE answering questions that need external knowledge retrieval. " +
          "query: the search question or keywords. maxResults/limit: max snippets to return (default 8). " +
          "Returns { query, total, hits:[{provider, source, snippet, score, citation?, url?}] }. " +
          "Returns empty hits array if RAG is not configured or no matches found.",
        annotations: {
          capabilities: ["remote_search"],
        },
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Search question or keywords. Required.",
            },
            maxResults: {
              type: "integer",
              description: "Max evidence snippets to return. Default 8. Alias: limit.",
              default: 8,
            },
            limit: {
              type: "integer",
              description: "Alias for maxResults. Use maxResults instead.",
            },
          },
          required: ["query"],
        },
      },
      async handler(args) {
        const settings = getSettings().remoteRag;
        const query = typeof args.query === "string" ? args.query : "";
        const maxResults =
          typeof args.maxResults === "number"
            ? args.maxResults
            : typeof args.limit === "number"
              ? args.limit
              : 8;
        const results = await searchRemoteRag({
          settings,
          query,
          limit: maxResults,
        });

        return {
          query,
          total: results.length,
          hits: results.map(toAgentHit),
        };
      },
    },
  ];
}
