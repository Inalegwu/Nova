import { useVirtualizer } from '@tanstack/react-virtual';
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type * as S from '@/shared/schema';
import Book from './book';
import FolderStack from './folder';

type GridItem =
  | { kind: 'folder'; key: string; folder: FolderCard }
  | { kind: 'book'; key: string; book: S.Book };

type Props = {
  folders: ReadonlyArray<FolderCard>;
  books: ReadonlyArray<S.Book>;
};

const CARD_WIDTH = 241.5;
const GAP = 12;
const PADDING_X = 24;
const ROW_HEIGHT = 430;

const computeColumns = (width: number) =>
  Math.max(1, Math.floor((width - PADDING_X + GAP) / (CARD_WIDTH + GAP)));

const LibraryGrid = memo(function LibraryGrid({ folders, books }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(4);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const update = () => {
      const next = computeColumns(el.clientWidth);
      setColumns((prev) => (prev === next ? prev : next));
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const rows = useMemo(() => {
    const items: GridItem[] = [
      ...folders.map(
        (folder): GridItem => ({
          kind: 'folder',
          key: `f:${folder.dirKey}`,
          folder,
        }),
      ),
      ...books.map(
        (book): GridItem => ({
          kind: 'book',
          key: `b:${book.id}`,
          book,
        }),
      ),
    ];

    const chunked: GridItem[][] = [];
    for (let i = 0; i < items.length; i += columns) {
      chunked.push(items.slice(i, i + columns));
    }
    return chunked;
  }, [folders, books, columns]);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 2,
    paddingStart: 28,
    paddingEnd: 80,
    getItemKey: (index) => rows[index]?.[0]?.key ?? index,
  });

  return (
    <div ref={scrollRef} className='w-full h-full overflow-y-scroll'>
      <div
        style={{
          height: virtualizer.getTotalSize(),
          position: 'relative',
          width: '100%',
        }}
      >
        {virtualizer.getVirtualItems().map((virtualRow) => {
          const row = rows[virtualRow.index];
          if (!row) return null;

          return (
            <div
              key={virtualRow.key}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: virtualRow.size,
                transform: `translateY(${virtualRow.start}px)`,
              }}
              className='flex gap-3 px-3'
            >
              {row.map((item) =>
                item.kind === 'folder' ? (
                  <FolderStack card={item.folder} key={item.key} />
                ) : (
                  <Book book={item.book} key={item.key} />
                ),
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
});

export default LibraryGrid;
