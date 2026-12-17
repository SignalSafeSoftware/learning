import { outcomeColorLabel } from '../../src/authoring/outcomeColorPresentation.js';
import { fireEvent, screen } from '@testing-library/react';

export async function selectOutcomeColor(label: string, value: string) {
    fireEvent.mouseDown(screen.getByRole('combobox', { name: label }), { which: 1 });
    const search = await screen.findByRole('searchbox');
    fireEvent.input(search, { target: { value: value === 'Auto' ? '' : value } });
    fireEvent.mouseUp(
        await screen.findByText(outcomeColorLabel(value === 'Auto' ? null : value), {
            selector: '.select2-results__option',
        }),
    );
}
