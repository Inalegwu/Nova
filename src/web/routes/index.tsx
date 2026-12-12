import { createFileRoute } from '@tanstack/react-router';
import { memo } from 'react';
import t from '@/shared/config';
import LibraryGrid from '@/web/components/library-grid';

export const Route = createFileRoute('/')({
  component: memo(Component),
});

function Component() {
  const { data } = t.library.contents.useQuery({
    scope: { kind: 'all' },
    dirKey: '',
  });

  return (
    <LibraryGrid folders={data?.folders ?? []} books={data?.books ?? []} />
  );
}
