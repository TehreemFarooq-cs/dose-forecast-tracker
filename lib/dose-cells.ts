export const MAX_DOSE_CELLS = 24;

// One entry per dose due today: true = still to take, false = already taken.
// A fractional schedule (like 1.5 a day) rounds up to a whole cell.
export function doseCells(dosesPerDay: number, taken: number): boolean[] {
  const total = Math.max(0, Math.min(Math.ceil(dosesPerDay), MAX_DOSE_CELLS));
  const done = Math.max(0, Math.floor(taken));
  return Array.from({ length: total }, (_, i) => i >= done);
}