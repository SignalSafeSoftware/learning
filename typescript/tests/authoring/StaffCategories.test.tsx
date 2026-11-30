import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CategoriesPage } from '../../src/authoring/CategoriesPage.js';
import { ContentFixtureClient as StaffClient } from './ContentFixtureClient.js';
import { json } from './staffLessonFixture.js';

vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({
    MarkdownEditor: ({
        label,
        markdown,
        onChange,
    }: {
        label: string;
        markdown: string;
        onChange: (value: string) => void;
    }) => (
        <textarea
            aria-label={label}
            value={markdown}
            onChange={(event) => onChange(event.target.value)}
        />
    ),
}));
const category = { id: '9', key: 'report', name: 'Reporting', description: '# Report safely' };
function server() {
    let current = category;
    return vi.fn<typeof fetch>().mockImplementation(async (path, options) => {
        if (options?.method === 'PUT' || options?.method === 'POST') {
            current = { ...JSON.parse(String(options.body)), id: '9' };
            return json(current, options.method === 'POST' ? 201 : 200);
        }
        const url = String(path);
        return json({
            items: [current],
            page: 0,
            pageSize: 50,
            total: 1,
            links: { first: url, self: url, last: url, next: null, previous: null },
        });
    });
}
describe('stored administration Categories', () => {
    it('edits teaching material through the page footer and reloads the table', async () => {
        const fetcher = server();
        const failure = vi.fn();
        render(<CategoriesPage api={new StaffClient(fetcher)} onFailure={failure} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Edit Reporting' }));
        expect(screen.getByLabelText('Category description')).toHaveValue('# Report safely');
        fireEvent.change(screen.getByLabelText('Category description'), {
            target: { value: '## Updated teaching material' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Save category' }));
        await waitFor(() =>
            expect(screen.queryByRole('button', { name: 'Save category' })).not.toBeInTheDocument(),
        );
        const mutation = fetcher.mock.calls.find(([, options]) => options?.method === 'PUT');
        expect(mutation?.[0]).toBe('/api/categories/9/');
        expect(JSON.parse(String(mutation?.[1]?.body))).toEqual({
            key: 'report',
            name: 'Reporting',
            description: '## Updated teaching material',
        });
        expect(failure).not.toHaveBeenCalled();
    });
    it('creates a separate category record without a lesson publication', async () => {
        const fetcher = server();
        render(<CategoriesPage api={new StaffClient(fetcher)} onFailure={vi.fn()} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Create category' }));
        fireEvent.change(screen.getByLabelText('Category key'), { target: { value: 'verify' } });
        fireEvent.change(screen.getByLabelText('Category name'), {
            target: { value: 'Verification' },
        });
        fireEvent.change(screen.getByLabelText('Category description'), {
            target: { value: '# Verify requests' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Save category' }));
        await waitFor(() =>
            expect(screen.queryByRole('button', { name: 'Save category' })).not.toBeInTheDocument(),
        );
        expect(fetcher.mock.calls.find(([, options]) => options?.method === 'POST')?.[0]).toBe(
            '/api/categories/',
        );
    });
});
