import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

const normalizeRootPath = (p: string) => p.replace(/[\\/]+$/, '');

const readLegacySourceDir = (): Library | null => {
  try {
    const raw = localStorage.getItem('global__state');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      state?: { sourceDirectory?: unknown };
    };
    const dir = parsed?.state?.sourceDirectory;
    if (typeof dir !== 'string' || !dir.trim()) return null;
    const normalized = normalizeRootPath(dir);
    const name = normalized.split(/[\\/]/).pop() || 'Library';
    return { root: normalized, name };
  } catch {
    return null;
  }
};

export const useLibraryState = create<LibraryState>()(
  persist(
    (set) => ({
      roots: [],
      addRoot: (name, dir) =>
        set((prev) => {
          const normalized = normalizeRootPath(dir);
          if (
            prev.roots.some((v) => normalizeRootPath(v.root) === normalized)
          ) {
            return prev;
          }
          return {
            ...prev,
            roots: [...prev.roots, { root: normalized, name }],
          };
        }),
      removeRoot: (dir) =>
        set((prev) => {
          const normalized = normalizeRootPath(dir);
          return {
            ...prev,
            roots: prev.roots.filter(
              (v) => normalizeRootPath(v.root) !== normalized,
            ),
          };
        }),
    }),
    {
      name: 'library',
      storage: createJSONStorage(() => localStorage),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        // Guard against legacy `Set` serialization (`{}`) from earlier versions.
        if (!Array.isArray(state.roots)) {
          state.roots = [];
        }
        if (state.roots.length === 0) {
          const legacy = readLegacySourceDir();
          if (legacy) {
            state.roots = [legacy];
          }
        }
      },
    },
  ),
);

export const useGlobalState = create<GlobalState>()(
  persist(
    (set) => ({
      appId: null,
      colorMode: 'light',
      firstLaunch: true,
      lastOpenedTab: 'issues',
      toggleColorMode: () =>
        set((state) => ({
          ...state,
          colorMode: state.colorMode === 'dark' ? 'light' : 'dark',
        })),
      updateFirstLaunch: () =>
        set((state) => ({ ...state, firstLaunch: false })),
      setAppId: (id) => set((state) => ({ ...state, appId: id })),
      clearAppId: () => set((state) => ({ ...state, appId: null })),
      setLastOpenedTab: (tab) =>
        set((state) => ({ ...state, lastOpenedTab: tab })),
    }),
    {
      name: 'global__state',
      storage: createJSONStorage(() => localStorage),
    },
  ),
);

export const useReaderState = create<ReaderState>()(
  persist(
    (set) => ({
      direction: 'horizontal',
      setReaderDirection: (dir) =>
        set((state) => ({ ...state, direction: dir })),
      toggleReaderDirection: () =>
        set((state) => ({
          ...state,
          direction:
            state.direction === 'horizontal' ? 'vertical' : 'horizontal',
        })),
    }),
    {
      name: 'reader__state',
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
