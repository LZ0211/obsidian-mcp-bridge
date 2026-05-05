// uri.ts - Obsidian URI生成

/**
 * Generates an Obsidian URI for a given note path.
 * Uses the absolute path format: obsidian:///absolute/path/to/note
 */
export function generateObsidianUri(vaultPath: string, notePath: string): string {
  const cleanPath = notePath.startsWith('/') ? notePath.slice(1) : notePath;
  const absolutePath = `${vaultPath}/${cleanPath}`;
  const pathWithoutExtension = absolutePath.replace(/\.md$/, '');
  
  const encodedPath = pathWithoutExtension
    .split('/')
    .map(segment => encodeURIComponent(segment))
    .join('/');

  return `obsidian:///${encodedPath}`;
}
