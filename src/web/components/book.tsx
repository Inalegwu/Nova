import moment from 'moment';
import { memo, useState } from 'react';
import type * as S from '@/shared/schema';
import { formatBytes, getBookCoverUrl } from '@/shared/utils';

type Props = {
  book: S.Book;
};

const Book = memo(function Book({ book }: Props) {
  const identity = `${book.id}:${book.mtimeMs}`;
  const candidateSrc = getBookCoverUrl(book.id, book.coverKey);
  const [loaded, setLoaded] = useState<{
    identity: string;
    src: string;
  } | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const src =
    loaded && loaded.identity === identity ? loaded.src : candidateSrc;
  const showCover = failedSrc !== src;

  return (
    <div
      style={{ width: 241.5, height: 390 }}
      className='flex flex-col items-start gap-1 mb-10 [contain:layout_style_paint]'
    >
      <div className='w-full shrink-0 aspect-2/3 overflow-hidden rounded-2xl border bg-panel hover:shadow-xl cursor-pointer active:scale-[0.99] transition-[transform,box-shadow] corner-squircle'>
        {showCover && (
          <img
            src={src}
            loading='lazy'
            decoding='async'
            draggable={false}
            alt={book.title}
            onLoad={() => setLoaded({ identity, src })}
            onError={() => setFailedSrc(src)}
            className='block size-full object-cover'
          />
        )}
      </div>
      <div className='flex flex-col items-start justify-center w-full'>
        <span className='font-medium line-clamp-1 text-sm'>{book.title}</span>
        <div className='flex items-center justify-between'>
          <div className='flex items-center justify-between gap-2'>
            <span className='text-dim text-xs font-medium'>
              {formatBytes(book.size)}
            </span>
            <span className='text-xs font-medium text-muted'>
              {moment(book.addedAt).fromNow()}
            </span>
          </div>
          {/* TODO: show root path */}
        </div>
      </div>
    </div>
  );
});

export default Book;
