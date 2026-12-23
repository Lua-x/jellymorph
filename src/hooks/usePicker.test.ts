import { describe, expect, it } from 'vitest';
import { takeTurns } from './usePicker';

const titles = (...ids: string[]) => ids.map((id) => ({ id }));
const ids = (list: { id: string }[]) => list.map((title) => title.id).join(' ');

describe('takeTurns', () => {
  it('gives every library its share, however large the others are', () => {
    expect(ids(takeTurns([titles('a1', 'a2', 'a3', 'a4'), titles('b1', 'b2', 'b3')], 4))).toBe(
      'a1 b1 a2 b2',
    );
  });

  it('fills up from the others when a library runs out of titles', () => {
    expect(ids(takeTurns([titles('a1', 'a2', 'a3', 'a4'), titles('b1'), []], 4))).toBe(
      'a1 b1 a2 a3',
    );
  });

  it('lists a title once when two libraries share it', () => {
    expect(ids(takeTurns([titles('x', 'a'), titles('x', 'b')], 4))).toBe('x a b');
  });
});
