import { describe, expect, it } from 'vitest';
import {
    isCodeFenceLine,
    isEmptyMarkdownHeading,
    isH1MarkdownLine,
    isMarkdownHeadingWithTrailingSpace,
    isNumericRunId,
    isSafeLessonId,
    lineHasTrailingWhitespace,
    parseBulletListItem,
    parseClosedDynamicBlock,
    parseInlineMarkdown,
    parseMarkdownHeading,
    parseOrderedListItem,
    parseQuotedAttributes,
    startsDynamicBlockLine,
    stripHtmlTags,
} from '../src/markdown.js';

describe('stripHtmlTags', () => {
    it('removes tags and keeps text', () => {
        expect(stripHtmlTags('<p>Hello <b>world</b></p>')).toBe('Hello world');
    });

    it('drops unclosed tags without throwing', () => {
        expect(stripHtmlTags('Hello <b>world')).toBe('Hello world');
    });
});

describe('parseQuotedAttributes', () => {
    it('returns only allowed keys', () => {
        const attrs = parseQuotedAttributes(
            'id="cp_1" secret="x" question="Ready?"',
            new Set(['id', 'question']),
        );
        expect(attrs).toEqual({ id: 'cp_1', question: 'Ready?' });
    });

    it('skips malformed tokens and continues', () => {
        const attrs = parseQuotedAttributes('bad token id="ok"', new Set(['id']));
        expect(attrs).toEqual({ id: 'ok' });
    });

    it('parses multiple allowed attributes in order', () => {
        const attrs = parseQuotedAttributes(
            'channel="email" run_id="42" label="Launch"',
            new Set(['channel', 'run_id', 'label']),
        );
        expect(attrs).toEqual({ channel: 'email', run_id: '42', label: 'Launch' });
    });

    it('skips keys without a quoted value', () => {
        const attrs = parseQuotedAttributes('id=unquoted id="ok"', new Set(['id']));
        expect(attrs).toEqual({ id: 'ok' });
    });

    it('trims values inside quotes', () => {
        const attrs = parseQuotedAttributes('label="  spaced  "', new Set(['label']));
        expect(attrs).toEqual({ label: 'spaced' });
    });

    it('returns empty object for only spaces or non-key starts', () => {
        expect(parseQuotedAttributes('   ', new Set(['id']))).toEqual({});
        expect(parseQuotedAttributes('"id"="x"', new Set(['id']))).toEqual({});
    });
});

describe('isSafeLessonId', () => {
    it('accepts alphanumeric, dash, and underscore', () => {
        expect(isSafeLessonId('scenario_1')).toBe(true);
        expect(isSafeLessonId('cp-2')).toBe(true);
    });

    it('rejects empty and invalid characters', () => {
        expect(isSafeLessonId('')).toBe(false);
        expect(isSafeLessonId('bad id')).toBe(false);
        expect(isSafeLessonId('dot.name')).toBe(false);
    });
});

describe('dynamic block parsing', () => {
    it('parses closed blocks with normalized type', () => {
        expect(parseClosedDynamicBlock(':::CHECKPOINT id="a" :::')).toEqual({
            type: 'checkpoint',
            attrsRaw: 'id="a"',
        });
    });

    it('returns null when closing marker is missing', () => {
        expect(parseClosedDynamicBlock(':::checkpoint id="a"')).toBeNull();
    });

    it('detects lines that start a block', () => {
        expect(startsDynamicBlockLine(':::checkpoint id="x"')).toBe(true);
        expect(startsDynamicBlockLine('plain text')).toBe(false);
        expect(startsDynamicBlockLine(':::   ')).toBe(false);
    });

    it('returns null for invalid closed block type section', () => {
        expect(parseClosedDynamicBlock(':::   checkpoint id="x" :::')).toEqual({
            type: 'checkpoint',
            attrsRaw: 'id="x"',
        });
        expect(parseClosedDynamicBlock('::: !!! :::')).toBeNull();
        expect(parseClosedDynamicBlock('not a block')).toBeNull();
    });

    it('covers leading-space scan path for closed blocks', () => {
        const originalTrim = String.prototype.trim;
        try {
            String.prototype.trim = function trimIdentity() {
                return String(this);
            };
            expect(parseClosedDynamicBlock(':::   checkpoint id="x" :::')).toEqual({
                type: 'checkpoint',
                attrsRaw: 'id="x" ',
            });
        } finally {
            String.prototype.trim = originalTrim;
        }
    });
});

