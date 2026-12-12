import { opendir, stat } from 'node:fs/promises';
import { extname } from 'node:path';
import { and, isNull, lt, or, sql } from 'drizzle-orm';
import {
  Chunk,
  Data,
  type Duration,
  Effect,
  Schedule,
  Stream,
  SubscriptionRef,
} from 'effect';
import { books, folders } from '../schema';
import { Db } from './db';
import {
  folderRowsFor,
  naturalSortKey,
  normalizeKey,
  outermostRoots,
  relOf,
  trimRoot,
} from './keys';

const COMIC_EXTS = new Set(['.cbz', '.cbr', '.zip', '.rar']);
const isComic = (name: string) => COMIC_EXTS.has(extname(name).toLowerCase());

type Found = { path: string; size: number; mtimeMs: number };
type Health = { unreadable: number };

export class RootUnavailable extends Data.TaggedError('RootUnavailable')<{
  root: string;
  message: string;
}> {}

export class WalkError extends Data.TaggedError('WalkError')<{
  root: string;
  cause: unknown;
}> {}

/**
 * Streams every comic archive under `root`, depth first, without ever holding
 * the whole tree in memory. Symlinks are not followed (a symlinked file is not
 * a file to Dirent), matching the old Rust walker.
 *
 * Anything that can't be read is counted in `health.unreadable` instead of
 * being silently skipped, because the files under it were not seen and must
 * not be mistaken for deleted ones.
 */
async function* walk(root: string, health: Health): AsyncGenerator<Found> {
  const sep = root.includes('\\') && !root.includes('/') ? '\\' : '/';
  const stack = [root || sep];

  while (stack.length > 0) {
    const dir = stack.pop() as string;
    const base = dir.endsWith(sep) ? dir : dir + sep;
    try {
      for await (const entry of await opendir(dir)) {
        const full = base + entry.name;
        if (entry.isDirectory()) {
          stack.push(full);
        } else if (entry.isFile() && isComic(entry.name)) {
          try {
            const st = await stat(full);
            yield {
              path: full,
              size: st.size,
              mtimeMs: Math.trunc(st.mtimeMs),
            };
          } catch {
            health.unreadable++;
          }
        }
      }
    } catch {
      health.unreadable++;
    }
  }
}

