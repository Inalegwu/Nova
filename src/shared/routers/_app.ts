import path from 'node:path';
import { dialog } from 'electron';
import { publicProcedure, router } from '@/trpc';
import pkg from '../../../package.json';
import { libraryRouter } from './library';
import { windowRouter } from './window';

export const appRouter = router({
  version: publicProcedure.query(async () => {
    return pkg.version;
  }),
  window: windowRouter,
  library: libraryRouter,
  pickSourceDirectory: publicProcedure.mutation(async () => {
    const _ = await dialog.showOpenDialog({
      properties: ['openDirectory', 'dontAddToRecent'],
    });

    if (_.canceled) {
      return {
        path: null,
      };
    }

    return {
      path: _.filePaths[0],
      name: path.basename(_.filePaths[0]),
    };
  }),
});

export type AppRouter = typeof appRouter;
