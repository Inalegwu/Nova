import t from '@/shared/config';
import useInterval from './useInterval';

export const useAutoScan = (roots: ReadonlyArray<string>) => {
  const queryClient = t.useUtils();
  const { mutate: scan } = t.library.scan.useMutation({
    onSuccess: (_) => {
      console.log(_);
      queryClient.library.contents.invalidate();
    },
  });

  useInterval(() => {
    for (const root of roots) {
      console.log(root);
      // TODO: watch this, might cause hanging
      scan({ root });
    }
  }, 5000);
};
