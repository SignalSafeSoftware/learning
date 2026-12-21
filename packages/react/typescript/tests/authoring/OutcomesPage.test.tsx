import { fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { OutcomesPage, type OutcomesClient } from '../../src/authoring/OutcomesPage.js';
import { selectOutcomeColor } from './selectOutcomeColor.js';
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
        await selectOutcomeColor('Background color', color);
        expect(screen.getByLabelText('Text color', { selector: 'select' })).toHaveValue('auto');
        if (text_color) await selectOutcomeColor('Text color', text_color);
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

it('lists both color channels with known names and custom hex values', async () => {
    const api: OutcomesClient = {
        outcomes: async (query) => ({
            items: [
                {
                    id: '1',
                    key: 'review',
                    name: 'Review',
                    color: '#fd7e14',
                    text_color: '#123456',
                    position: 0,
                },
            ],
            total: 1,
            page: query.page,
            pageSize: query.pageSize,
            links: { first: '', last: '', self: '', next: null, previous: null },
        }),
        createOutcome: async (values) => ({ ...values, id: '2' }),
        updateOutcome: async (id, values) => ({ ...values, id }),
    };
    renderAuthoring(<OutcomesPage api={api} onFailure={vi.fn()} />);
    expect(await screen.findByText('Orange')).toHaveAttribute('title', '#fd7e14');
    expect(screen.getByText('#123456')).toHaveAttribute('title', '#123456');
    expect(screen.getByText('Foreground color')).toBeInTheDocument();
});
