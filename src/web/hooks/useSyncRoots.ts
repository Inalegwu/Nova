import { useEffect, useRef, useState } from 'react';
import t from '@/shared/config';
import { useLibraryState } from '@/web/state/global';

/**
 * Syncs hydrated Zustand library roots to the main process (SQLite) on startup
 * and whenever the user adds or removes a root folder.
 */
export function useSyncRoots() {
  const utils = t.useUtils();
  const roots = useLibraryState((s) => s.roots);
  const [hydrated, setHydrated] = useState(() =>
    useLibraryState.persist.hasHydrated(),
  );
  const lastSyncedRef = useRef<string | null>(null);

  const { mutate: syncRoots } = t.library.syncRoots.useMutation({
    onSuccess: () => {
      utils.library.contents.invalidate();
    },
  });

  useEffect(() => {
    if (useLibraryState.persist.hasHydrated()) {
      setHydrated(true);
    }
    return useLibraryState.persist.onFinishHydration(() => {
      setHydrated(true);
    });
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const key = JSON.stringify(roots);
    if (lastSyncedRef.current === key) return;
    lastSyncedRef.current = key;
    syncRoots({ roots });
  }, [hydrated, roots, syncRoots]);
}
