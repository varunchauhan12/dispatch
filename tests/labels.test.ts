import { describe, expect, it } from 'vitest';
import { MAX_LABELS, normalizeLabels } from '../src/domain/labels.ts';

describe('task labels', () => {
  it('lowercases and trims labels', () => {
    expect(normalizeLabels([' Bug ', 'Needs-Design'])).toEqual(['bug', 'needs-design']);
  });

  it('removes duplicates while keeping the first occurrence order', () => {
    expect(normalizeLabels(['ui', 'bug', 'UI'])).toEqual(['ui', 'bug']);
  });

  it('defaults to no labels', () => {
    expect(normalizeLabels(undefined)).toEqual([]);
  });

  it('rejects labels with spaces, leading dashes, symbols or more than 24 characters', () => {
    for (const label of ['has space', '-leading-dash', '', 'x'.repeat(25), 'emoji🙂']) {
      expect(() => normalizeLabels([label]), label).toThrow(expect.objectContaining({ code: 'invalid_labels', status: 400 }));
    }
    expect(normalizeLabels(['x'.repeat(24)])).toHaveLength(1);
  });

  it(`allows at most ${MAX_LABELS} distinct labels`, () => {
    expect(normalizeLabels(['a', 'b', 'c', 'd', 'e'])).toHaveLength(5);
    expect(() => normalizeLabels(['a', 'b', 'c', 'd', 'e', 'f'])).toThrow(/at most 5/);
  });

  it('rejects non-array and non-string input', () => {
    expect(() => normalizeLabels('bug')).toThrow(/array/);
    expect(() => normalizeLabels([42])).toThrow(/strings/);
  });
});
