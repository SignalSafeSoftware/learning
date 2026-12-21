import { screen, within } from '@testing-library/react';

// Query the relevant workspace panel each time. Selecting a slide can replace its controls.
export function slideTree() {
    return within(screen.getByRole('complementary', { name: 'Slides tree' }));
}

export function slideButton(name: string | RegExp) {
    return slideTree().getByRole('button', { name });
}

export function slideInspector() {
    return within(screen.getByRole('complementary', { name: 'Slide inspector' }));
}

// SlideWorkspace and SlidePlaybackControls use unlabelled groups for these actions.
function controls(selector: string) {
    const matches = document.querySelectorAll(selector);
    const group = matches[0];
    if (matches.length !== 1 || !(group instanceof HTMLElement))
        throw new Error(`Expected one ${selector} control group, found ${matches.length}`);
    return within(group);
}

export function slideTool(name: 'Preview' | 'Back to editing' | 'Templates') {
    return controls('.lesson-workspace-tools').getByRole('button', { name });
}

export function slidePlayback() {
    return controls('.slide-playback-actions');
}
