import { useRouter } from '@tanstack/react-router';
import type { CSSProperties } from 'react';

type Props = {
  card: Partial<Collection> & {
    issues: Array<Partial<Issue>>;
  };
};

const CARD_SIZE = { width: 241.5, height: 390 };

const MIN_LAYERS = 2;
const MAX_LAYERS = 3;
const TILT = [0, 1.2, -1.6];

// How much narrower, and how much darker, each sheet behind the front one is.
const SHRINK = 0.06;
const DIM = 0.1;

// Whole class strings, so Tailwind's scanner can see them.
const SHEET =
  'absolute inset-0 origin-top overflow-hidden rounded-2xl border bg-panel corner-squircle transition duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none';
const FRONT = 'group-hover:shadow-xl';
// Only the top strip of a back sheet is ever visible. Clipping the rest stops
// its rotated lower corners poking out past the front cover.
const BACK = '[clip-path:inset(-24px_-24px_55%_-24px)]';

// --dy is how far each sheet rises above the one in front, and --k scales that
// (and the tilt) up on hover or keyboard focus. The back sheets rise into the
// gap above the card (the row's mb-10), so the front cover lines up exactly
// with a <Book> cover next to it.
const ROOT =
  'group flex flex-col items-start gap-1 mb-10 cursor-pointer [--dy:8px] [--k:1] hover:[--k:1.5] focus-visible:[--k:1.5] focus-visible:rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(color:--ink)';

const sheetStyle = (d: number): CSSProperties => ({
  transform: `translateY(calc(${d} * var(--dy) * var(--k) * -1)) rotate(calc(${TILT[d]}deg * var(--k))) scale(${1 - d * SHRINK})`,
  filter: `brightness(${1 - d * DIM})`,
});

export default function FolderStack({ card }: Props) {
  const nav = useRouter();
  const covers = card.issues.map((issue) => issue.thumbnailUrl ?? '');
  const layers = Math.min(MAX_LAYERS, Math.max(MIN_LAYERS, covers.length));
  // Back to front, so the DOM order is also the paint order.
  const depths = Array.from({ length: layers }, (_, i) => layers - 1 - i);

  console.log({ covers });

  const count =
    card.issues.length === 1 ? '1 comic' : `${card.issues.length} comics`;

  return (
    <div
      onClick={() =>
        nav.navigate({
          to: '/$collectionId',
          params: {
            collectionId: card.id!,
          },
        })
      }
      style={CARD_SIZE}
      className={ROOT}
    >
      <span
        aria-hidden='true'
        className='relative w-full shrink-0 aspect-2/3 transition group-active:scale-[0.99] motion-reduce:transition-none'
      >
        {depths.map((d) => (
          <span
            key={d}
            className={`${SHEET} ${d === 0 ? FRONT : BACK}`}
            style={sheetStyle(d)}
          >
            {covers[d] && (
              <img
                src={covers[d]}
                alt=''
                loading='lazy'
                decoding='async'
                draggable={false}
                className='block size-full object-cover'
              />
            )}
          </span>
        ))}
      </span>
      <div className='flex flex-col items-start justify-center w-full'>
        <span className='font-medium line-clamp-1 text-sm'>
          {card.collectionName}
        </span>
        <div className='flex items-center gap-1'>
          <span className='text-dim text-xs font-medium'>{count}</span>
        </div>
      </div>
    </div>
  );
}
