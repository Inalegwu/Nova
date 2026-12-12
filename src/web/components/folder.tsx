import { type CSSProperties, memo, useState } from 'react';
import { getBookCoverUrl } from '@/shared/utils';

type Props = {
  card: FolderCard;
  onOpen?: () => void;
};

const CARD_SIZE = { width: 241.5, height: 390 };

const MIN_LAYERS = 2;
const MAX_LAYERS = 3;
const TILT = [0, 1.2, -1.6];

// How much narrower each sheet behind the front one is.
const SHRINK = 0.06;

// Whole class strings, so Tailwind's scanner can see them.
const SHEET =
  'absolute inset-0 origin-top overflow-hidden rounded-2xl border bg-panel corner-squircle transition-[transform,box-shadow] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none';
const FRONT = 'group-hover:shadow-xl';
// Only the top strip of a back sheet is ever visible. Clipping the rest stops
// its rotated lower corners poking out past the front cover.
const BACK = '[clip-path:inset(-24px_-24px_55%_-24px)]';

// --dy is how far each sheet rises above the one in front, and --k scales that
// (and the tilt) up on hover or keyboard focus. The back sheets rise into the
// gap above the card (the row's mb-10), so the front cover lines up exactly
// with a <Book> cover next to it.
const ROOT =
  'group flex flex-col items-start gap-1 mb-10 cursor-pointer [--dy:8px] [--k:1] hover:[--k:1.5] focus-visible:[--k:1.5] focus-visible:rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(color:--ink) [contain:layout_style]';

const sheetStyle = (d: number): CSSProperties => ({
  transform: `translateY(calc(${d} * var(--dy) * var(--k) * -1)) rotate(calc(${TILT[d]}deg * var(--k))) scale(${1 - d * SHRINK})`,
});

const FolderStack = memo(function FolderStack({ card, onOpen }: Props) {
  const covers = card.covers ?? [];
  const layers = Math.min(MAX_LAYERS, Math.max(MIN_LAYERS, covers.length));
  // Back to front, so the DOM order is also the paint order.
  const depths = Array.from({ length: layers }, (_, i) => layers - 1 - i);
  const [loadedSrcs, setLoadedSrcs] = useState<Record<number, string>>({});
  const [failedSrcs, setFailedSrcs] = useState<Record<string, true>>({});

  const count = card.bookCount === 1 ? '1 comic' : `${card.bookCount} comics`;

  return (
    <div onClick={onOpen} style={CARD_SIZE} className={ROOT}>
      <span
        aria-hidden='true'
        className='relative w-full shrink-0 aspect-2/3 transition-transform group-active:scale-[0.99] motion-reduce:transition-none'
      >
        {depths.map((d) => {
          const cover = covers[d];
          const src = cover
            ? (loadedSrcs[cover.id] ??
              getBookCoverUrl(cover.id, cover.coverKey))
            : null;
          const showImg = src !== null && !failedSrcs[src];

          return (
            <span
              key={d}
              className={`${SHEET} ${d === 0 ? FRONT : BACK}`}
              style={sheetStyle(d)}
            >
              {showImg && (
                <img
                  src={src}
                  alt=''
                  loading='lazy'
                  decoding='async'
                  draggable={false}
                  onLoad={() => {
                    if (!cover) return;
                    setLoadedSrcs((prev) =>
                      prev[cover.id] === src
                        ? prev
                        : { ...prev, [cover.id]: src },
                    );
                  }}
                  onError={() =>
                    setFailedSrcs((prev) =>
                      prev[src] ? prev : { ...prev, [src]: true },
                    )
                  }
                  className='block size-full object-cover'
                />
              )}
              {d > 0 && (
                <span
                  aria-hidden='true'
                  className={`pointer-events-none absolute inset-0 ${d === 1 ? 'bg-black/10' : 'bg-black/20'}`}
                />
              )}
            </span>
          );
        })}
      </span>
      <div className='flex flex-col items-start justify-center w-full'>
        <span className='font-medium line-clamp-1 text-sm'>{card.name}</span>
        <div className='flex items-center gap-1'>
          <span className='text-dim text-xs font-medium'>{count}</span>
          {card.sources > 1 && (
            <span className='text-xs font-medium text-muted'>
              {card.sources} sources
            </span>
          )}
        </div>
      </div>
    </div>
  );
});

export default FolderStack;
