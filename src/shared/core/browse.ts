import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { Effect } from 'effect';
import { type Book, books, folders } from '../schema';
import { Db } from './db';
import { normalizeKey, prefixesOf, trimRoot } from './keys';

export type FolderContents = {
  /** Path below the scope's root, outermost first. Empty at the top level. */
  crumbs: Crumb[];
  folders: FolderCard[];
  books: Book[];
};

type CardRow = {
  dir_key: string;
  name: string;
  sources: number;
  book_count: number;
  covers: string | null; // JSON: [{"id":1,"path":"...","coverKey":null}]
};

// Aliased, because the card query correlates subqueries on the folder row and
// the unaliased tables would be ambiguous. Column references like ${b.dirKey}
// render as "b"."dir_key", but an aliased TABLE renders as just its alias, so
// the FROM clauses below spell out `${books} AS b` / `${folders} AS f`. Those
// literal names must match the alias() calls here.
const b = alias(books, 'b');
const f = alias(folders, 'f');

export class Browse extends Effect.Service<Browse>()('library/Browse', {
  effect: Effect.gen(function* () {
    const db = yield* Db;

    const rootOf = (scope: Scope) =>
      scope.kind === 'root' ? trimRoot(scope.rootPath) : null;

    // Comics directly inside the folder, in natural order. In the combined view
    // this is the union across roots, which is what makes merged folders work.
    const booksIn = (scope: Scope, dirKey: string) => {
      const root = rootOf(scope);
      return db.query((orm) =>
        orm
          .select()
          .from(books)
          .where(
            and(
              root === null ? undefined : eq(books.rootPath, root),
              eq(books.dirKey, dirKey),
            ),
          )
          .orderBy(asc(books.sortKey), asc(books.id))
          .all(),
      );
    };

    // `dir_key >= k || '/' AND dir_key < k || '0'` is "anything under k": '0' is
    // the character right after '/', so this is an index range scan and "mar"
    // can never match "marvel".
    const cardsIn = (scope: Scope, parentKey: string) => {
      const root = rootOf(scope);
      const bookRoot =
        root === null ? sql`1 = 1` : sql`${b.rootPath} = ${root}`;
      const folderRoot =
        root === null ? sql`1 = 1` : sql`${f.rootPath} = ${root}`;
      const underFolder = sql`(${b.dirKey} = ${f.dirKey} OR (${b.dirKey} >= ${f.dirKey} || '/' AND ${b.dirKey} < ${f.dirKey} || '0'))`;

      return db
        .query((orm) =>
          orm.all<CardRow>(sql`
            SELECT
              ${f.dirKey} AS dir_key,
              min(${f.name}) AS name,
              count(DISTINCT ${f.rootPath}) AS sources,
              (SELECT count(*) FROM ${books} AS b WHERE ${bookRoot} AND ${underFolder}) AS book_count,
              (SELECT json_group_array(json_object('id', cover_id, 'path', cover_path, 'coverKey', cover_key)) FROM (
                 SELECT ${b.id} AS cover_id, ${b.path} AS cover_path, ${b.coverKey} AS cover_key FROM ${books} AS b
                 WHERE ${bookRoot} AND ${underFolder}
                 ORDER BY ${b.dirKey}, ${b.sortKey} LIMIT 3)) AS covers
            FROM ${folders} AS f
            WHERE ${f.parentKey} = ${parentKey} AND ${folderRoot}
            GROUP BY ${f.dirKey}
            ORDER BY min(${f.sortKey}), ${f.dirKey}
          `),
        )
        .pipe(
          Effect.map((rows) =>
            rows.map(
              (r): FolderCard => ({
                dirKey: r.dir_key,
                name: r.name,
                sources: Number(r.sources),
                bookCount: Number(r.book_count),
                covers: r.covers ? (JSON.parse(r.covers) as CardCover[]) : [],
              }),
            ),
          ),
        );
    };

    // Folder keys are lowercased, so crumb names come from the folder rows.
    const crumbsFor = (scope: Scope, dirKey: string) => {
      const prefixes = prefixesOf(dirKey);
      if (prefixes.length === 0) return Effect.succeed<Crumb[]>([]);

      const root = rootOf(scope);
      return db
        .query((orm) =>
          orm
            .select({
              dirKey: folders.dirKey,
              name: sql<string>`min(${folders.name})`,
            })
            .from(folders)
            .where(
              and(
                root === null ? undefined : eq(folders.rootPath, root),
                inArray(folders.dirKey, prefixes),
              ),
            )
            .groupBy(folders.dirKey)
            .all(),
        )
        .pipe(
          Effect.map((rows) => {
            const names = new Map(rows.map((r) => [r.dirKey, r.name]));
            return prefixes.map(
              (key): Crumb => ({
                dirKey: key,
                // A folder that vanished mid-navigation still gets a label.
                name: names.get(key) ?? key.slice(key.lastIndexOf('/') + 1),
              }),
            );
          }),
        );
    };

    const contents = (scope: Scope, dirKey: string) => {
      const key = normalizeKey(dirKey);
      return Effect.all(
        {
          crumbs: crumbsFor(scope, key),
          folders: cardsIn(scope, key),
          books: booksIn(scope, key),
        },
        { concurrency: 3 },
      ) satisfies Effect.Effect<FolderContents, unknown>;
    };

    return { contents } as const;
  }),
}) {}
