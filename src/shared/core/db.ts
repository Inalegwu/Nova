import type { LibSQLDatabase } from 'drizzle-orm/libsql';
import { Context, Data, Effect, Layer } from 'effect';

export class DbError extends Data.TaggedError('DbError')<{
  cause: unknown;
  message: string;
}> {}

const describe = (cause: unknown) => {
  // Drizzle wraps SQLite errors in a "Failed query" error; the real reason is
  // on its cause.
  const inner =
    cause instanceof Error && cause.cause instanceof Error
      ? cause.cause
      : cause;
  return inner instanceof Error ? inner.message : String(inner);
};

// Any schema: your own db handle is typed against your schema, and this
// subsystem only needs the query builder.
export type Orm = LibSQLDatabase<any>;

export type DbShape = {
  readonly orm: Orm;
  /** Runs a drizzle call. A thrown error becomes a tagged DbError. */
  readonly query: <A>(
    f: (orm: Orm) => A | Promise<A>,
  ) => Effect.Effect<A, DbError>;
};

/**
 * The library services read and write through this. Provide it with your
 * existing drizzle instance:
 *
 *   const LibraryLive = Layer.mergeAll(Scanner.Default, Browse.Default).pipe(
 *     Layer.provide(DbLive(db)),
 *   );
 */
export class Db extends Context.Tag('library/Db')<Db, DbShape>() {}

export const makeDb = (orm: Orm): DbShape => ({
  orm,
  query: (f) =>
    Effect.tryPromise({
      try: async () => f(orm),
      catch: (cause) => new DbError({ cause, message: describe(cause) }),
    }),
});

export const DbLive = (orm: Orm) => Layer.succeed(Db, makeDb(orm));
