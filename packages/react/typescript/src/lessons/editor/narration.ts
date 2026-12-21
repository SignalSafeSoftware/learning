import { renderedNarrationText } from '@signalsafe/slide-editor-react/narrationDom';
import type {
    LessonSlide,
    LessonSlideDocumentInput,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import { orderedSlideBlocks } from '@signalsafe/content-editor-react/layout';
import type { PuckSlideData } from './slideCanvasTypes.js';
import {
    narrationTimingWarnings,
    type NarrationSegment,
} from '@signalsafe/slide-editor-react/narration';

/** Automatic narration follows the initial visible content, never hidden answers. */
function initiallyNarratedBlocks(puck: PuckSlideData) {
    const ordered = orderedSlideBlocks(puck.content);
    const blocks = new Map(ordered.map((block) => [block.props.id, block]));
    type Block = (typeof ordered)[number];
    const initiallyVisible = (block: Block): boolean => {
        if (block.props.display === 'none') return false;
        if (block.type === 'DropdownItem') return false;
        if (
            block.type === 'Reveal' ||
            block.type === 'Modal' ||
            block.type === 'Offcanvas' ||
            block.type === 'Toast'
        )
            return block.props.defaultOpen === true;
        if (
            block.type === 'Tab' ||
            block.type === 'CarouselItem' ||
            block.type === 'AccordionItem'
        ) {
            const parent = block.props.parentId ? blocks.get(block.props.parentId) : undefined;
            if (!parent || !('defaultActiveKey' in parent.props)) return false;
            const defaultActiveKey = parent.props.defaultActiveKey;
            const candidates = ordered.filter(
                (candidate) =>
                    candidate.props.parentId === parent.props.id &&
                    'eventKey' in candidate.props &&
                    !(candidate.type === 'Tab' && candidate.props.disabled),
            );
            const preferred = candidates.find(
                (candidate) =>
                    'eventKey' in candidate.props && candidate.props.eventKey === defaultActiveKey,
            );
            const active =
                preferred ?? (block.type === 'AccordionItem' ? undefined : candidates[0]);
            const activeKey = active && 'eventKey' in active.props ? active.props.eventKey : '';
            return block.props.eventKey === activeKey;
        }
        return true;
    };
    return ordered.filter((block) => {
        let current: Block | undefined = block;
        const visited = new Set<string>();
        while (current) {
            if (visited.has(current.props.id) || !initiallyVisible(current)) return false;
            visited.add(current.props.id);
            current = current.props.parentId ? blocks.get(current.props.parentId) : undefined;
        }
        return true;
    });
}

export function slideNarration(slide: LessonSlide, puck?: PuckSlideData): NarrationSegment[] {
    if (!puck) throw new Error('Missing slide content for narration.');
    const visibleBlocks = initiallyNarratedBlocks(puck);
    const segments: NarrationSegment[] = [
        {
            id: 'intro',
            atMs: 0,
            text: visibleBlocks
                .flatMap<string>((block) => {
                    if (
                        block.type === 'Callout' ||
                        block.type === 'Tooltip' ||
                        block.type === 'Popover' ||
                        !('text' in block.props)
                    )
                        return [];
                    const text = block.props.text ?? '';
                    if (!('format' in block.props) || block.props.format !== 'html') return [text];
                    // Rich text is validated inline HTML; narrate its visible prose and decoded entities.
                    const document = new DOMParser().parseFromString(text, 'text/html');
                    document.querySelectorAll('br').forEach((node) => node.replaceWith(' '));
                    // HTML body nodes have a string textContent; only Document/doctype nodes return null.
                    return [document.body.textContent as string];
                })
                .join('\n\n'),
        },
        ...visibleBlocks.flatMap((block) =>
            block.type === 'Callout'
                ? [
                      {
                          id: block.props.id,
                          atMs: block.props.showAfterSeconds * 1000,
                          untilMs: block.props.hideAfterSeconds * 1000,
                          text: block.props.text,
                      },
                  ]
                : [],
        ),
    ];
    return segments
        .filter(
            (segment) =>
                segment.text.trim() &&
                segment.atMs <= slide.durationMs &&
                (segment.untilMs === undefined || segment.untilMs > segment.atMs),
        )
        .sort((a, b) => a.atMs - b.atMs);
}

/** Ordered lesson-wide findings retain their owning slide for navigation and review. */
export function lessonNarrationWarnings(document: LessonSlideDocumentInput) {
    return document.narration.enabled
        ? document.lesson.slides.flatMap((slide, position) =>
              narrationTimingWarnings(
                  slideNarration(slide, document.content[slide.id]),
                  slide.durationMs,
              ).map((message) => ({ slideId: slide.id, position, message })),
          )
        : [];
}

/** Resolve speech against the lesson canvas while retaining authored text as fallback. */
export const lessonNarrationText = (segment: NarrationSegment) =>
    renderedNarrationText(
        segment,
        '.lesson-slide .slide-text-column, .reveal .present .slide-text-column',
    );
