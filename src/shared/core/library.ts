import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { Layer, ManagedRuntime, pipe } from 'effect';
import * as schema from '../schema';
import { Browse } from './browse';
import { Covers } from './covers';
import { DbLive } from './db';
import { Roots } from './roots';
import { Scanner } from './scanner';

const dbUrl = process.env.db_url
  ? `file:${process.env.db_url}`
  : 'file:nova.db';

export const db = pipe(
  createClient({
    url: dbUrl,
  }),
  (client) => drizzle(client, { schema }),
);

export const libraryRT = ManagedRuntime.make(
  Layer.mergeAll(
    Scanner.Default,
    Browse.Default,
    Roots.Default,
    Covers.Default,
  ).pipe(Layer.provide(DbLive(db))),
);

export const migrateDb = () => migrate(db, { migrationsFolder: 'drizzle' });
migrateDb();
