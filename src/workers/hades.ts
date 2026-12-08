import { NodeContext, NodeRuntime } from '@effect/platform-node';
import { Array, Duration, Effect, Layer, pipe } from 'effect';
import { Browse } from '@/shared/core/browse';
import { DbLive } from '@/shared/core/db';
import { db } from '@/shared/core/library';
import { Scanner } from '@/shared/core/scanner';
import { useGlobalState, useLibraryState } from '@/web/state/global';

// ---------- Program ----------

const program = Effect.gen(function* () {
  const scanner = yield* Scanner;
  const sourceDir =
    useGlobalState.getState().sourceDirectory ?? process.env.source_dir!;
  const roots = pipe(
    useLibraryState.getState().roots,
    Array.fromIterable,
    (d) => d.map((r) => r.root),
  );

  yield* scanner.autoScan(
    Effect.succeed([...roots, sourceDir!]),
    Duration.seconds(60),
  );
});

const MainLayer = Layer.mergeAll(
  Scanner.Default,
  Browse.Default,
  NodeContext.layer,
).pipe(Layer.provide(DbLive(db)));

program.pipe(Effect.provide(MainLayer), Effect.scoped, NodeRuntime.runMain);
