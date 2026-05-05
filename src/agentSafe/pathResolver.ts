import type { App, TFile } from "obsidian";
import { PathCandidate } from "./types";

export type PathResolution =
  | { status: "found"; file: TFile; normalizedPath: string }
  | { status: "not_found"; normalizedPath: string; candidates: PathCandidate[] }
  | { status: "ambiguous"; normalizedPath: string; candidates: PathCandidate[] };

export function normalizeAgentPath(input: string): string {
  const normalized = input.trim().replace(/\\/g, "/");
  const segments: string[] = [];
  for (const segment of normalized.split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") {
      segments.pop();
      continue;
    }
    segments.push(segment);
  }
  return segments.join("/");
}

function isMarkdownFile(value: unknown): value is TFile {
  return Boolean(
    value &&
      typeof value === "object" &&
      "path" in value &&
      "basename" in value &&
      "extension" in value &&
      (value as { extension?: unknown }).extension === "md"
  );
}

export function resolveNotePath(app: App, input: string): PathResolution {
  const normalizedPath = normalizeAgentPath(input);
  const direct = app.vault.getAbstractFileByPath(normalizedPath);
  if (isMarkdownFile(direct)) {
    return { status: "found", file: direct, normalizedPath };
  }

  const withExtension = normalizedPath.endsWith(".md")
    ? normalizedPath
    : `${normalizedPath}.md`;
  const extensionMatch = app.vault.getAbstractFileByPath(withExtension);
  if (isMarkdownFile(extensionMatch)) {
    return {
      status: "found",
      file: extensionMatch,
      normalizedPath: withExtension,
    };
  }

  const query = normalizedPath.toLowerCase();
  const rawCandidates = app.vault
    .getMarkdownFiles()
    .map((file) => {
      if (file.basename.toLowerCase() === query) {
        return {
          path: file.path,
          basename: file.basename,
          reason: "basename" as const,
        };
      }
      if (file.path.toLowerCase().includes(query)) {
        return {
          path: file.path,
          basename: file.basename,
          reason: "path-contains" as const,
        };
      }
      return null;
    })
    .slice(0, 10);
  const candidates: PathCandidate[] = rawCandidates.filter(
    (item): item is NonNullable<(typeof rawCandidates)[number]> => item !== null
  );

  if (candidates.length === 1) {
    const file = app.vault.getAbstractFileByPath(candidates[0].path);
    if (isMarkdownFile(file)) {
      return { status: "found", file, normalizedPath: file.path };
    }
  }

  return candidates.length > 1
    ? { status: "ambiguous", normalizedPath, candidates }
    : { status: "not_found", normalizedPath, candidates };
}
