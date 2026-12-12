import { sql } from 'drizzle-orm';
import {
  type AnySQLiteColumn,
  index,
  integer,
  sqliteTable,
  text,
  unique,
} from 'drizzle-orm/sqlite-core';

/**
 * What the library subsystem needs on `books`. Spread this into your existing
 * table definition rather than replacing it:
 *
 *   export const books = sqliteTable("books", { ...yourColumns, ...libraryColumns },
 *     (t) => [...yourIndexes, ...libraryIndexes(t)]);
 *
 * All nullable, so the migration works on a populated table. The next scan of
 * each root fills them in for rows that already exist.
 */
export const libraryColumns = {
  // The root this file was discovered under (canonical form, no trailing slash).
  rootPath: text('root_path'),
  // The file's directory relative to that root, normalized (see keys.ts).
  // "" means directly in the root.
  dirKey: text('dir_key'),
  // Natural-order key built from the file name.
  sortKey: text('sort_key'),
  // Scan-start stamp (ms). A row no scan has touched since is gone from disk.
  seenAt: integer('seen_at'),
};

export const libraryIndexes = (t: {
  rootPath: AnySQLiteColumn;
  dirKey: AnySQLiteColumn;
}) => [
  index('books_root_dir_idx').on(t.rootPath, t.dirKey),
  index('books_dir_idx').on(t.dirKey),
];

/**
 * REFERENCE ONLY. Your real `books` table replaces this. The scanner reads and
 * writes: path (must be UNIQUE, it is the upsert key), title, size, mtimeMs,
 * plus the library columns above. Any other NOT NULL column without a default
 * will make the upsert fail.
 */
export const books = sqliteTable(
  'books',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    path: text('path').notNull().unique(),
    title: text('title').notNull(),
    size: integer('size').notNull(),
    mtimeMs: integer('mtime_ms').notNull(),
    coverKey: text('cover_key'),
    addedAt: integer('added_at').notNull().default(sql`(unixepoch() * 1000)`),
    ...libraryColumns,
  },
  (t) => [...libraryIndexes(t)],
);

export const folders = sqliteTable(
  'folders',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    rootPath: text('root_path').notNull(),
    // Exact case, "/" separators, relative to the root. For rebuilding the real path.
    relPath: text('rel_path').notNull(),
    // Normalized relPath: what folders are matched and merged on across roots.
    dirKey: text('dir_key').notNull(),
    parentKey: text('parent_key').notNull(), // "" for a root's top-level folders
    name: text('name').notNull(),
    sortKey: text('sort_key').notNull(),
    // Same stamp as books: an unstamped folder no longer holds any comics.
    seenAt: integer('seen_at').notNull(),
  },
  (t) => [
    unique('folders_root_rel_unique').on(t.rootPath, t.relPath),
    index('folders_root_parent_idx').on(t.rootPath, t.parentKey),
    index('folders_parent_idx').on(t.parentKey),
  ],
);

export const libraryRoots = sqliteTable('library_roots', {
  rootPath: text('root_path').primaryKey(),
  name: text('name').notNull(),
  addedAt: integer('added_at').notNull().default(sql`(unixepoch() * 1000)`),
});

export type Book = typeof books.$inferSelect;
export type Folder = typeof folders.$inferSelect;
export type LibraryRoot = typeof libraryRoots.$inferSelect;
