import { describe, expect, it } from 'vitest';
import { validInlineMarkup, validContentUrl } from '@signalsafe/content-editor-react/inlineMarkup';
describe('strict imported inline markup', () => {
    it.each([
        'Plain text &lt; escaped markup',
        '<strong>Strong <em>and emphasized</em></strong><br><wbr/>',
        '<a href="mailto:person@example.com" target="_blank" rel="noopener noreferrer">Email</a>',
        '<q cite="https://example.com/source" lang="en" dir="ltr">Quotation</q>',
        '<time datetime="2026-11-18">Today</time><abbr title="A > B">Term</abbr>',
        '<bdi>Isolated</bdi><bdo dir="rtl">Right to left</bdo><sub>2</sub><sup>3</sup>',
    ])('retains supported markup: %s', (value) => expect(validInlineMarkup(value)).toBe(true));
    it.each([
        '<script>alert(1)</script>',
        '<img src="/image.png">',
        '<p>Block</p>',
        '<strong>Unclosed',
        '<b><i>Misnested</b></i>',
        '<strong/>',
        '<!--comment-->',
        '<!DOCTYPE html>',
        '<?instruction?>',
        '<span style="color:red">Styled</span>',
        '<span title="a" TITLE="b">Duplicate</span>',
        '<span hidden>Valueless</span>',
        '<a href="javascript:alert(1)">Unsafe</a>',
        '<a href="java&#x73;cript:alert(1)">Encoded</a>',
        '<a href="https://@example.com/">Credentials</a>',
        '<a href="//example.com">Network</a>',
        '<a href="/ok" onclick="alert(1)">Event</a>',
        '<a href="/a"><a href="/b">Nested</a></a>',
        '<a href="/a" target="parent">Target</a>',
        '<a href="/a" rel="opener">Relationship</a>',
        '<span dir="sideways">Direction</span>',
        'Unescaped < comparison',
        '<span title="unfinished <b>nested</b>',
        '<strong>closed</strong>< malformed <em>later</em>',
        '</strong trailing>',
    ])('rejects malformed or unsupported source: %s', (value) =>
        expect(validInlineMarkup(value)).toBe(false),
    );
    it('rejects long malformed tag sequences without searching every opening delimiter', () => {
        expect(validInlineMarkup('<'.repeat(100_000))).toBe(false);
        expect(validInlineMarkup('<span title="' + '<'.repeat(100_000))).toBe(false);
    });
    it('rejects every ASCII control in a URL without rejecting non-ASCII characters', () => {
        for (let codePoint = 0; codePoint < 32; codePoint += 1)
            expect(validContentUrl(`/before${String.fromCodePoint(codePoint)}after`)).toBe(false);
        expect(validContentUrl(`/before${String.fromCodePoint(127)}after`)).toBe(false);
        for (const character of [
            'é',
            '中',
            '😀',
            String.fromCharCode(0xd800),
            String.fromCharCode(0xdfff),
        ])
            expect(validContentUrl(`/before${character}after`)).toBe(true);
    });
    it.each(['https://example.com/path', '/local/path', '#fragment'])(
        'accepts portable URL %s',
        (value) => expect(validContentUrl(value)).toBe(true),
    );
    it.each([
        'http:example.com',
        'https://user:pass@example.com',
        '//example.com',
        '/bad\\path',
        '/bad path',
        '/bad\u0000path',
        'data:text/html,content',
    ])('rejects unsafe URL %s', (value) => expect(validContentUrl(value)).toBe(false));
});
