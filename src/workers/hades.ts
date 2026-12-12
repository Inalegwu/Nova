import { parentPort } from 'node:worker_threads';
import { NodeContext, NodeRuntime } from '@effect/platform-node';
import { Duration, Effect, Layer, Schedule } from 'effect';
import { Browse } from '@/shared/core/browse';
import { Covers } from '@/shared/core/covers';
import { DbLive } from '@/shared/core/db';
import { db } from '@/shared/core/library';
import { Roots } from '@/shared/core/roots';
import { Scanner } from '@/shared/core/scanner';

// ---------- Program ----------

const program = Effect.gen(function* () {
  const scanner = yield* Scanner;
  const roots = yield* Roots;
  const covers = yield* Covers;

  const cycle = Effect.gen(function* () {
    const paths = yield* roots.listPaths();
    const summary = yield* scanner.scanAll(paths);
    const generated = yield* covers.generateMissing();

    if (summary.upserted > 0 || summary.removed > 0 || generated > 0) {
      parentPort?.postMessage({ type: 'library-updated' });
    }
  }).pipe(Effect.catchAll((e) => Effect.logWarning('auto scan failed', e)));

  yield* cycle.pipe(Effect.repeat(Schedule.spaced(Duration.seconds(60))));
});

const MainLayer = Layer.mergeAll(
  Scanner.Default,
  Browse.Default,
  Roots.Default,
  Covers.Default,
  NodeContext.layer,
).pipe(Layer.provide(DbLive(db)));

program.pipe(Effect.provide(MainLayer), Effect.scoped, NodeRuntime.runMain);
