export type RemoteRagProviderType = "ragflow";

export interface RemoteRagProviderConfig {
  id: string;
  type: RemoteRagProviderType;
  enabled: boolean;
  baseUrl: string;
  apiKey?: string;
  datasetIds?: string[];
  topK?: number;
  similarityThreshold?: number;
  vectorSimilarityWeight?: number;
}

export interface RemoteRagSettings {
  enabled: boolean;
  timeoutMs: number;
  providers: RemoteRagProviderConfig[];
}

export interface RemoteRagResult {
  path: string;
  kind: "content";
  snippet: string;
  score?: number;
  metadata?: RemoteRagChunkMetadata;
}

export interface RemoteRagChunkMetadata {
  provider: "ragflow";
  providerId: string;
  datasetId?: string;
  knowledgeBaseId?: string;
  documentId?: string;
  documentName?: string;
  chunkId?: string;
  sourceUrl?: string;
  page?: number;
  raw?: Record<string, unknown>;
}

export interface RemoteRagSearchRequest {
  provider: RemoteRagProviderConfig;
  query: string;
  limit: number;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
  requestImpl?: (request: {
    url: string;
    headers: Record<string, string>;
    body: string;
    timeoutMs: number;
  }) => Promise<string>;
}
