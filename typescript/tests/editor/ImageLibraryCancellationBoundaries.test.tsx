import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
    ImageAssetPicker,
    LessonImageLibraryContext,
    type LessonImageLibrary,
} from '../../src/lessons/editor/ImageAssetPicker.js';
import type {
    StaffImageAsset,
    StaffImagePage,
} from '@signalsafe/learning-core/content/lessonContracts/types';
afterEach(cleanup);
function deferred<T>() {
    let resolve: ((value: T) => void) | undefined, reject: ((reason: Error) => void) | undefined;
    const promise = new Promise<T>((yes, no) => {
        resolve = yes;
        reject = no;
    });
    return {
        promise,
        resolve: (value: T) => {
            if (!resolve) throw new Error('Not initialized');
            resolve(value);
        },
        reject: () => {
            if (!reject) throw new Error('Not initialized');
            reject(new Error('Unavailable'));
        },
    };
}
const asset: StaffImageAsset = {
    id: 'image',
    name: 'Author photo.png',
    url: '/image.png',
    width: 10,
    height: 10,
    bytes: 10,
    created_at: '2026-11-23T00:00:00Z',
};
function setup(library: LessonImageLibrary) {
    const select = vi.fn();
    render(
        <LessonImageLibraryContext.Provider value={library}>
            <ImageAssetPicker hasImage onSelect={select} />
        </LessonImageLibraryContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Replace image' }));
    return select;
}
it('filters library names and ignores file or pagination events left in a closing dialog', async () => {
    const list = vi
            .fn<LessonImageLibrary['list']>()
            .mockResolvedValue({ items: [asset], next_cursor: 'next' }),
        upload = vi.fn<LessonImageLibrary['upload']>();
    const select = setup({ list, upload });
    await screen.findByRole('button', { name: 'Use Author photo.png' });
    const input = screen.getByLabelText(/Upload image/),
        more = screen.getByRole('button', { name: 'Load more' });
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'NO MATCH' } });
    expect(screen.queryByRole('button', { name: 'Use Author photo.png' })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'PHOTO' } });
    expect(screen.getByRole('button', { name: 'Use Author photo.png' })).toBeInTheDocument();
    fireEvent.change(input, { target: { files: [] } });
    expect(upload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.change(input, {
        target: { files: [new File(['image'], 'image.png', { type: 'image/png' })] },
    });
    fireEvent.click(more);
    expect(upload).not.toHaveBeenCalled();
    expect(list).toHaveBeenCalledTimes(1);
    expect(select).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});
it.each(['resolve', 'reject'] as const)(
    'discards an aborted initial %s response after the library closes',
    async (outcome) => {
        const pending = deferred<StaffImagePage>(),
            select = setup({ list: () => pending.promise, upload: vi.fn() });
        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        await act(async () => {
            if (outcome === 'resolve') pending.resolve({ items: [asset], next_cursor: null });
            else pending.reject();
        });
        expect(select).not.toHaveBeenCalled();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    },
);
it.each(['resolve', 'reject'] as const)(
    'discards an aborted upload %s response without selecting its asset',
    async (outcome) => {
        const pending = deferred<StaffImageAsset>(),
            select = setup({
                list: async () => ({ items: [asset], next_cursor: null }),
                upload: () => pending.promise,
            });
        await screen.findByRole('button', { name: 'Use Author photo.png' });
        fireEvent.change(screen.getByLabelText(/Upload image/), {
            target: { files: [new File(['image'], 'image.png', { type: 'image/png' })] },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        await act(async () => {
            if (outcome === 'resolve') pending.resolve(asset);
            else pending.reject();
        });
        expect(select).not.toHaveBeenCalled();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    },
);
it.each(['resolve', 'reject', 'retry'] as const)(
    'handles pagination %s with request-scoped status and retry behavior',
    async (outcome) => {
        const pending = deferred<StaffImagePage>(),
            list = vi
                .fn<LessonImageLibrary['list']>()
                .mockResolvedValueOnce({ items: [asset], next_cursor: 'next' })
                .mockReturnValueOnce(pending.promise);
        setup({ list, upload: vi.fn() });
        await screen.findByRole('button', { name: 'Load more' });
        fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
        if (outcome !== 'retry') fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        await act(async () => {
            if (outcome === 'resolve') pending.resolve({ items: [], next_cursor: null });
            else pending.reject();
        });
        if (outcome === 'retry') {
            expect(screen.getByRole('alert')).toHaveTextContent(
                'Could not load more images. Try again.',
            );
            expect(screen.getByRole('button', { name: 'Load more' })).toBeEnabled();
        } else expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    },
);
