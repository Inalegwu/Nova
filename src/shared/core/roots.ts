import { asc, inArray, sql } from 'drizzle-orm';
import { Effect } from 'effect';
import { books, folders, type LibraryRoot, libraryRoots } from '../schema';
import { Db } from './db';
import { trimRoot } from './keys';

export class Roots extends Effect.Service<Roots>()('library/Roots', {
  effect: Effect.gen(function* () {
    const db = yield* Db;

    const list = (): Effect.Effect<LibraryRoot[], unknown> =>
      db.query((orm) =>
        orm
          .select()
          .from(libraryRoots)
          .orderBy(asc(libraryRoots.addedAt), asc(libraryRoots.rootPath))
          .all(),
      );

    const listPaths = (): Effect.Effect<string[], unknown> =>
      list().pipe(Effect.map((rows) => rows.map((r) => r.rootPath)));

    const sync = (items: ReadonlyArray<Library>) =>
      Effect.gen(function* () {
        const deduped = new Map<string, { rootPath: string; name: string }>();
        for (const item of items) {
          const rootPath = trimRoot(item.root.trim());
          if (!rootPath) continue;
          deduped.set(rootPath, {
            rootPath,
            name: item.name.trim() || 'Library',
          });
        }

        const next = [...deduped.values()];
        const nextSet = new Set(next.map((r) => r.rootPath));

        const existing = yield* list();
        const existingSet = new Set(existing.map((r) => r.rootPath));

        const added = next
          .map((r) => r.rootPath)
          .filter((rootPath) => !existingSet.has(rootPath));
        const removed = existing
          .map((r) => r.rootPath)
          .filter((rootPath) => !nextSet.has(rootPath));

        yield* db.query(async (orm) => {
          const statements: Parameters<typeof orm.batch>[0][number][] = [];

          if (next.length > 0) {
            statements.push(
              orm
                .insert(libraryRoots)
                .values(next)
                .onConflictDoUpdate({
                  target: libraryRoots.rootPath,
                  set: { name: sql`excluded.name` },
                }),
            );
          }

          if (removed.length > 0) {
            statements.push(
              orm
                .delete(libraryRoots)
                .where(inArray(libraryRoots.rootPath, removed)),
              orm.delete(books).where(inArray(books.rootPath, removed)),
              orm.delete(folders).where(inArray(folders.rootPath, removed)),
            );
          }

          if (statements.length > 0) {
            await orm.batch(
              statements as [
                (typeof statements)[0],
                ...(typeof statements)[0][],
              ],
            );
          }
        });

        return { added, removed } as const;
      });

    return { list, listPaths, sync } as const;
  }),
}) {}
