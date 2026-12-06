import { Spinner } from '@components';
import { createFileRoute } from '@tanstack/react-router';
import React, { memo, Suspense, useState } from 'react';
import t from '@/shared/config';
import { useTimeout } from '../hooks';

const Issue = React.lazy(() => import('@/web/components/issue'));
const Collection = React.lazy(() => import('@/web/components/collection'));

export const Route = createFileRoute('/')({
  component: memo(Component),
});

function Component() {
  const [enabled, setEnabled] = useState(false);

  const { data } = t.library.getLibrary.useQuery(undefined, {
    enabled: enabled,
  });

  const { mutate: add } = t.issue.addIssue.useMutation();

  useTimeout(() => setEnabled(true), 500);

  if (data?.collections.length === 0 && data?.issues.length === 0) {
    return (
      <div className='w-full h-full flex gap-5 flex-col items-center justify-center'>
        <h1 className='text-readout font-medium text-center'>
          An empty Library is a sad sight
        </h1>
        <button
          onClick={() => add()}
          className='border rounded-2xl px-4 py-1 shadow text-ui flex items-center justify-center'
        >
          <span>Add Books</span>
        </button>
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className='w-full h-full flex items-center justify-center'>
          <Spinner size={40} />
        </div>
      }
    >
      <div className='w-full h-full flex p-3 gap-3 flex-wrap overflow-y-scroll pb-20'>
        {data?.collections?.map((folder) => (
          <Collection card={folder} />
        ))}
        {data?.issues?.map((book) => (
          <Issue issue={book} key={book.id} />
        ))}
      </div>
    </Suspense>
  );
}