const chunk = <A>(items: ReadonlyArray<A>, size: number): A[][] => {
  const out: A[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
};

const titleOf = (path: string) =>
  (path.split(/[\\/]/).pop() ?? path).replace(/\.[^.]+$/, '');

export class Scanner extends Effect.Service<Scanner>()('library/Scanner', {
  effect: Effect.gen(function* () {
    const db = yield* Db;

    // Manual, periodic and per-root scans queue up instead of racing each other.
    const lock = yield* Effect.makeSemaphore(1);

    const state = yield* SubscriptionRef.make<ScanState>({
      active: 0,
      root: null,
      found: 0,
      version: 0,
    });

    // Marks the wrapped work as queued/running, and always un-marks it, even
    // on failure or interruption.
    const tracked = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
      Effect.acquireUseRelease(
        SubscriptionRef.update(state, (s) => ({ ...s, active: s.active + 1 })),
        () => effect,
        () =>
          SubscriptionRef.update(state, (s) =>
            s.active > 1
              ? { ...s, active: s.active - 1 }
              : { ...s, active: 0, root: null, found: 0 },
          ),
      );

    // Writes a batch of books plus any folder rows they need, in ONE
    // transaction. `seenFolders` is per scan and root, so a folder shared by
    // thousands of books is only written once. A file watcher can call this
    // with a single file and a fresh Set.
    const upsertBatch = (
      rootPath: string,
      found: ReadonlyArray<Found>,
      seenAt: number,
      seenFolders: Set<string>,
    ) => {
      const located = found.map((f) => ({ f, ...relOf(rootPath, f.path) }));

      const bookRows = located.map(({ f, dir, name }) => ({
        path: f.path,
        title: titleOf(f.path),
        size: f.size,
        mtimeMs: f.mtimeMs,
        seenAt,
        rootPath,
        dirKey: normalizeKey(dir),
        sortKey: naturalSortKey(name),
      }));
      const folderRows = folderRowsFor(
        rootPath,
        located.map((l) => l.dir),
        seenAt,
        seenFolders,
      );

      return db
        .query(async (orm) => {
          const booksQuery = orm
            .insert(books)
            .values(bookRows)
            .onConflictDoUpdate({
              target: books.path,
              // `title` is deliberately NOT updated here: it is only set when a
              // row is first inserted. Later scans must not overwrite a title
              // that came from metadata or an edit. Same for coverKey/addedAt.
              set: {
                size: sql`excluded.size`,
                mtimeMs: sql`excluded.mtime_ms`,
                seenAt: sql`excluded.seen_at`,
                rootPath: sql`excluded.root_path`,
                dirKey: sql`excluded.dir_key`,
                sortKey: sql`excluded.sort_key`,
              },
            });

          // 500 rows x 7 columns stays well under SQLite's variable limit.
          const folderQueries = chunk(folderRows, 500).map((rows) =>
            orm
              .insert(folders)
              .values(rows)
              .onConflictDoUpdate({
                target: [folders.rootPath, folders.relPath],
                set: {
                  dirKey: sql`excluded.dir_key`,
                  parentKey: sql`excluded.parent_key`,
                  name: sql`excluded.name`,
                  sortKey: sql`excluded.sort_key`,
                  seenAt: sql`excluded.seen_at`,
                },
              }),
          );

          // batch() runs every statement in one implicit transaction and one
          // round trip: books and their folders land together or not at all.
          await orm.batch([booksQuery, ...folderQueries]);
        })
        .pipe(Effect.as(found.length));
    };

    // Deletes books and folders under `rootPath` that this scan did not touch.
    // Books are matched by path prefix, not rootPath, so rows from before the
    // library columns existed (rootPath and seenAt still null) are cleaned up too.
    const prune = (rootPath: string, startedAt: number) => {
      const sep =
        rootPath.includes('\\') && !rootPath.includes('/') ? '\\' : '/';
      const prefix = rootPath.replace(/[\\/]+$/, '') + sep;
      // substr() counts code points, JS length counts UTF-16 units.
      const prefixLen = [...prefix].length;

      return db.query(async (orm) => {
        const [deletedBooks] = await orm.batch([
          orm
            .delete(books)
            .where(
              and(
                sql`substr(${books.path}, 1, ${prefixLen}) = ${prefix}`,
                or(isNull(books.seenAt), lt(books.seenAt, startedAt)),
              ),
            )
            .returning({ id: books.id }),
          orm
            .delete(folders)
            .where(
              and(
                sql`${folders.rootPath} = ${rootPath}`,
                lt(folders.seenAt, startedAt),
              ),
            ),
        ]);
        return deletedBooks.length;
      });
    };

    const checkRoot = (root: string) =>
      Effect.tryPromise({
        try: () => stat(root),
        catch: (e) =>
          new RootUnavailable({
            root,
            message: e instanceof Error ? e.message : String(e),
          }),
      }).pipe(
        Effect.flatMap((st) =>
          st.isDirectory()
            ? Effect.void
            : Effect.fail(
                new RootUnavailable({ root, message: 'not a directory' }),
              ),
        ),
      );

    const scanUnlocked = (root: string) =>
      Effect.gen(function* () {
        const rootPath = trimRoot(root);
        // A missing or unmounted root must fail loudly: an empty walk would
        // otherwise look like "everything was deleted".
        yield* checkRoot(rootPath || root);

        const startedAt = Date.now();
        const health: Health = { unreadable: 0 };
        const seenFolders = new Set<string>();
        yield* SubscriptionRef.update(state, (s) => ({
          ...s,
          root: rootPath,
          found: 0,
        }));

        const upserted = yield* Stream.fromAsyncIterable(
          walk(rootPath, health),
          (cause) => new WalkError({ root: rootPath, cause }),
        ).pipe(
          Stream.grouped(100),
          Stream.mapEffect((group) =>
            upsertBatch(
              rootPath,
              Chunk.toReadonlyArray(group),
              startedAt,
              seenFolders,
            ).pipe(
              Effect.tap((n) =>
                SubscriptionRef.update(state, (s) => ({
                  ...s,
                  found: s.found + n,
                })),
              ),
            ),
          ),
          Stream.runFold(0, (total, n) => total + n),
        );

        // Never prune on an empty result (an empty mount point looks exactly
        // like a library that was emptied) or on an incomplete walk (files
        // under a directory we couldn't read were not seen, not deleted).
        let removed = 0;
        if (upserted > 0 && health.unreadable === 0) {
          removed = yield* prune(rootPath, startedAt);
        } else if (health.unreadable > 0) {
          yield* Effect.logWarning(
            `scan of ${rootPath} was incomplete (${health.unreadable} unreadable entries); skipped pruning`,
          );
        }

        yield* SubscriptionRef.update(state, (s) => ({
          ...s,
          version: s.version + 1,
        }));
        return { upserted, removed } satisfies ScanSummary;
      });

    const scan = (root: string) =>
      tracked(lock.withPermits(1)(scanUnlocked(root)));

    // Scans the given roots one after another. One unreachable root doesn't
    // stop the others. A root nested inside another is skipped, since the outer
    // scan already covers it and a file must belong to exactly one root.
    const scanAll = (roots: ReadonlyArray<string>) =>
      tracked(
        Effect.forEach(outermostRoots(roots), (root) =>
          scan(root).pipe(
            Effect.catchAll((e) =>
              Effect.logWarning(`scan failed for ${root}`, e).pipe(
                Effect.as({ upserted: 0, removed: 0 } satisfies ScanSummary),
              ),
            ),
          ),
        ).pipe(
          Effect.map((summaries) =>
            summaries.reduce<ScanSummary>(
              (a, s) => ({
                upserted: a.upserted + s.upserted,
                removed: a.removed + s.removed,
              }),
              { upserted: 0, removed: 0 },
            ),
          ),
        ),
      );

    // Runs once immediately, then waits `every` after each scan finishes, so
    // runs can never overlap. `roots` is re-evaluated every cycle, so changes
    // to your saved roots are picked up without restarting the loop. A failed
    // cycle is logged and the loop carries on.
    const autoScan = (
      roots: Effect.Effect<ReadonlyArray<string>, unknown>,
      every: Duration.DurationInput,
    ) =>
      roots.pipe(
        Effect.flatMap(scanAll),
        Effect.tap(Effect.log),
        Effect.catchAll((e) => Effect.logWarning('auto scan failed', e)),
        Effect.repeat(Schedule.spaced(every)),
        Effect.asVoid,
      );

    const bumpVersion = SubscriptionRef.update(state, (s) => ({
      ...s,
      version: s.version + 1,
    }));

    return { scan, scanAll, autoScan, bumpVersion, state } as const;
  }),
}) {}
