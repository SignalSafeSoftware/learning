// @vitest-environment node
import { expect, it } from 'vitest';
import { keyedPreviewText } from '../../src/scenarios/previewTextKeys.js';

it('preserves repeated and delimiter-containing text without key collisions', () => {
    const values = ['same', 'same', '4:same:0', '', '', 'same'];
    const entries = keyedPreviewText(values);
    expect(entries.map((entry) => entry.text)).toEqual(values);
    expect(new Set(entries.map((entry) => entry.key)).size).toBe(values.length);
});

it('retains identities when distinct text entries are reordered', () => {
    const before = keyedPreviewText(['first', 'second', 'third']);
    const after = keyedPreviewText(['third', 'first', 'second']);
    expect(new Map(after.map((entry) => [entry.text, entry.key]))).toEqual(
        new Map(before.map((entry) => [entry.text, entry.key])),
    );
});

it('returns no entries for empty feedback', () => {
    expect(keyedPreviewText([])).toEqual([]);
});
