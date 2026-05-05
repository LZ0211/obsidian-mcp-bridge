import http from "node:http";
import https from "node:https";

import type { RemoteRagResult, RemoteRagSearchRequest } from "./types";

type RagflowChunk = {
  kb_id?: string;
  dataset_id?: string;
  document_id?: string;
  id?: string;
  content?: string;
  highlight?: string;
  document_name?: string;
  document_keyword?: string;
  title?: string;
  name?: string;
  url?: string;
  source_url?: string;
  page?: number;
  positions?: unknown;
  similarity?: number;
  score?: number;
};

function asChunkList(payload: unknown): RagflowChunk[] {
  if (!payload || typeof payload !== "object") {
    return [];
  }

  const root = payload as {
    data?: { chunks?: RagflowChunk[] };
    chunks?: RagflowChunk[];
  };

  if (Array.isArray(root.data?.chunks)) {
    return root.data.chunks;
  }

  if (Array.isArray(root.chunks)) {
    return root.chunks;
  }

  return [];
}

function firstPageFromPositions(positions: unknown): number | undefined {
  if (!Array.isArray(positions) || positions.length === 0) {
    return undefined;
  }

  const first = positions[0];
  if (Array.isArray(first) && typeof first[0] === "number") {
    return first[0];
  }

  if (typeof first === "number") {
    return first;
  }

  return undefined;
}

function estimateTopK(query: string, pageSize: number, configuredTopK?: number): number | undefined {
  if (configuredTopK !== undefined) {
    return Math.max(Math.trunc(configuredTopK), pageSize);
  }

  const compactQuery = query.replace(/\s+/g, "").trim();
  if (!compactQuery) {
    return undefined;
  }

  if (compactQuery.length <= 4) {
    return Math.max(pageSize * 4, 20);
  }

  if (compactQuery.length <= 12) {
    return Math.max(pageSize * 3, 15);
  }

  return Math.max(pageSize * 2, 10);
}

function isMostlyCjk(text: string): boolean {
  const compact = text.replace(/\s+/g, "");
  if (!compact) {
    return false;
  }

  const matches = compact.match(/[\u3400-\u9fff\uf900-\ufaff]/g) ?? [];
  return matches.length / compact.length >= 0.6;
}

function buildSearchQuestion(query: string): string {
  const trimmed = query.trim();
  if (!trimmed) {
    return trimmed;
  }

  const compact = trimmed.replace(/\s+/g, "");
  const variants = new Set<string>([trimmed]);

  if (
    compact &&
    compact !== trimmed &&
    compact.length <= 12 &&
    isMostlyCjk(trimmed)
  ) {
    variants.add(compact);
  }

  const normalizedAscii = trimmed
    .toLowerCase()
    .replace(/[\s_-]+/g, "")
    .replace(/[^a-z0-9]/g, "");
  const rawAscii = trimmed.replace(/[^A-Za-z0-9_-]/g, "");
  const looksLikeShortAsciiQuery =
    rawAscii.length > 0 &&
    rawAscii.length <= 16 &&
    /^[A-Za-z0-9][A-Za-z0-9\s_-]*$/.test(trimmed);

  if (
    looksLikeShortAsciiQuery &&
    normalizedAscii &&
    normalizedAscii !== trimmed &&
    normalizedAscii !== compact
  ) {
    variants.add(normalizedAscii);
  }

  return [...variants].join("\n");
}

async function postJsonWithoutProxy({
  url,
  headers,
  body,
  timeoutMs,
}: {
  url: string;
  headers: Record<string, string>;
  body: string;
  timeoutMs: number;
}): Promise<string> {
  const target = new URL(url);
  const transport = target.protocol === "https:" ? https : http;

  return await new Promise((resolve, reject) => {
    const request = transport.request(
      target,
      {
        method: "POST",
        headers,
      },
      (response) => {
        const chunks: Buffer[] = [];

        response.on("data", (chunk) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });

        response.on("end", () => {
          const statusCode = response.statusCode ?? 500;
          const payload = Buffer.concat(chunks).toString("utf8");

          if (statusCode < 200 || statusCode >= 300) {
            reject(new Error(`RAGFlow request failed: ${statusCode}`));
            return;
          }

          resolve(payload);
        });
      }
    );

    request.on("error", reject);
    request.setTimeout(timeoutMs, () => {
      request.destroy(new Error("RAGFlow request timed out."));
    });
    request.write(body);
    request.end();
  });
}

