import { NodeContext, NodeRuntime } from '@effect/platform-node';
import { Duration, Effect, Layer } from 'effect';
import { Browse } from '@/shared/core/browse';
import { DbLive } from '@/shared/core/db';
import { db } from '@/shared/core/library';
import { Roots } from '@/shared/core/roots';
import { Scanner } from '@/shared/core/scanner';

// ---------- Program ----------

const program = Effect.gen(function* () {
  const scanner = yield* Scanner;
  const roots = yield* Roots;

  yield* scanner.autoScan(roots.listPaths(), Duration.seconds(60));
});

const MainLayer = Layer.mergeAll(
  Scanner.Default,
  Browse.Default,
  Roots.Default,
  NodeContext.layer,
).pipe(Layer.provide(DbLive(db)));

program.pipe(Effect.provide(MainLayer), Effect.scoped, NodeRuntime.runMain);
