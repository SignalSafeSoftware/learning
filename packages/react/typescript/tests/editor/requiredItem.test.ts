// @vitest-environment node
import { expect, it } from 'vitest';
import { requiredItem } from '../../src/lessons/editor/requiredItem.js';
it('retains the selected identity and rejects missing indices', () => {
    const item = { id: 'selected' };
    expect(requiredItem([item], 0)).toBe(item);
    expect(() => requiredItem([], 0)).toThrow(RangeError);
});
