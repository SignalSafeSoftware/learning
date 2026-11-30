import { lessonTimelineIssues } from './timelineIssues.js';
import type { LessonSlideDocumentInput } from '@signalsafe/learning-core/content/lessonContracts/types';
import { lessonAccessibilityIssues } from './accessibilityIssues.js';
import { imageSource } from '@signalsafe/content-editor-react/ContentImage';

export interface LessonQualityIssue {
    slideId: string;
    blockId: string;
    field: string;
    title: string;
    message: string;
}
/** Advisory checks never silently alter a draft or block intentional decorative images/wrapping. */
export function lessonQualityIssues(document: LessonSlideDocumentInput): LessonQualityIssue[] {
    return [
        ...lessonAccessibilityIssues(document),
        ...lessonTimelineIssues(document),
        ...document.lesson.slides.flatMap((slide) => {
            const blocks = document.content[slide.id]?.content ?? [];
            return blocks.flatMap((block): LessonQualityIssue[] => {
                const issue = (field: string, title: string, message: string) => [
                    { slideId: slide.id, blockId: block.props.id, field, title, message },
                ];
                if (block.type === 'Image') {
                    if (!block.props.src)
                        return issue(
                            'Image URL',
                            'Missing image',
                            'Choose an image for this component.',
                        );
                    if (!imageSource(block.props.src))
                        return issue(
                            'Image URL',
                            'Image URL',
                            'Use an HTTP(S) image URL or a site-relative path.',
                        );
                    if (!block.props.alt.trim())
                        return issue(
                            'Alt text',
                            'Accessibility · Image description',
                            'Add an image description, or leave alt text blank if the image is decorative.',
                        );
                }
                if (block.type === 'Row') {
                    const units = blocks.reduce((sum, item) => {
                        if (item.type !== 'Column' || item.props.parentId !== block.props.id)
                            return sum;
                        return sum + item.props.width;
                    }, 0);
                    if (units > 12)
                        return issue(
                            'Column layout',
                            'Columns wrap',
                            `These columns use ${units} of 12 desktop units and will wrap. Adjust their widths if wrapping is unintended.`,
                        );
                }
                if (block.type === 'Callout') {
                    if (block.props.showAfterSeconds * 1000 >= slide.durationMs)
                        return issue(
                            'Show at (seconds)',
                            'Callout timing',
                            'This callout starts after the slide ends. Move its start earlier or extend the slide.',
                        );
                    if (block.props.hideAfterSeconds * 1000 > slide.durationMs)
                        return issue(
                            'Hide at (seconds)',
                            'Callout timing',
                            'This callout ends after the slide ends. Shorten its timing or extend the slide.',
                        );
                }
                return [];
            });
        }),
    ];
}
export function focusIssueField(root: HTMLElement, label?: string): HTMLElement | undefined {
    const controls = Array.from(
        root.querySelectorAll<HTMLElement>('input, select, textarea, [contenteditable="true"]'),
    );
    return (
        controls.find(
            (node) =>
                label &&
                (node.getAttribute('aria-label') === label ||
                    ((node instanceof HTMLInputElement ||
                        node instanceof HTMLSelectElement ||
                        node instanceof HTMLTextAreaElement) &&
                        Array.from(node.labels ?? []).some((item) =>
                            (item.textContent || '').trim().startsWith(label),
                        ))),
        ) ??
        controls.find((node) => node.getAttribute('aria-invalid') === 'true') ??
        controls[0]
    );
}
