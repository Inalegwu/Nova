import { useRouter } from '@tanstack/react-router';
import moment from 'moment';

type Props = {
  issue: Partial<Issue>;
};

export default function Issue({ issue }: Props) {
  const nav = useRouter();
  return (
    <div
      onClick={() =>
        nav.navigate({
          to: '/read/$issueId',
          params: {
            issueId: issue.id!,
          },
        })
      }
      style={{ width: 241.5, height: 390 }}
      className='flex flex-col items-start gap-1 mb-10'
    >
      {issue.thumbnailUrl ? (
        <img
          src={issue.thumbnailUrl}
          loading='lazy'
          decoding='async'
          alt={issue.issueTitle}
          className='w-full h-full rounded-2xl hover:shadow-xl cursor-pointer border active:scale-[0.99] transition corner-squircle'
        />
      ) : (
        <div className='w-full h-full border hover:shadow-lg overflow-hidden rounded-2xl transition active:scale-[0.99] flex flex-col items-start justify-end corner-squircle cursor-pointer p-3 bg-panel' />
      )}
      <div className='flex flex-col items-start justify-center w-full'>
        <span className='font-medium line-clamp-1 text-sm'>
          {issue.issueTitle}
        </span>
        <div className='flex items-center justify-between'>
          <div className='flex items-center justify-between gap-1'>
            <span className='text-xs font-medium text-muted'>
              {moment(issue.dateUpdated).fromNow()}
            </span>
          </div>
          {/* TODO: show root path */}
        </div>
      </div>
    </div>
  );
}
