import { searchRagflow } from "./ragflowClient";
import type {
  RemoteRagResult,
  RemoteRagSettings,
  RemoteRagSearchRequest,
} from "./types";

type SearchClient = (
  args: RemoteRagSearchRequest
) => Promise<RemoteRagResult[]>;

function normalizeSnippet(value: string): string {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

function getDocumentKey(result: RemoteRagResult): string {
  return [
    result.metadata?.provider ?? "ragflow",
    result.metadata?.datasetId ?? "",
    result.metadata?.documentId ?? result.metadata?.documentName ?? result.path,
  ].join("::");
}

function canMergeAdjacentChunks(
  current: RemoteRagResult,
  next: RemoteRagResult
): boolean {
  if (getDocumentKey(current) !== getDocumentKey(next)) {
    return false;
  }

  const currentPage = current.metadata?.page;
  const nextPage = next.metadata?.page;
  if (
    currentPage !== undefined &&
    nextPage !== undefined &&
    currentPage !== nextPage
  ) {
    return false;
  }

  const currentSnippet = normalizeSnippet(current.snippet);
  const nextSnippet = normalizeSnippet(next.snippet);
  if (!currentSnippet || !nextSnippet || currentSnippet === nextSnippet) {
    return false;
  }

  if ((currentSnippet.length + nextSnippet.length) > 1200) {
    return false;
  }

  return true;
}

function mergeAdjacentChunks(results: RemoteRagResult[]): RemoteRagResult[] {
  const merged: RemoteRagResult[] = [];

  for (const result of results) {
    const previous = merged[merged.length - 1];
    if (previous && canMergeAdjacentChunks(previous, result)) {
      previous.snippet = `${previous.snippet}\n...\n${result.snippet}`;
      previous.score = Math.max(previous.score ?? 0, result.score ?? 0);
      const baseMetadata = previous.metadata ?? result.metadata;
      if (baseMetadata) {
        previous.metadata = {
          ...baseMetadata,
          page: previous.metadata?.page ?? result.metadata?.page,
          raw: {
            ...(previous.metadata?.raw ?? {}),
            mergedChunkIds: [
              ...(((previous.metadata?.raw?.mergedChunkIds as string[] | undefined) ??
                [previous.metadata?.chunkId].filter(Boolean)) as string[]),
              ...([result.metadata?.chunkId].filter(Boolean) as string[]),
            ],
          },
        };
      }
      continue;
    }

    merged.push({
      ...result,
      metadata: result.metadata
        ? {
            ...result.metadata,
            raw: {
              ...(result.metadata.raw ?? {}),
            },
          }
        : result.metadata,
    });
  }

  return merged;
}

function dedupeAndDiversifyResults(
  results: RemoteRagResult[],
  limit: number
): RemoteRagResult[] {
  const seenChunkKeys = new Set<string>();
  const documentCounts = new Map<string, number>();
  const diversified: RemoteRagResult[] = [];

  for (const result of results) {
    const chunkKey = [
      getDocumentKey(result),
      result.metadata?.chunkId ?? "",
      normalizeSnippet(result.snippet),
    ].join("::");

    if (seenChunkKeys.has(chunkKey)) {
      continue;
    }
    seenChunkKeys.add(chunkKey);

    const documentKey = getDocumentKey(result);
    const currentCount = documentCounts.get(documentKey) ?? 0;
    if (currentCount >= 2) {
      continue;
    }

    documentCounts.set(documentKey, currentCount + 1);
    diversified.push(result);

    if (diversified.length >= limit) {
      break;
    }
  }

  return diversified;
}

export async function searchRemoteRag({
  settings,
  query,
  limit,
  clients = {
    ragflow: searchRagflow,
  },
}: {
  settings: RemoteRagSettings;
  query: string;
  limit: number;
  clients?: {
    ragflow: SearchClient;
  };
}): Promise<RemoteRagResult[]> {
  if (!settings.enabled) {
    return [];
  }

  const enabledProviders = settings.providers.filter((provider) => provider.enabled);
  const settled = await Promise.all(
    enabledProviders.map(async (provider) => {
      try {
        const results = await clients.ragflow({
          provider,
          query,
          limit,
          timeoutMs: settings.timeoutMs,
        });
        return mergeAdjacentChunks(results);
      } catch {
        return [];
      }
    })
  );

  return dedupeAndDiversifyResults(
    settled
    .flat()
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0)),
    limit
  );
}
