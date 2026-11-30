import { BOOTSTRAP_BLOCK_TYPES } from '@signalsafe/content-editor-react/bootstrapRegistry';
import { createComponentPolicy } from '@signalsafe/content-editor-react/componentPolicy';
import type { PuckSlideContentInput } from '@signalsafe/learning-core/content/lessonContracts/types';

/** Lessons select their component set and extend the generic content palette with slide blocks. */
export const slideContentPolicy = createComponentPolicy({
    types: [
        'Heading',
        'Paragraph',
        'Callout',
        'Image',
        ...BOOTSTRAP_BLOCK_TYPES,
    ] as const satisfies readonly PuckSlideContentInput['content'][number]['type'][],
});
export const slideActions = [
    'none',
    'link',
    'toggle',
    'show',
    'hide',
    'select-tab',
    'next-slide',
    'previous-slide',
] as const;
