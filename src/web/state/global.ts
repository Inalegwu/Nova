import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const useLibraryState = create<LibraryState>()(
  persist(
    (set) => ({
      roots: new Set(),
      addRoot: (name, dir) =>
        set((prev) => ({
          ...prev,
          roots: prev.roots.add({ root: dir, name }),
        })),
      removeRoot: (dir) =>
        set((prev) => ({
          ...prev,
          roots: new Set<Library>([
            ...prev.roots.values().filter((v) => v.root !== dir),
          ]),
        })),
    }),
    { name: 'library', storage: createJSONStorage(() => localStorage) },
  ),
);

export const useGlobalState = create<GlobalState>()(
  persist(
    (set) => ({
      appId: null,
      colorMode: 'light',
      firstLaunch: true,
      lastOpenedTab: 'issues',
      sourceDirectory: null,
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
      setSourceDir: (dir) =>
        set((state) => ({ ...state, sourceDirectory: dir })),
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
