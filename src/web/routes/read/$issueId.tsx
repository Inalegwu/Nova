import { useReaderState } from '@state';
import { createFileRoute } from '@tanstack/react-router';
import { useCallback, useState } from 'react';
import { Skeleton, Spinner, Ticker } from '@/web/components';
import {
  useComicFolder,
  useComicPage,
  useKeyPress,
  usePreloadPages,
  useWindow,
} from '@/web/hooks';

export const Route = createFileRoute('/read/$issueId')({
  component: RouteComponent,
});

function RouteComponent() {
  const { issueId } = Route.useParams();

  const [expanded, setExpanded] = useState(true);

  const readerDirection = useReaderState((s) => s.direction);
  const setReaderDirection = useReaderState((s) => s.setReaderDirection);

  const { pageCount, status: folderStatus } = useComicFolder(issueId);
  const [pageIndex, setPageIndex] = useState(0);

  const { containerRef, canvasRef, status, error, zoomTo } = useComicPage(
    pageIndex,
    issueId,
  );

  usePreloadPages(pageIndex, [4, 3, -4], issueId, pageCount);

  const goForward = useCallback(() => {
    if (pageIndex < pageCount) {
      setPageIndex((idx) => idx + 1);
    }
  }, [pageIndex, pageCount]);

  const goBack = useCallback(() => {
    if (pageIndex !== 0) {
      setPageIndex((idx) => idx - 1);
    }
  }, [pageIndex]);

  useKeyPress((e) => {
    if (e.keyCode === 93) {
      goForward();
    } else if (e.keyCode === 91) {
      goBack();
    }
  });

  useWindow('scroll', (e) => {
    console.log(e);
  });

  if (status === 'error')
    throw new Error(error?._tag, {
      cause: error?.cause,
    });

  if (folderStatus !== 'loaded') {
    return (
      <div className='w-full h-full flex items-center justify-center'>
        <Spinner size={50} />
      </div>
    );
  }

  return (
    <div className='relative w-full'>
      <div
        ref={containerRef}
        style={{
          cursor: 'grab',
          touchAction: 'none',
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          display: 'block',
        }}
      >
        {status === 'loading' && (
          <Skeleton className='w-3/6 h-full mx-auto bg-neutral-900/20' />
        )}
        <canvas
          ref={canvasRef}
          style={{ width: '100%', height: '100%', display: 'block' }}
          onDoubleClick={() => zoomTo(1)}
        />
      </div>
      <div className='absolute z-30 bottom-0 left-0 w-full p-2 items-center justify-center'>
        <Ticker
          borderColor='#262626'
          height={20}
          tickCount={300}
          progress={(pageIndex / pageCount) * 100}
        />
      </div>
    </div>
  );
}