describe('isNumericRunId', () => {
    it('accepts digits only', () => {
        expect(isNumericRunId('42')).toBe(true);
    });

    it('rejects non-numeric values', () => {
        expect(isNumericRunId('')).toBe(false);
        expect(isNumericRunId('42a')).toBe(false);
    });
});

describe('markdown structure helpers', () => {
    it('parses h1–h3 headings', () => {
        expect(parseMarkdownHeading('# Title')).toEqual({ level: 1, text: 'Title' });
        expect(parseMarkdownHeading('## Sub')).toEqual({ level: 2, text: 'Sub' });
        expect(parseMarkdownHeading('### Subsub')).toEqual({ level: 3, text: 'Subsub' });
        expect(parseMarkdownHeading('#### Not a heading')).toBeNull();
    });

    it('detects empty and h1 lines for lint', () => {
        expect(isEmptyMarkdownHeading('## ')).toBe(true);
        expect(isH1MarkdownLine('# Title')).toBe(true);
        expect(isH1MarkdownLine('## Not h1')).toBe(false);
        expect(isMarkdownHeadingWithTrailingSpace('## Title ')).toBe(true);
        expect(isMarkdownHeadingWithTrailingSpace('plain')).toBe(false);
    });

    it('parses bullet and ordered list lines', () => {
        expect(parseBulletListItem('  - item')).toBe('item');
        expect(parseBulletListItem('* other')).toBe('other');
        expect(parseBulletListItem('plain')).toBeNull();
        expect(parseOrderedListItem('  2. second')).toEqual({ num: 2, text: 'second' });
        expect(parseOrderedListItem('not a list')).toBeNull();
    });

    it('detects code fence and trailing whitespace lines', () => {
        expect(isCodeFenceLine('```')).toBe(true);
        expect(isCodeFenceLine('```   ')).toBe(true);
        expect(isCodeFenceLine('```typescript')).toBe(false);
        expect(lineHasTrailingWhitespace('trailing ')).toBe(true);
        expect(lineHasTrailingWhitespace('trailing\t')).toBe(true);
        expect(lineHasTrailingWhitespace('clean')).toBe(false);
        expect(lineHasTrailingWhitespace('')).toBe(false);
    });
});

describe('parseInlineMarkdown', () => {
    it('parses code, http(s) links, and text', () => {
        const segments = parseInlineMarkdown('See [docs](https://example.com) and `x`.');
        expect(segments).toEqual([
            { type: 'text', value: 'See ' },
            { type: 'link', text: 'docs', url: 'https://example.com' },
            { type: 'text', value: ' and ' },
            { type: 'code', value: 'x' },
            { type: 'text', value: '.' },
        ]);
    });

    it('strips disallowed link schemes', () => {
        const segments = parseInlineMarkdown('[evil](javascript:alert(1))');
        expect(segments[0]).toEqual({ type: 'link', text: 'evil', url: '' });
        expect(segments.some((s) => s.type === 'text')).toBe(true);
    });

    it('parses multi-backtick inline code', () => {
        const segments = parseInlineMarkdown('Use ``code with ` inside`` here');
        expect(segments.some((s) => s.type === 'code' && s.value === 'code with ` inside')).toBe(
            true,
        );
    });

    it('allows http links', () => {
        const segments = parseInlineMarkdown('[x](http://example.com)');
        expect(segments[0]).toEqual({ type: 'link', text: 'x', url: 'http://example.com' });
    });

    it('falls back to text for malformed links and code spans', () => {
        expect(parseInlineMarkdown('[x]oops')).toEqual([{ type: 'text', value: '[x]oops' }]);
        expect(parseInlineMarkdown('[x](https://x')).toEqual([
            { type: 'text', value: '[x](https://x' },
        ]);
        expect(parseInlineMarkdown('`unterminated')).toEqual([
            { type: 'text', value: '`unterminated' },
        ]);
    });
});
