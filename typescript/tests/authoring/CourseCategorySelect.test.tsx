import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CategoriesSelect } from '../../src/authoring/CategoriesSelect.js';
import { ContentFixtureClient as StaffClient } from './ContentFixtureClient.js';

describe('Select2 course categories', () => {
    it('keeps multiple category keys selected and emits all selected keys', async () => {
        const api = new StaffClient(vi.fn<typeof fetch>());
        vi.spyOn(api, 'categories').mockResolvedValue({
            items: [
                { id: '1', key: 'security', name: 'Security awareness', description: '' },
                { id: '2', key: 'verification', name: 'Verification', description: '' },
            ],
            page: 0,
            pageSize: 100,
            total: 2,
            links: { first: '', self: '', last: '', next: null, previous: null },
        });
        const changed = vi.fn();
        render(
            <>
                <label htmlFor="course-categories">Categories</label>
                <CategoriesSelect
                    api={api}
                    id="course-categories"
                    value={['retained-key']}
                    onChange={changed}
                />
            </>,
        );
        const select = screen.getByLabelText('Categories', { selector: 'select' });
        if (!(select instanceof HTMLSelectElement)) throw new Error('Expected a category select');
        await waitFor(() => expect(select).toBeEnabled());
        expect(select).toHaveValue(['retained-key']);
        for (const option of select.options)
            option.selected = ['security', 'verification'].includes(option.value);
        fireEvent.change(select);
        expect(changed).toHaveBeenLastCalledWith(['security', 'verification']);
        expect(screen.getByRole('combobox', { name: 'Categories' })).toBeVisible();
        for (const option of select.options) option.selected = false;
        fireEvent.change(select);
        expect(changed).toHaveBeenLastCalledWith([]);
    });
});
