import { expect, it } from 'vitest';
import { portableTemplateJson } from '../../src/content/portableJson.js';

it.each([{ text: '\u0000' }, { '\u0000': 'text' }, { text: '\ud800' }, { '\udfff': 'text' }])(
    'rejects text that native JSONB cannot retain: %j',
    (value) => {
        expect(portableTemplateJson(value)).toBe(false);
    },
);
it.each([{ '😀': 'Unicode 😀' }, { text: 'line one\nline two\t' }])(
    'preserves valid Unicode and authored whitespace: %j',
    (value) => {
        expect(portableTemplateJson(value)).toBe(true);
    },
);
