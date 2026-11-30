import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useCategoryOptions } from '../../src/authoring/useCategoryOptions.js';
import { ContentFixtureClient as StaffClient } from './ContentFixtureClient.js';
import { json } from './staffLessonFixture.js';
const category = { id: '1', key: 'security', name: 'Security awareness', description: '' };
function page(items = [category]) {
    return {
        items,
        page: 0,
        pageSize: 100,
        total: items.length,
        links: {
            self: '/api/categories/',
            first: '/api/categories/',
            last: '/api/categories/',
            previous: null,
            next: null,
        },
    };
}
it('loads managed category names and stable keys for the current selector', async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(json(page()));
    const client = new StaffClient(fetcher);
    const { result } = renderHook(() => useCategoryOptions(client));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.categories).toEqual([category]);
    expect(String(fetcher.mock.calls[0]?.[0])).toContain('/api/categories/');
});

it('retries failed category loading through the current shared hook', async () => {
    const fetcher = vi
        .fn<typeof fetch>()
        .mockRejectedValueOnce(new Error('Offline'))
        .mockResolvedValue(json(page()));
    const client = new StaffClient(fetcher);
    const { result } = renderHook(() => useCategoryOptions(client));
    await waitFor(() => expect(result.current.failed).toBe(true));
    act(() => result.current.setRetry((current) => current + 1));
    await waitFor(() => expect(result.current.categories).toEqual([category]));
    expect(result.current.failed).toBe(false);
});

it('loads categories beyond the first page', async () => {
    const first = Array.from({ length: 100 }, (_, index) => ({
        id: String(index + 1),
        key: `key-${index}`,
        name: `Category ${index}`,
        description: '',
    }));
    const second = { id: '101', key: 'last', name: 'Last category', description: '' };
    const fetcher = vi.fn<typeof fetch>().mockImplementation(async (input) => {
        const url = new URL(String(input), 'http://localhost');
        const current = Number(url.searchParams.get('page'));
        return json({ ...page(current === 0 ? first : [second]), page: current, total: 101 });
    });
    const client = new StaffClient(fetcher);
    const { result } = renderHook(() => useCategoryOptions(client));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.categories).toEqual([...first, second]);
    expect(fetcher).toHaveBeenCalledTimes(2);
});
