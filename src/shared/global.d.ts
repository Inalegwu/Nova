declare global {
  type Direction = 'horizontal' | 'vertical';

  type Tabs = 'issues' | 'collections';

  type Library = {
    name: string;
    root: string;
  };

  export type LibraryState = {
    roots: Library[];
    addRoot: (name: string, dir: string) => void;
    removeRoot: (dir: string) => void;
  };

  export type GlobalState = {
    colorMode: 'dark' | 'light';
    firstLaunch: boolean;
    appId: string | null;
    lastOpenedTab: Tabs;
    toggleColorMode: () => void;
    updateFirstLaunch: () => void;
    setAppId: (id: string) => void;
    clearAppId: () => void;
    setLastOpenedTab: (tab: Tabs) => void;
  };

  export type ReaderState = {
    direction: Direction;
    toggleReaderDirection: () => void;
    setReaderDirection: (direction: Direction) => void;
  };

  // Pure types shared by the main process and the renderer. No imports, so it is
  // safe to import from either side.

  /** "all" merges every root; "root" shows a single root on its own. */
  export type Scope = { kind: 'all' } | { kind: 'root'; rootPath: string };

  export type Crumb = { dirKey: string; name: string };

  /**
   * A book whose cover represents a folder. Resolve it with whatever you use to
   * show a Book's cover; the library code never looks at cover data itself.
   */
  export type CardCover = { id: number; path: string; coverKey: string | null };

  export type FolderCard = {
    dirKey: string;
    name: string;
    /** How many roots contribute to this folder (always 1 in a root view). */
    sources: number;
    /** Comics anywhere beneath the folder, subfolders included. */
    bookCount: number;
    /**
     * Up to three books from the folder's subtree, front of the stack first
     * (sub-folder order, then natural file order). Present whether or not those
     * books have a stored cover.
     */
    covers: CardCover[];
  };

  export type ScanSummary = { upserted: number; removed: number };

  /**
   * `active` counts scans that are queued or running, so it stays above zero
   * between roots. `root` and `found` describe the scan running now. `version`
   * increases every time a root finishes scanning: watch it to refresh queries.
   */
  export type ScanState = {
    active: number;
    root: string | null;
    found: number;
    version: number;
  };
}

export {};
