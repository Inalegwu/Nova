import moment from 'moment';
import type * as S from '@/shared/schema';
import { formatBytes } from '@/shared/utils';

type Props = {
  book: S.Book;
};

export default function Book({ book }: Props) {
  return (
    <div
      style={{ width: 241.5, height: 390 }}
      className='flex flex-col items-start gap-1 mb-10'
    >
      {book.coverKey ? (
        <img
          src={book.coverKey}
          loading='lazy'
          decoding='async'
          alt={book.title}
          className='w-full h-full rounded-2xl hover:shadow-xl cursor-pointer border active:scale-[0.99] transition corner-squircle'
        />
      ) : (
        <div className='w-full h-full border hover:shadow-lg overflow-hidden rounded-2xl transition active:scale-[0.99] flex flex-col items-start justify-end corner-squircle cursor-pointer p-3 bg-panel' />
      )}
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
}
