import { Spinner } from '@components';
import { createFileRoute } from '@tanstack/react-router';
import React, { memo, Suspense, useState } from 'react';
import t from '@/shared/config';
import { useTimeout } from '../hooks';

const Book = React.lazy(() => import('@/web/components/book'));
const Folder = React.lazy(() => import('@/web/components/folder'));

export const Route = createFileRoute('/')({
  component: memo(Component),
});

function Component() {
  const [enabled, setEnabled] = useState(false);

  const { data } = t.library.contents.useQuery(
    { scope: { kind: 'all' }, dirKey: '' },
    {
      enabled,
    },
  );

  useTimeout(() => setEnabled(true), 500);

  const totalCount = (data?.books.length ?? 0) + (data?.folders.length ?? 0);

  console.log({ totalCount });

  return (
    <Suspense
      fallback={
        <div className='w-full h-full flex items-center justify-center'>
          <Spinner size={40} />
        </div>
      }
    >
      <div className='w-full h-full flex p-3 gap-3 flex-wrap overflow-y-scroll pb-20 pt-7'>
        {data?.folders?.map((folder) => (
          <Folder card={folder} key={folder.dirKey} />
        ))}
        {data?.books?.map((book) => (
          <Book book={book} key={book.id} />
        ))}
      </div>
    </Suspense>
  );
}
