import { renderToStaticMarkup } from 'react-dom/server';
import type { LessonSlideDocumentInput } from '@signalsafe/learning-core/content/lessonContracts/types';
import type { LessonQualityIssue } from './qualityIssues.js';
import { MarkdownContent as LessonMarkdown } from '@signalsafe/content-editor-react/MarkdownContent';
import { headingMarkdown } from '@signalsafe/content-editor-react/headingMarkdown';
import { orderedSlideBlocks } from '@signalsafe/content-editor-react/layout';

function contentName(element: ParentNode & Node): string {
    return [
        element.textContent,
        ...Array.from(element.querySelectorAll('img')).map((image) => image.getAttribute('alt')),
    ]
        .join(' ')
        .trim();
}

type AccessibilityIssue = (title: string, message: string, target?: string) => void;
function inspectHeadings(
    body: ParentNode & Node,
    previousLevel: number,
    field: string,
    issue: AccessibilityIssue,
): number {
    for (const heading of body.querySelectorAll('h1, h2, h3, h4, h5, h6')) {
        const level = Number(heading.tagName.slice(1));
        if (!contentName(heading))
            issue('Empty heading', 'Enter a meaningful heading or remove this empty heading.');
        if ((previousLevel === 0 && level > 2) || (previousLevel > 0 && level > previousLevel + 1))
            issue(
                'Heading order',
                previousLevel === 0
                    ? `This slide starts at Heading ${level}. Start at Heading 1 or 2, then nest sections without skipping levels.`
                    : `Heading ${level} follows Heading ${previousLevel}. Use Heading ${previousLevel + 1} for the next nested section, or a higher-level heading.`,
                field,
            );
        previousLevel = level;
    }
    return previousLevel;
}
function inspectImages(body: ParentNode & Node, issue: AccessibilityIssue): void {
    for (const image of body.querySelectorAll('img')) {
        if (!image.getAttribute('alt')?.trim())
            issue(
                'Image description',
                'An image in this rich text has no description. Add alt text in the image markup, or keep it empty only if decorative.',
            );
    }
}
function inspectLinks(body: ParentNode & Node, issue: AccessibilityIssue): void {
    for (const link of body.querySelectorAll('a')) {
        const name = contentName(link);
        if (!name)
            issue(
                'Link name',
                'A link has no accessible name. Add descriptive link text or describe its linked image.',
            );
        const href = link.getAttribute('href')?.trim();
        if (!href || href === '#')
            issue(
                'Keyboard link',
                'A link has no usable destination. Set a valid link destination so keyboard users can focus and activate it, or remove the link.',
            );
    }
}
type LessonBlock = LessonSlideDocumentInput['content'][string]['content'][number];
function inspectBlock(
    template: HTMLTemplateElement,
    issues: LessonQualityIssue[],
    slideId: string,
    block: LessonBlock,
    previousLevel: number,
): number {
    if (!('text' in block.props)) return previousLevel;
    const isHeading = block.type === 'Heading';
    const field = isHeading ? 'Heading level' : 'Text';
    const reported = new Set<string>();
    const issue = (title: string, message: string, target = 'Text') => {
        if (reported.has(title)) return;
        reported.add(title);
        issues.push({
            slideId,
            blockId: block.props.id,
            field: target,
            title: `Accessibility · ${title}`,
            message,
        });
    };
    const html = renderToStaticMarkup(
        <LessonMarkdown {...(isHeading ? { components: headingMarkdown(block.props.level) } : {})}>
            {block.props.text ?? ''}
        </LessonMarkdown>,
    );
    template.innerHTML = html;
    const body = template.content;
    if (isHeading && !contentName(body))
        issue('Empty heading', 'Enter a meaningful heading or remove this empty component.');
    previousLevel = inspectHeadings(body, previousLevel, field, issue);
    inspectImages(body, issue);
    inspectLinks(body, issue);
    return previousLevel;
}
/** Inspect the same sanitized rich text and heading mapping used by learner playback. */
export function lessonAccessibilityIssues(lesson: LessonSlideDocumentInput): LessonQualityIssue[] {
    if (typeof window === 'undefined') return [];
    // Template contents stay inert: checking unmounted slides must not fetch their images.
    const template = window.document.createElement('template');
    const issues: LessonQualityIssue[] = [];
    for (const slide of lesson.lesson.slides) {
        // The host supplies page headings; a slide may begin at H1 or H2.
        let previousLevel = 0;
        for (const block of orderedSlideBlocks(lesson.content[slide.id]?.content ?? [])) {
            previousLevel = inspectBlock(template, issues, slide.id, block, previousLevel);
        }
    }
    return issues;
}
