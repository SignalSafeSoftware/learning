import { authoringUuid } from '@signalsafe/content-editor-react/authoringUuid';
import { copyContentFamily } from '@signalsafe/content-editor-react/contentCopy';
import type {
    LessonSlideDocumentInput,
    LessonSlide,
    PuckSlideContentInput,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import { validateSlideContent } from './slideDocument.js';
import { zPuckSlideContentInput } from '@signalsafe/learning-core/content/lessonContracts/zod';

/** The host validates the portable copy against the persisted lesson contract before accepting it. */
export function copyComponent(
    source: PuckSlideContentInput,
    target: PuckSlideContentInput,
    id: string,
): PuckSlideContentInput | null {
    const content = copyContentFamily(source.content, target.content, id, { maxBlocks: 100 });
    if (!content) return null;
    const parsed = zPuckSlideContentInput.safeParse({ ...target, content });
    return parsed.success && validateSlideContent(parsed.data).success ? parsed.data : null;
}

/** Copy into an existing slide or append a new one, preserving the source and authored order. */
export function copyComponentToSlide(
    document: LessonSlideDocumentInput,
    slide: LessonSlide,
    data: PuckSlideContentInput,
    componentId: string,
    targetId: string,
):
    | string
    | {
          slides: LessonSlide[];
          content: LessonSlideDocumentInput['content'];
          index: number;
          copiedId: string;
      } {
    if (!targetId && document.lesson.slides.length >= 100)
        return 'This lesson already has 100 slides.';
    const destination = document.lesson.slides.find((item) => item.id === targetId);
    if (targetId && !destination) return 'The destination slide is unavailable.';
    const id = destination?.id ?? authoringUuid();
    const target = destination
        ? document.content[id]
        : {
              ...data,
              content: [],
              root: {
                  props: {
                      ...data.root.props,
                      title: 'Copied content',
                      simulator: {
                          visible: false,
                          size: 'medium' as const,
                          position: 'right' as const,
                      },
                  },
              },
          };
    if (!target) return 'The destination slide is unavailable.';
    const next = copyComponent(data, target, componentId);
    if (!next)
        return 'The copy would exceed the destination’s 100-component limit, or the source is unavailable.';
    const slides = destination
        ? document.lesson.slides
        : [
              ...document.lesson.slides,
              { ...slide, id, title: 'Copied content', body: '', note: '', events: [] },
          ];
    // A successful copy always appends its nonempty family, optionally preceded by required owners.
    const copied = next.content[target.content.length] as PuckSlideContentInput['content'][number];
    return {
        slides,
        content: { ...document.content, [id]: next },
        index: slides.findIndex((item) => item.id === id),
        copiedId: copied.props.id,
    };
}
