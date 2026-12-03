import { describe, it, expect } from 'vitest';
import { doseCells, MAX_DOSE_CELLS } from './dose-cells';

describe('doseCells', () => {
  it('has one cell per dose due, with taken doses first', () => {
    expect(doseCells(3, 1)).toEqual([false, true, true]);
  });

  it('shows every cell as taken once the day is done, even with extra doses', () => {
    expect(doseCells(3, 3)).toEqual([false, false, false]);
    expect(doseCells(3, 5)).toEqual([false, false, false]);
  });

  it('rounds a fractional schedule up', () => {
    expect(doseCells(1.5, 0)).toEqual([true, true]);
  });

  it('has no cells for as-needed medications', () => {
    expect(doseCells(0, 0)).toEqual([]);
  });

  it('caps the number of cells', () => {
    expect(doseCells(30, 0)).toHaveLength(MAX_DOSE_CELLS);
  });
});