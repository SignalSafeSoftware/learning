import type { SlideDeck } from '@signalsafe/slide-editor-react/deck';
import type {
    LessonSlideDocumentInput,
    LessonSlide,
    PuckSlideContentInput,
} from '@signalsafe/learning-core/content/lessonContracts/types';

/** The editor projection does not rename, normalize or persist the lesson envelope. */
export function lessonDeck(
    document: LessonSlideDocumentInput,
): SlideDeck<LessonSlide, PuckSlideContentInput> {
    return { slides: document.lesson.slides, content: document.content };
}
export function applyLessonDeck(
    document: LessonSlideDocumentInput,
    deck: SlideDeck<LessonSlide, PuckSlideContentInput>,
): LessonSlideDocumentInput {
    if (deck.slides === document.lesson.slides && deck.content === document.content)
        return document;
    return {
        ...document,
        lesson: { ...document.lesson, slides: deck.slides },
        content: deck.content,
    };
}
