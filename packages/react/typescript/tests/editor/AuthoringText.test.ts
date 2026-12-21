// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { stripHtmlTags, stripMarkdownLinks } from '@signalsafe/content-editor-react/authoringText';
import { blockText } from '@signalsafe/content-editor-react/authoringActions';
import { narrationTimingWarnings } from '@signalsafe/slide-editor-react/narration';

describe('authoring plain text', () => {
    it.each([
        ['<b>Read</b> [this](https://example.test)', 'Read this'],
        ['![image](photo.png) and [link](target)', 'image and link'],
        ['[outer [inner](target)', 'outer [inner'],
        ['[wrong] then [right](target)', '[wrong] then right'],
        ['[missing](target', '[missing](target'],
        ['<missing', '<missing'],
        ['<<nested> text', ' text'],
        ['<b>[label</b>](url)', 'label'],
        ['!![image]()', '!image'],
    ])('preserves text extraction for %j', (source, expected) => {
        expect(stripMarkdownLinks(stripHtmlTags(source))).toBe(expected);
    });

    it('matches the previous delimiter semantics across malformed and nested input', () => {
        const alphabet = ['<', '>', '[', ']', '(', ')', '!', 'x'];
        let inputs = [''];
        for (let length = 0; length < 6; length += 1) {
            for (const value of inputs) {
                expect(stripHtmlTags(value)).toBe(value.split(/<[^>]*>/g).join(''));
                expect(stripMarkdownLinks(value)).toBe(
                    value.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1'),
                );
            }
            inputs = inputs.flatMap((prefix) => alphabet.map((suffix) => prefix + suffix));
        }
    });

    it('handles long unmatched delimiter sequences without repeated suffix scans', () => {
        const brackets = '['.repeat(100_000) + '] not a link';
        const tags = '<'.repeat(100_000) + 'not a tag';
        expect(stripMarkdownLinks(brackets)).toBe(brackets);
        expect(stripHtmlTags(tags)).toBe(tags);
    });

    it('preserves authoring labels and narration word counts', () => {
        const text = '<strong>Read</strong> [these two words](https://example.test)';
        expect(blockText(text)).toBe('Read these two words');
        expect(narrationTimingWarnings([{ id: 'intro', atMs: 0, text }], 1600)).toEqual([]);
        expect(narrationTimingWarnings([{ id: 'intro', atMs: 0, text }], 1599)).toHaveLength(1);
    });
});
