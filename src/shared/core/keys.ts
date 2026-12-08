const toSlashes = (p: string) => p.replace(/\\/g, '/');

/** A root as stored: only trailing separators are trimmed, native form kept. */
export const trimRoot = (root: string) => root.replace(/[\\/]+$/, '');

/**
 * The form folders are matched on across roots: "/" separators, NFC (macOS
 * returns decomposed names), lowercase, no leading/trailing slash.
 */
export const normalizeKey = (s: string) =>
  toSlashes(s)
    .normalize('NFC')
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase();

/** Zero-pads digit runs so plain `ORDER BY` gives "Vol 2" before "Vol 10". */
export const naturalSortKey = (s: string) =>
  s
    .normalize('NFC')
    .toLowerCase()
    .replace(/\d+/g, (d) => d.padStart(12, '0'));

/**
 * Splits an absolute path into its directory relative to `root` and its file
 * name. Exact case, "/" separators. A path outside the root is treated as a
 * top-level file rather than guessed at.
 */
export const relOf = (
  root: string,
  path: string,
): { dir: string; name: string } => {
  const prefix = toSlashes(trimRoot(root)) + '/';
  const p = toSlashes(path);

  const inside =
    p.slice(0, prefix.length).toLowerCase() === prefix.toLowerCase();
  const rel = inside ? p.slice(prefix.length) : p.slice(p.lastIndexOf('/') + 1);

  const i = rel.lastIndexOf('/');
  return i === -1
    ? { dir: '', name: rel }
    : { dir: rel.slice(0, i), name: rel.slice(i + 1) };
};

export type FolderRef = {
  relPath: string;
  parentRelPath: string;
  name: string;
};

/** "A/B/C" -> A, A/B, A/B/C, each with its parent. "" -> nothing. */
export const ancestorsOf = (dir: string): FolderRef[] => {
  if (!dir) return [];
  const parts = dir.split('/');
  return parts.map((name, i) => ({
    relPath: parts.slice(0, i + 1).join('/'),
    parentRelPath: parts.slice(0, i).join('/'),
    name,
  }));
};

export type FolderRow = {
  rootPath: string;
  relPath: string;
  dirKey: string;
  parentKey: string;
  name: string;
  sortKey: string;
  seenAt: number;
};

/**
 * Folder rows needed for the given directories. `seen` is the set of relPaths
 * already emitted for this root in this scan; it is updated, so a folder shared
 * by thousands of books is produced once. The watcher reuses this per file.
 */
export const folderRowsFor = (
  rootPath: string,
  dirs: Iterable<string>,
  seenAt: number,
  seen: Set<string>,
): FolderRow[] => {
  const rows: FolderRow[] = [];
  for (const dir of dirs) {
    for (const a of ancestorsOf(dir)) {
      if (seen.has(a.relPath)) continue;
      seen.add(a.relPath);
      rows.push({
        rootPath,
        relPath: a.relPath,
        dirKey: normalizeKey(a.relPath),
        parentKey: normalizeKey(a.parentRelPath),
        name: a.name,
        sortKey: naturalSortKey(a.name),
        seenAt,
      });
    }
  }
  return rows;
};

/**
 * Drops roots nested inside another root (and duplicates), so a file is never
 * discovered under two roots. The outermost root wins.
 */
export const outermostRoots = (roots: ReadonlyArray<string>): string[] => {
  const norm = (r: string) => toSlashes(trimRoot(r)).toLowerCase();
  // First spelling of each root wins ("/a" and "/a/" are the same root).
  const byKey = new Map<string, string>();
  for (const r of roots) if (!byKey.has(norm(r))) byKey.set(norm(r), r);
  const unique = [...byKey.values()];
  return unique.filter(
    (r) => !unique.some((o) => o !== r && norm(r).startsWith(norm(o) + '/')),
  );
};

/** "a/b/c" -> a, a/b, a/b/c. Used for breadcrumbs. "" -> nothing. */
export const prefixesOf = (dirKey: string): string[] => {
  if (!dirKey) return [];
  const parts = dirKey.split('/');
  return parts.map((_, i) => parts.slice(0, i + 1).join('/'));
};

/** "a/b/c" -> "a/b", "a" -> "" (the top level). */
export const parentOf = (dirKey: string): string => {
  const i = dirKey.lastIndexOf('/');
  return i === -1 ? '' : dirKey.slice(0, i);
};
