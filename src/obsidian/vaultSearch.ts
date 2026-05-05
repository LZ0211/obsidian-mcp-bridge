import { App, TFile, normalizePath } from "obsidian";

export interface VaultSearchParams {
  query: string;
  folder?: string;
  limit?: number;
  searchContent?: boolean;
  searchFrontmatter?: boolean;
  caseSensitive?: boolean;
}

export interface VaultSearchResultItem {
  path: string;
  basename: string;
  score: number;
  excerpt: string;
  matchCount: number;
  line: number;
  frontmatterTitle: string;
  tags: string[];
}

interface SearchCandidate {
  file: TFile;
  searchText: string;
  termFreqs: Map<string, number>;
  docLength: number;
  excerpt: string;
  matchCount: number;
  line: number;
  filenameMatched: boolean;
}

export async function searchVaultNotes(
  app: App,
  params: VaultSearchParams
): Promise<VaultSearchResultItem[]> {
  const {
    query,
    folder = "",
    limit = 20,
    searchContent = true,
    searchFrontmatter = false,
    caseSensitive = false,
  } = params;

  const normalizedQuery = query.trim();
  if (!normalizedQuery) {
    throw new Error("Search query cannot be empty.");
  }

  const searchQuery = caseSensitive
    ? normalizedQuery
    : normalizedQuery.toLowerCase();
  const terms = searchQuery.split(/\s+/).filter(Boolean);
  const scoringTerms = terms.length > 1 ? [...terms, searchQuery] : terms;
  const termDocFreq = new Map<string, number>();
  const candidates: SearchCandidate[] = [];

  const normalizedFolder = normalizeFolderFilter(folder);
  const files = app.vault
    .getMarkdownFiles()
    .filter((file) => isInFolder(file.path, normalizedFolder));

  let totalDocLength = 0;

  for (const file of files) {
    const content = await app.vault.cachedRead(file);
    const searchText = buildSearchText(
      file,
      content,
      searchContent,
      searchFrontmatter
    );
    const normalizedSearchText = caseSensitive
      ? searchText
      : searchText.toLowerCase();
    const docLength = normalizedSearchText.split(/\s+/).filter(Boolean).length || 1;
    totalDocLength += docLength;

    const basename = caseSensitive ? file.basename : file.basename.toLowerCase();
    const path = caseSensitive ? file.path : file.path.toLowerCase();
    const filenameMatched = terms.some(
      (term) => basename.includes(term) || path.includes(term)
    );

    const termFreqs = new Map<string, number>();
    let matchCount = filenameMatched ? 1 : 0;

    for (const term of scoringTerms) {
      let count = 0;
      let cursor = 0;
      while ((cursor = normalizedSearchText.indexOf(term, cursor)) !== -1) {
        count++;
        cursor += term.length;
      }
      if (count > 0) {
        termFreqs.set(term, count);
        termDocFreq.set(term, (termDocFreq.get(term) ?? 0) + 1);
        matchCount += count;
      }
    }

    if (matchCount === 0) {
      continue;
    }

    const firstIndex = terms
      .map((term) => normalizedSearchText.indexOf(term))
      .filter((index) => index >= 0)
      .sort((left, right) => left - right)[0];

    candidates.push({
      file,
      searchText: normalizedSearchText,
      termFreqs,
      docLength,
      excerpt: buildExcerpt(content, firstIndex),
      matchCount,
      line:
        firstIndex === undefined
          ? 0
          : content.slice(0, firstIndex).split("\n").length,
      filenameMatched,
    });
  }

  const avgDocLength =
    candidates.length > 0 ? totalDocLength / candidates.length : 1;

  return candidates
    .map((candidate) =>
      scoreCandidate(
        app,
        candidate,
        scoringTerms,
        termDocFreq,
        candidates.length,
        avgDocLength
      )
    )
    .sort((left, right) => right.score - left.score)
    .slice(0, Math.max(1, Math.min(limit, 100)));
}

function normalizeFolderFilter(folder: string | undefined): string {
  return normalizePath((folder ?? "").trim()).replace(/\/$/, "");
}

function isInFolder(path: string, folder: string): boolean {
  if (!folder) return true;
  return path === folder || path.startsWith(`${folder}/`);
}

function buildSearchText(
  file: TFile,
  content: string,
  searchContent: boolean,
  searchFrontmatter: boolean
): string {
  const frontmatterMatch = content.match(/^---\n([\s\S]*?)\n---\n?/);
  const frontmatter = frontmatterMatch?.[1] ?? "";
  const body = frontmatterMatch ? content.slice(frontmatterMatch[0].length) : content;
  const parts = [file.path, file.basename];

  if (searchFrontmatter) {
    parts.push(frontmatter);
  }

  if (searchContent) {
    parts.push(body);
  }

  return parts.join("\n");
}

function buildExcerpt(content: string, firstIndex: number | undefined): string {
  if (firstIndex === undefined) {
    return content.slice(0, 120).trim();
  }

  const start = Math.max(0, firstIndex - 60);
  const end = Math.min(content.length, firstIndex + 120);
  const excerpt = content.slice(start, end).replace(/\s+/g, " ").trim();
  return `${start > 0 ? "…" : ""}${excerpt}${end < content.length ? "…" : ""}`;
}

function scoreCandidate(
  app: App,
  candidate: SearchCandidate,
  terms: string[],
  termDocFreq: Map<string, number>,
  docCount: number,
  avgDocLength: number
): VaultSearchResultItem {
  const cache = app.metadataCache.getFileCache(candidate.file);
  const frontmatterTitle = String(cache?.frontmatter?.["title"] ?? "");
  const tags = cache?.tags?.map((tag) => tag.tag) ?? [];

  const k1 = 1.2;
  const b = 0.75;
  let score = candidate.filenameMatched ? 2 : 0;

  for (const term of terms) {
    const tf = candidate.termFreqs.get(term) ?? 0;
    if (tf === 0) continue;
    const df = termDocFreq.get(term) ?? 0;
    const idf = Math.log(1 + (docCount - df + 0.5) / (df + 0.5));
    const numerator = tf * (k1 + 1);
    const denominator =
      tf + k1 * (1 - b + b * (candidate.docLength / avgDocLength));
    score += idf * (numerator / denominator);
  }

  if (frontmatterTitle) {
    const loweredTitle = frontmatterTitle.toLowerCase();
    score += terms.filter((term) => loweredTitle.includes(term.toLowerCase())).length * 1.5;
  }

  if (tags.length > 0) {
    score += terms.filter((term) =>
      tags.some((tag) => tag.toLowerCase().includes(term.toLowerCase()))
    ).length;
  }

  return {
    path: candidate.file.path,
    basename: candidate.file.basename,
    score: Number(score.toFixed(4)),
    excerpt: candidate.excerpt,
    matchCount: candidate.matchCount,
    line: candidate.line,
    frontmatterTitle,
    tags,
  };
}
