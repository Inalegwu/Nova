import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { Effect, Layer, ManagedRuntime, pipe } from 'effect';
import * as schema from '../schema';
import { Browse } from './browse';
import { DbLive } from './db';
import { Scanner } from './scanner';

export const db = pipe(
  createClient({
    url: 'file:nova.db',
  }),
  (client) => drizzle(client, { schema }),
);

export const libraryRT = ManagedRuntime.make(
  Layer.mergeAll(Scanner.Default, Browse.Default).pipe(
    Layer.provide(DbLive(db)),
  ),
);

Effect.runPromise(
  Effect.tryPromise(async () => migrate(db, { migrationsFolder: 'drizzle' })),
);
