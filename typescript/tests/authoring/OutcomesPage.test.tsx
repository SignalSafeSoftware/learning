import { fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { OutcomesPage, type OutcomesClient } from '../../src/authoring/OutcomesPage.js';
import { renderAuthoring } from './authoringRenderFixture.js';
it.each([
    { color: '#9933cc', text_color: null },
    { color: 'success', text_color: 'light' },
    { color: '#abc', text_color: '#fff' },
])(
    'creates outcome definitions with $color and text color $text_color',
    async ({ color, text_color }) => {
        const create = vi
            .fn<OutcomesClient['createOutcome']>()
            .mockImplementation(async (values) => ({ ...values, id: '1' }));
        const api: OutcomesClient = {
            outcomes: async (query) => ({
                items: [],
                total: 0,
                page: query.page,
                pageSize: query.pageSize,
                links: { first: '', last: '', self: '', next: null, previous: null },
            }),
            createOutcome: create,
            updateOutcome: async (id, values) => ({ ...values, id }),
        };
        renderAuthoring(<OutcomesPage api={api} onFailure={vi.fn()} />);
        const button = await screen.findByRole('button', { name: 'Create outcome' });
        await waitFor(() => expect(button).toBeEnabled());
        fireEvent.click(button);
        fireEvent.change(screen.getByLabelText('Outcome key'), {
            target: { value: 'needs_review' },
        });
        fireEvent.change(screen.getByLabelText('Outcome name'), {
            target: { value: 'Needs review' },
        });
        fireEvent.change(screen.getByLabelText('Background color'), { target: { value: color } });
        expect(screen.getByLabelText('Text color')).toHaveAttribute('placeholder', 'Auto');
        if (text_color)
            fireEvent.change(screen.getByLabelText('Text color'), {
                target: { value: text_color },
            });
        fireEvent.change(screen.getByLabelText('Order'), { target: { value: '3' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save outcome' }));
        await waitFor(() =>
            expect(create).toHaveBeenCalledWith({
                key: 'needs_review',
                name: 'Needs review',
                color,
                text_color,
                position: 3,
            }),
        );
    },
);
