import { duplicateBlocks } from '@signalsafe/content-editor-react/authoringActions';
import type {
    LessonSlide,
    PuckSlideContentInput,
    SlideTimelineEvent,
} from '@signalsafe/learning-core/content/lessonContracts/types';
export function activeEvents(slide: LessonSlide, timeMs: number): SlideTimelineEvent[] {
    return slide.events
        .map((event, index) => ({ event, index }))
        .filter(({ event }) => event.atMs <= timeMs)
        .sort((a, b) => a.event.atMs - b.event.atMs || a.index - b.index)
        .map(({ event }) => event);
}

/** Clone a slide's data independently; only authored canvas block identities are remapped. */
export function duplicateSlideContent(
    content: PuckSlideContentInput,
    title: string,
    identities?: ReadonlyMap<string, string>,
): PuckSlideContentInput {
    const copy = structuredClone(content);
    return {
        ...copy,
        root: { props: { ...copy.root.props, title } },
        content: duplicateBlocks(copy.content, identities),
    };
}
