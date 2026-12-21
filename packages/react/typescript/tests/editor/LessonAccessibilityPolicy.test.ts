import { requiredFixture } from './requiredFixture.js';
import { afterEach, expect, it, vi } from 'vitest';
import { lessonAccessibilityIssues } from '../../src/lessons/editor/accessibilityIssues.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';

afterEach(() => vi.unstubAllGlobals());
it('reports rendered heading, image and keyboard-link problems once per component without modifying source', () => {
    const document = createSlideDocument();
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    requiredFixture(document.content[slide.id], 'document.content[slide.id]').content = [
        { type: 'Heading', props: { id: 'empty', text: '', level: 3 } },
        {
            type: 'Paragraph',
            props: {
                id: 'body',
                text: '# Top\n\n### Skipped\n\n![](/image) ![](/another)\n\n[ ](/link) [ ](/another-link) [go](#)',
            },
        },
    ];
    const original = JSON.stringify(document);
    const issues = lessonAccessibilityIssues(document);
    expect(issues.map((issue) => issue.title)).toEqual([
        'Accessibility · Empty heading',
        'Accessibility · Heading order',
        'Accessibility · Image description',
        'Accessibility · Link name',
        'Accessibility · Keyboard link',
    ]);
    expect(issues.find((issue) => issue.title.endsWith('Heading order'))?.field).toBe('Text');
    expect(JSON.stringify(document)).toBe(original);
});
it('allows first-level/subsequent headings and descriptive linked images while reporting a high starting level', () => {
    const document = createSlideDocument();
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    requiredFixture(document.content[slide.id], 'document.content[slide.id]').content = [
        {
            type: 'Image',
            props: {
                id: 'ignored-image',
                src: '',
                alt: '',
                caption: '',
                size: 'full',
                alignment: 'center',
            },
        },
        { type: 'Heading', props: { id: 'high', text: 'High heading', level: 4 } },
        {
            type: 'Paragraph',
            props: {
                id: 'body',
                text: '# Main\n\n## Section\n\n[![Descriptive image](/image)](/safe)',
            },
        },
    ];
    const issues = lessonAccessibilityIssues(document);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
        blockId: 'high',
        field: 'Heading level',
        title: 'Accessibility · Heading order',
    });
    expect(issues[0]?.message).toContain('starts at Heading 4');
    delete document.content[slide.id];
    expect(lessonAccessibilityIssues(document)).toEqual([]);
});
it('supports a server environment without a browser DOM', () => {
    const document = createSlideDocument();
    vi.stubGlobal('window', undefined);
    expect(lessonAccessibilityIssues(document)).toEqual([]);
});

it('detects an empty rendered HTML heading and safely inspects an unfinished optional button label', () => {
    const document = createSlideDocument();
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    requiredFixture(document.content[slide.id], 'document.content[slide.id]').content = [
        { type: 'Paragraph', props: { id: 'html', text: '<h2></h2>' } },
        { type: 'Button', props: { id: 'unfinished', text: undefined } },
    ];
    expect(lessonAccessibilityIssues(document)).toMatchObject([
        { title: 'Accessibility · Empty heading', blockId: 'html' },
    ]);
});