function toRemoteRagResults(
  payload: unknown,
  provider: RemoteRagSearchRequest["provider"]
): RemoteRagResult[] {
  const chunks = asChunkList(payload);

  return chunks.map((chunk) => {
    const datasetId = chunk.kb_id ?? chunk.dataset_id;
    return {
      path: `ragflow://${provider.id}/${datasetId ?? "unknown"}/${chunk.document_id ?? "unknown"}#${chunk.id ?? "chunk"}`,
      kind: "content",
      snippet: chunk.highlight ?? chunk.content ?? "",
      score: chunk.similarity ?? chunk.score ?? 0,
      metadata: {
        provider: "ragflow",
        providerId: provider.id,
        datasetId,
        knowledgeBaseId: datasetId,
        documentId: chunk.document_id,
        documentName:
          chunk.document_name ??
          chunk.document_keyword ??
          chunk.title ??
          chunk.name,
        chunkId: chunk.id,
        sourceUrl: chunk.url ?? chunk.source_url,
        page: chunk.page ?? firstPageFromPositions(chunk.positions),
        raw: { ...chunk },
      },
    };
  });
}

export async function searchRagflow({
  provider,
  query,
  limit,
  fetchImpl,
  requestImpl = postJsonWithoutProxy,
  timeoutMs,
}: RemoteRagSearchRequest): Promise<RemoteRagResult[]> {
  const trimmedQuery = query.trim();
  const normalizedQuery = buildSearchQuestion(query);
  const pageSize = Math.max(1, Math.trunc(limit || 1));
  const topK = estimateTopK(normalizedQuery, pageSize, provider.topK);
  const requestUrl = `${provider.baseUrl.replace(/\/+$/, "")}/api/v1/retrieval`;
  const requestHeaders: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (provider.apiKey?.trim()) {
    requestHeaders.Authorization = `Bearer ${provider.apiKey}`;
  }

  const runAttempt = async (
    question: string,
    keyword: boolean
  ): Promise<RemoteRagResult[]> => {
    const requestBody = JSON.stringify({
      question,
      dataset_ids: provider.datasetIds ?? [],
      page: 1,
      page_size: pageSize,
      top_k: topK,
      similarity_threshold: provider.similarityThreshold,
      vector_similarity_weight: provider.vectorSimilarityWeight,
      keyword,
    });

    let payload: unknown;

    if (fetchImpl) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetchImpl(requestUrl, {
          method: "POST",
          headers: requestHeaders,
          body: requestBody,
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`RAGFlow request failed: ${response.status}`);
        }

        payload = await response.json();
      } finally {
        clearTimeout(timer);
      }
    } else {
      payload = JSON.parse(
        await requestImpl({
          url: requestUrl,
          headers: requestHeaders,
          body: requestBody,
          timeoutMs,
        })
      );
    }

    return toRemoteRagResults(payload, provider);
  };

  let primaryError: unknown;
  try {
    const primaryResults = await runAttempt(normalizedQuery, true);
    if (primaryResults.length > 0) {
      return primaryResults;
    }
  } catch (error) {
    primaryError = error;
  }

  if (!trimmedQuery) {
    if (primaryError) {
      throw primaryError;
    }
    return [];
  }

  const shouldRetry = true;

  if (!shouldRetry) {
    return [];
  }

  try {
    return await runAttempt(trimmedQuery, false);
  } catch (fallbackError) {
    if (primaryError) {
      throw primaryError;
    }
    throw fallbackError;
  }
}
