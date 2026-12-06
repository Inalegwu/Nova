import { publicProcedure, router } from '@/trpc';

export const windowRouter = router({
  closeWindow: publicProcedure.mutation(async ({ ctx }) => {
    if (!ctx.window) return;

    ctx.window.close();
  }),
  minimize: publicProcedure.mutation(async ({ ctx }) => {
    if (!ctx.window) return;
    ctx.window.minimize();
  }),
  maximize: publicProcedure.mutation(({ ctx }) => {
    if (!ctx.window) return;
    const isMaximized = ctx.window.isFullScreen();

    if (isMaximized) {
      ctx.window.setFullScreen(false);
    } else {
      ctx.window.setFullScreen(true);
    }
  }),
  fullscreen: publicProcedure.mutation(({ ctx }) => {
    if (!ctx.window) return;
    const isFullscreen = ctx.window.isFullScreen();
    if (isFullscreen) {
      ctx.window.setFullScreen(false);
    } else {
      ctx.window.setFullScreen(true);
    }
  }),
});
