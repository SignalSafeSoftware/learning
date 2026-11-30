import type { RefinementCtx } from 'zod';
import { migrateBootstrapGrid } from '@signalsafe/content-editor-react/bootstrapGridMigration';
import { reusableContentIssues } from '@signalsafe/content-editor-react/contentTreeValidation';
import { validContentUrl } from '@signalsafe/content-editor-react/inlineMarkup';
import { lessonSimulatorPayload } from './LessonSimulatorLibrary.js';
import { orderedSlideBlocks } from '@signalsafe/content-editor-react/layout';
import { cursorTimingIssues } from './timelineCursor.js';
import { authoringUuid } from '@signalsafe/content-editor-react/authoringUuid';
import type {
    PuckSlideContentInput,
    LessonSlideDocumentInput,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import { zLessonSlideDocumentInput } from '@signalsafe/learning-core/content/lessonContracts/zod';
import { validateDeviceJson } from '@signalsafe/simulator-core/validateDeviceJson';
type SlideBlock = PuckSlideContentInput['content'][number];
type ParsedContent = ReturnType<typeof zLessonSlideDocumentInput.parse>['content'][string];
function validateDocumentContent(
    slideId: string,
    content: ParsedContent,
    context: RefinementCtx,
): void {
    const blockIds = content.content.map((block) => block.props.id);
    if (new Set(blockIds).size !== blockIds.length || blockIds.includes('__simulator__'))
        context.addIssue({
            code: 'custom',
            path: ['content', slideId],
            message: 'Block identities must be unique.',
        });
    const snapshot = content.root.props.simulator?.snapshot;
    if (snapshot) {
        try {
            validateDeviceJson(snapshot.simulator);
            if (snapshot.simulator_content)
                lessonSimulatorPayload(snapshot.simulator, snapshot.simulator_content);
        } catch {
            context.addIssue({
                code: 'custom',
                path: ['content', slideId, 'root', 'props', 'simulator', 'snapshot'],
                message: 'Invalid simulator content.',
            });
        }
    }
    for (const issue of reusableContentIssues(content.content))
        context.addIssue({
            code: 'custom',
            path: ['content', slideId, 'content', issue.index, 'props', issue.property],
            message: issue.message,
        });
}
/** Upgrade existing lessons in memory; their host retains ownership of draft persistence. */
export function migrateLessonDocumentGrids(
    document: LessonSlideDocumentInput,
): LessonSlideDocumentInput {
    let changed = false;
    const content = Object.fromEntries(
        Object.entries(document.content).map(([id, slide]) => {
            const blocks = migrateBootstrapGrid(slide.content);
            if (blocks === slide.content) return [id, slide];
            changed = true;
            return [id, { ...slide, content: [...blocks] }];
        }),
    );
    return changed ? { ...document, content } : document;
}
/** Rendering requires safe identities, layout relationships and portable device data. */
export const slideDocumentStructureSchema: typeof zLessonSlideDocumentInput =
    zLessonSlideDocumentInput.superRefine((document, context) => {
        const ids = document.lesson.slides.map((slide) => slide.id);
        if (
            new Set(ids).size !== ids.length ||
            ids.length !== Object.keys(document.content).length ||
            ids.some((id) => !document.content[id])
        )
            context.addIssue({
                code: 'custom',
                message: 'Slides must have unique identities and matching content.',
            });
        for (const [slideIndex, slide] of document.lesson.slides.entries()) {
            if (new Set(slide.events.map((event) => event.id)).size !== slide.events.length)
                context.addIssue({
                    code: 'custom',
                    path: ['lesson', 'slides', slideIndex, 'events'],
                    message: 'Events must have unique identities and fit the slide duration.',
                });
        }
        for (const [slideId, content] of Object.entries(document.content)) {
            validateDocumentContent(slideId, content, context);
        }
        try {
            validateDeviceJson(document.simulator);
            if (document.simulator_content)
                lessonSimulatorPayload(document.simulator, document.simulator_content);
        } catch {
            context.addIssue({
                code: 'custom',
                message: 'Invalid simulator content.',
            });
        }
    });
/** Validate canvas edits with the same tree, simulator and markup policy as imported v3 documents. */
export function validateSlideContent(
    content: unknown,
): ReturnType<typeof zLessonSlideDocumentInput.safeParse> {
    return slideDocumentStructureSchema.safeParse({
        version: 3,
        narration: { enabled: false, voice: '' },
        lesson: {
            format: 'deliveryplus-slides-v3',
            slides: [
                {
                    id: 'validation-slide',
                    title: 'Validation',
                    body: '',
                    note: '',
                    transition: 'none',
                    durationMs: 16000,
                    events: [],
                },
            ],
        },
        content: { 'validation-slide': content },
        simulator: { entry_point: { app: 'home', screen: 'home' } },
    });
}
/** Publication additionally requires coherent timing; drafts retain unfinished timing. */
export const slideDocumentSchema: typeof zLessonSlideDocumentInput =
    slideDocumentStructureSchema.superRefine((document, context) => {
        for (const [slideId, content] of Object.entries(document.content)) {
            content.content.forEach((block, index) => {
                if (block.type === 'Image' && block.props.src && !validContentUrl(block.props.src))
                    context.addIssue({
                        code: 'custom',
                        path: ['content', slideId, 'content', index, 'props', 'src'],
                        message: 'Image URLs must use HTTP(S) or a site-relative path.',
                    });
            });
        }
        for (const [slideIndex, slide] of document.lesson.slides.entries()) {
            slide.events.forEach((event, eventIndex) => {
                if (event.atMs > slide.durationMs)
                    context.addIssue({
                        code: 'custom',
                        path: ['lesson', 'slides', slideIndex, 'events', eventIndex, 'atMs'],
                        message: 'Events must have unique identities and fit the slide duration.',
                    });
            });
            for (const issue of cursorTimingIssues(slide))
                context.addIssue({
                    code: 'custom',
                    path: [
                        'lesson',
                        'slides',
                        slideIndex,
                        'events',
                        slide.events.findIndex((event) => event.id === issue.eventId),
                    ],
                    message: issue.message,
                });
        }
        for (const [slideId, content] of Object.entries(document.content)) {
            content.content.forEach((block, index) => {
                if (
                    block.type === 'Callout' &&
                    block.props.hideAfterSeconds <= block.props.showAfterSeconds
                )
                    context.addIssue({
                        code: 'custom',
                        path: ['content', slideId, 'content', index, 'props', 'hideAfterSeconds'],
                        message: 'Hide time must be later than show time.',
                    });
            });
        }
    });
export function createSlideDocument(
    markdown = '',
    title = 'Slide 1',
    topics: readonly { name: string; description: string }[] = [],
): LessonSlideDocumentInput {
    const items = topics.length ? [...topics] : [{ name: title || 'Slide 1', description: '' }];
    const authoredSlides = items.map((item) => ({
        item,
        slide: {
            id: authoringUuid(),
            title: item.name.slice(0, 200) || 'Slide',
            body: '',
            note: '',
            transition: 'fade' as const,
            durationMs: 16000,
            events: [],
        },
    }));
    const slides = authoredSlides.map(({ slide }) => slide);
    const markdownBlocks = Array.from(
        { length: Math.ceil(markdown.length / 32000) },
        (_, index) => ({
            type: 'Callout' as const,
            props: {
                id: authoringUuid(),
                showAfterSeconds: 6,
                hideAfterSeconds: 13,
                text: markdown.slice(index * 32000, (index + 1) * 32000),
            },
        }),
    );
    return slideDocumentSchema.parse({
        version: 3,
        narration: { enabled: true, voice: '' },
        lesson: { format: 'deliveryplus-slides-v3', slides },
        content: Object.fromEntries(
            authoredSlides.map(({ item, slide }, index) => [
                slide.id,
                {
                    root: {
                        props: {
                            title: slide.title,
                            simulator: {
                                visible: false,
                                size: 'medium',
                                position: 'right',
                            },
                        },
                    },
                    content: [
                        {
                            type: 'Heading',
                            props: {
                                id: authoringUuid(),
                                text: item.name,
                            },
                        },
                        {
                            type: 'Paragraph',
                            props: {
                                id: authoringUuid(),
                                text: item.description,
                            },
                        },
                        ...(index === 0 && markdownBlocks.length
                            ? markdownBlocks
                            : [
                                  {
                                      type: 'Callout',
                                      props: {
                                          id: authoringUuid(),
                                          text: '',
                                          showAfterSeconds: 6,
                                          hideAfterSeconds: 13,
                                      },
                                  },
                              ]),
                    ],
                },
            ]),
        ),
        simulator: { entry_point: { app: 'home', screen: 'home' } },
    });
}
function blockMarkdown(block: SlideBlock): string | undefined {
    if (block.type === 'Heading') return `## ${block.props.text}`;
    if (block.type === 'Image')
        return [block.props.alt, block.props.caption].filter(Boolean).join('\n\n');
    if ('text' in block.props) return block.props.text;
    return '';
}
export function slideMarkdown(document: LessonSlideDocumentInput): string {
    return document.lesson.slides
        .map((slide) =>
            orderedSlideBlocks(document.content[slide.id]?.content ?? [])
                .map((block) => blockMarkdown(block))
                .join('\n\n'),
        )
        .join('\n\n---\n\n');
}
