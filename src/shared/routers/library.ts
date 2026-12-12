import { Effect } from 'effect';
import z from 'zod';
import { publicProcedure, router } from '@/trpc';
import { Browse } from '../core/browse';
import { libraryRT } from '../core/library';
import { observe } from '../core/observe';
import { Roots } from '../core/roots';
import { Scanner } from '../core/scanner';

const scopeSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('all'),
  }),
  z.object({
    kind: z.literal('root'),
    rootPath: z.string(),
  }),
]);

export const libraryRouter = router({
  contents: publicProcedure
    .input(z.object({ scope: scopeSchema, dirKey: z.string() }))
    .query(({ input }) =>
      libraryRT.runPromise(
        Effect.flatMap(Browse, (b) => b.contents(input.scope, input.dirKey)),
      ),
    ),
  scan: publicProcedure
    .input(z.object({ root: z.string() }))
    .mutation(({ input }) =>
      libraryRT.runPromise(Effect.flatMap(Scanner, (s) => s.scan(input.root))),
    ),
  syncRoots: publicProcedure
    .input(
      z.object({
        roots: z.array(
          z.object({
            name: z.string(),
            root: z.string(),
          }),
        ),
      }),
    )
    .mutation(async ({ input }) => {
      const { added, removed } = await libraryRT.runPromise(
        Effect.flatMap(Roots, (r) => r.sync(input.roots)),
      );

      if (added.length > 0) {
        libraryRT.runFork(Effect.flatMap(Scanner, (s) => s.scanAll(added)));
      }

      return { added, removed };
    }),
  state: publicProcedure.subscription(async function* ({ signal }) {
    const changes = await libraryRT.runPromise(
      Effect.map(Scanner, (s) => s.state.changes),
    );
    yield* observe(changes, signal);
  }),
});
