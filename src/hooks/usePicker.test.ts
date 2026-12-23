import { afterEach, describe, expect, it, vi } from 'vitest';
import { drawTitles } from './usePicker';

/** A library as the server answers: its first titles in random order and how many it has. */
const library = (total: number, ...ids: string[]) => ({ total, items: ids.map((id) => ({ id })) });
const ids = (list: { id: string }[]) => list.map((title) => title.id);

describe('drawTitles', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('gives every title the same chance, so a library counts by its size', () => {
    const libraries = [library(3, 'a'), library(1, 'b')];
    const random = vi.spyOn(Math, 'random');
    random.mockReturnValue(0.74);
    expect(ids(drawTitles(libraries, 1))).toEqual(['a']);
    random.mockReturnValue(0.76);
    expect(ids(drawTitles(libraries, 1))).toEqual(['b']);
  });

  it('puts every title on the wheel when there are fewer than it can show', () => {
    const drawn = ids(drawTitles([library(2, 'a1', 'a2'), library(0), library(1, 'b1')], 12));
    expect(drawn.sort()).toEqual(['a1', 'a2', 'b1']);
  });

  it('stops at the size of the wheel', () => {
    expect(
      drawTitles([library(900, 'a1', 'a2', 'a3'), library(5, 'b1', 'b2', 'b3')], 3),
    ).toHaveLength(3);
  });

  it('lists a title once when two libraries share it', () => {
    const drawn = ids(drawTitles([library(2, 'x', 'a'), library(2, 'x', 'b')], 12));
    expect(drawn.sort()).toEqual(['a', 'b', 'x']);
  });
});
