import { expect, it } from 'vitest';
import { portableTemplateJson } from '../../src/content/portableJson.js';

const loneHighSurrogate = String.fromCharCode(0xd800);
const loneLowSurrogate = String.fromCharCode(0xdfff);

it('retains the exact isolated UTF-16 code units in invalid JSON fixtures', () => {
    expect(loneHighSurrogate).toHaveLength(1);
    expect(loneHighSurrogate.charCodeAt(0)).toBe(0xd800);
    expect(loneLowSurrogate).toHaveLength(1);
    expect(loneLowSurrogate.charCodeAt(0)).toBe(0xdfff);
});

it.each([
    { text: '\u0000' },
    { '\u0000': 'text' },
    { text: loneHighSurrogate },
    { [loneLowSurrogate]: 'text' },
])('rejects text that native JSONB cannot retain: %j', (value) => {
    expect(portableTemplateJson(value)).toBe(false);
});
it.each([{ '😀': 'Unicode 😀' }, { text: 'line one\nline two\t' }])(
    'preserves valid Unicode and authored whitespace: %j',
    (value) => {
        expect(portableTemplateJson(value)).toBe(true);
    },
);
