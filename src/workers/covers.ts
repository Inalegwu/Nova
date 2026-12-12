import { parentPort } from 'node:worker_threads';
import { Effect, Layer, ManagedRuntime } from 'effect';
import { Covers } from '@/shared/core/covers';
import { DbLive } from '@/shared/core/db';
import { db } from '@/shared/core/library';

type CoverRequest = {
  reqId: number;
  kind: 'book' | 'key';
  value: string;
};

const runtime = ManagedRuntime.make(
  Covers.Default.pipe(Layer.provide(DbLive(db))),
);

parentPort?.on('message', async (msg: CoverRequest) => {
  try {
    let filePath: string | null = null;
    if (msg.kind === 'book') {
      const bookId = Number(msg.value);
      if (Number.isInteger(bookId) && bookId > 0) {
        filePath = await runtime.runPromise(
          Effect.flatMap(Covers, (c) => c.ensureForBookId(bookId)),
        );
      }
    } else if (msg.kind === 'key') {
      filePath = await runtime.runPromise(
        Effect.flatMap(Covers, (c) => c.ensureForKey(msg.value)),
      );
    }
    parentPort?.postMessage({ reqId: msg.reqId, filePath });
  } catch (err) {
    console.warn('cover worker request failed:', err);
    parentPort?.postMessage({ reqId: msg.reqId, filePath: null });
  }
});
