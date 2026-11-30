import { expect, it } from 'vitest';
import {
    SLIDE_VIEWPORTS,
    viewportId,
    viewportWidth,
} from '@signalsafe/slide-editor-react/ResponsiveViewport';
it.each(SLIDE_VIEWPORTS)(
    'restores the saved pixel width for $label using its original dropdown identifier',
    (preset) => {
        expect(viewportId(preset.width ?? null)).toBe(preset.id);
        expect(viewportWidth(viewportId(preset.width ?? null))).toBe(preset.width);
    },
);

it('retains supported custom widths while rejecting unusable numeric drafts', () => {
    expect(viewportId(713)).toBe('713');
    expect(viewportWidth('713')).toBe(713);
    expect(viewportWidth('239')).toBeUndefined();
    expect(viewportWidth('7681')).toBeUndefined();
    expect(viewportWidth('300.5')).toBeUndefined();
});
