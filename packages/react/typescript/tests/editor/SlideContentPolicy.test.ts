import { expect, it } from 'vitest';
import { slideContentPolicy, slideActions } from '../../src/lessons/editor/slideContentPolicy.js';
import {
    createSlideDocument,
    validateSlideContent,
} from '../../src/lessons/editor/slideDocument.js';

it('extends reusable content with slide components and retains slide-owned document validation', () => {
    expect(slideContentPolicy.allows('Callout')).toBe(true);
    expect(slideContentPolicy.allows('Simulator')).toBe(false);
    expect(slideContentPolicy.canContain('Column', 'Callout')).toBe(true);
    expect(slideActions).toContain('next-slide');
    const lesson = createSlideDocument();
    const content = Object.values(lesson.content)[0];
    if (!content) throw new Error('Missing saved slide');
    expect(validateSlideContent(content).success).toBe(true);
    expect(
        validateSlideContent({
            ...content,
            content: [
                {
                    type: 'Callout',
                    props: {
                        id: 'callout',
                        text: 'Timed',
                        parentId: 'missing',
                        showAfterSeconds: 0,
                        hideAfterSeconds: 5,
                    },
                },
            ],
        }).success,
    ).toBe(false);
});
