import { doseCells } from '@/lib/dose-cells';

type Pop = { index: number; nonce: number } | null;

// One cell per dose due today, like a blister strip: a sealed cell is a dose still
// to take, an empty one has been taken. The cell that was just popped squashes
// briefly. Decorative: the text beside it says the same thing.
export default function DoseStrip({
  total,
  taken,
  pop,
}: {
  total: number;
  taken: number;
  pop: Pop;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" aria-hidden="true">
      {doseCells(total, taken).map((toTake, i) => {
        const popNonce = pop && pop.index === i ? pop.nonce : null;
        return (
          <span
            // A fresh key restarts the animation if the same cell is popped again.
            key={popNonce !== null ? `${i}-${popNonce}` : i}
            className={`size-5 rounded-full border motion-safe:transition-colors ${
              toTake ? 'bg-foil border-ink/20' : 'border-dashed border-ink/25'
            } ${popNonce !== null && !toTake ? 'cell-pop' : ''}`}
          />
        );
      })}
    </div>
  );
}