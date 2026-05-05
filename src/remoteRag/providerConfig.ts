export function normalizeRagflowDatasetId(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return "";
  }

  try {
    const url = new URL(trimmed);
    const parts = url.pathname.split("/").filter(Boolean);
    const datasetIndex = parts.lastIndexOf("dataset");
    if (datasetIndex >= 0 && datasetIndex + 1 < parts.length) {
      return parts[datasetIndex + 1] ?? trimmed;
    }
  } catch {
    return trimmed;
  }

  return trimmed;
}

export function splitDatasetIdList(value: string): string[] {
  return value
    .split(/[\r\n,]+/)
    .map((item) => normalizeRagflowDatasetId(item))
    .filter(Boolean);
}
