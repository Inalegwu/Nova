import { Cause, Effect, Exit, Fiber, Stream } from 'effect';

/**
 * Bridges an Effect Stream to an async generator, for tRPC subscriptions:
 *
 *   state: t.procedure.subscription(async function* ({ signal }) {
 *     const changes = await runtime.runPromise(Effect.map(Scanner, (s) => s.state.changes));
 *     yield* observe(changes, signal);
 *   }),
 *
 * Why not `Stream.toAsyncIterable`? Closing that iterator while a `next()` is
 * still waiting leaves the waiting call hanging forever, and a generator
 * parked on it can't finish. An idle subscription being cancelled is exactly
 * that situation, so this version races the stream against the abort signal.
 *
 * Only the latest unread value is kept. That is what you want for state
 * snapshots (a slow consumer skips ahead instead of replaying history), but do
 * not use it for streams where every element matters.
 *
 * The stream must not need any services (R = never).
 */
export async function* observe<A>(
  stream: Stream.Stream<A>,
  signal?: AbortSignal,
): AsyncGenerator<A, void, undefined> {
  let latest: { value: A } | undefined;
  let finished = false;
  let failure: unknown;
  let wake: (() => void) | undefined;

  const notify = () => {
    const w = wake;
    wake = undefined;
    w?.();
  };

  const fiber = Effect.runFork(
    Stream.runForEach(stream, (value) =>
      Effect.sync(() => {
        latest = { value };
        notify();
      }),
    ).pipe(
      Effect.onExit((exit) =>
        Effect.sync(() => {
          if (Exit.isFailure(exit) && !Cause.isInterruptedOnly(exit.cause)) {
            failure = Cause.squash(exit.cause);
          }
          finished = true;
          notify();
        }),
      ),
    ),
  );

  const stop = () => {
    void Effect.runPromise(Fiber.interrupt(fiber));
  };

  if (signal?.aborted) stop();
  else signal?.addEventListener('abort', stop, { once: true });

  try {
    for (;;) {
      if (latest) {
        const { value } = latest;
        latest = undefined;
        yield value;
        continue;
      }
      if (finished || signal?.aborted) break;
      await new Promise<void>((resolve) => {
        wake = resolve;
      });
    }
    if (failure !== undefined) throw failure;
  } finally {
    signal?.removeEventListener('abort', stop);
    stop();
  }
}