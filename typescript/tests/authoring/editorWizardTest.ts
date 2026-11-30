import { fireEvent, screen } from '@testing-library/react';
export function advanceEditorWizard() {
    for (let step = 0; step < 3; step++) {
        const next = screen.queryByRole('button', { name: 'Next' });
        if (!next) return;
        fireEvent.click(next);
    }
}
