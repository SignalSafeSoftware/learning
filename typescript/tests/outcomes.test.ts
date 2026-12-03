import { expect, it } from 'vitest';
import {
    DEFAULT_OUTCOMES,
    outcomeAppearance,
    validateOutcomes,
    resolveOutcomeColor,
} from '../src/content/outcomes.js';
it('validates and orders portable catalog definitions and derives readable badge colors', () => {
    const values = validateOutcomes([...DEFAULT_OUTCOMES].reverse());
    expect(values.map((row) => row.key)).toEqual(['safe', 'at_risk', 'compromised']);
    expect(outcomeAppearance(values).safe).toMatchObject({
        label: 'Safe',
        color: '#198754',
        textColor: '#ffffff',
    });
    expect(
        outcomeAppearance([{ key: 'white', name: 'White', color: '#ffffff', position: 0 }]).white
            ?.textColor,
    ).toBe('#000000');
    expect(
        validateOutcomes([
            { key: 'z', name: 'Z', color: '#000000', position: 0 },
            { key: 'a', name: 'A', color: '#000000', position: 0 },
        ])[0]?.key,
    ).toBe('a');
    expect(
        outcomeAppearance([{ key: 'red', name: 'Red', color: '#ff0000', position: 0 }]).red
            ?.textColor,
    ).toBe('#000000');
    expect(() => validateOutcomes([DEFAULT_OUTCOMES[0], DEFAULT_OUTCOMES[0]])).toThrow('unique');
    expect(() =>
        validateOutcomes([{ key: 'safe', name: 'Safe', color: 'red', position: 0 }]),
    ).toThrow();
});

it('resolves Bootstrap names, host theme overrides and short hex values', () => {
    expect(resolveOutcomeColor('success')).toBe('#198754');
    expect(resolveOutcomeColor('success', { success: '#93c54b' })).toBe('#93c54b');
    expect(resolveOutcomeColor('#abc')).toBe('#aabbcc');
    expect(resolveOutcomeColor('#aabbcc')).toBe('#aabbcc');
});

it('honors explicit text color while keeping automatic contrast as the default', () => {
    const base = { key: 'review', name: 'Review', color: '#123456', position: 0 };
    expect(outcomeAppearance([{ ...base, text_color: '#abc' }]).review?.textColor).toBe('#aabbcc');
    expect(
        outcomeAppearance([{ ...base, text_color: 'light' }], { light: '#fafafa' }).review
            ?.textColor,
    ).toBe('#fafafa');
    expect(outcomeAppearance([{ ...base, text_color: null }]).review?.textColor).toBe('#ffffff');
});
