import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ContextType } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { IMAGE_DEFAULT_PROPS } from '@signalsafe/content-editor-react/ContentImage';
import { CanvasImage, CanvasToolsContext } from '../../src/lessons/editor/CanvasLayoutTools.js';
import type { PuckSlideData } from '../../src/lessons/editor/slideCanvasTypes.js';
import { finishModalExit } from '../modalTransitions.js';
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

function deferred<Value>() {
    let resolve = (_value: Value): void => {
        throw new Error('Promise not initialized');
    };
    let reject = (_reason: unknown): void => {
        throw new Error('Promise not initialized');
    };
    const promise = new Promise<Value>((complete, fail) => {
        resolve = complete;
        reject = fail;
    });
    return {
        promise,
        resolve: (value: Value) => resolve(value),
        reject: (reason: unknown) => reject(reason),
    };
}

function asset(id: string): StaffImageAsset {
    return {
        id,
        name: `${id}.png`,
        url: `/images/${id}.png`,
        width: 120,
        height: 80,
        bytes: 24,
        created_at: '2026-11-22T12:00:00Z',
    };
}

function picker(library: LessonImageLibrary) {
    const select = vi.fn<(url: string) => void>();
    const view = render(
        <LessonImageLibraryContext.Provider value={library}>
            <ImageAssetPicker hasImage={false} onSelect={select} />
        </LessonImageLibraryContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Choose image' }));
    return { ...view, select };
}

function nativeStatus(text: string) {
    const status = screen.getByRole('status');
    expect(status.tagName).toBe('OUTPUT');
    expect(status).not.toHaveAttribute('role');
    expect(status).toHaveTextContent(text);
    expect(status.parentElement?.tagName).toBe('P');
    expect(status.parentElement).not.toHaveAttribute('role');
    return status;
}

it('keeps native loading feedback in its paragraph through deferred pagination and selection', async () => {
    const first = deferred<StaffImagePage>();
    const more = deferred<StaffImagePage>();
    const list = vi
        .fn<LessonImageLibrary['list']>()
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(more.promise);
    const upload = vi.fn<LessonImageLibrary['upload']>();
    const { select } = picker({ list, upload });
    expect(nativeStatus('Loading images…').parentElement).toHaveClass('mt-3');
    expect(list).toHaveBeenCalledWith(undefined, expect.any(AbortSignal));
    await act(async () => first.resolve({ items: [asset('first')], next_cursor: 'next' }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    const loadMore = screen.getByRole('button', { name: 'Load more' });
    fireEvent.click(loadMore);
    nativeStatus('Loading images…');
    expect(loadMore).toBeDisabled();
    expect(list).toHaveBeenLastCalledWith('next', expect.any(AbortSignal));
    await act(async () =>
        more.resolve({ items: [asset('first'), asset('second')], next_cursor: null }),
    );
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Use first.png' })).toHaveLength(1);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Find an image' }), {
        target: { value: 'SECOND' },
    });
    expect(screen.queryByRole('button', { name: 'Use first.png' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Use second.png' }));
    expect(select).toHaveBeenCalledExactlyOnceWith('/images/second.png');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

it('uploads through the real canvas picker while preserving image identity, appearance and accessibility', async () => {
    const image = {
        type: 'Image',
        props: {
            ...IMAGE_DEFAULT_PROPS,
            id: 'active-image',
            src: '/original.png',
            alt: 'Existing description',
            caption: 'Existing caption',
            size: 'medium',
            alignment: 'end',
        },
    } satisfies PuckSlideData['content'][number];
    const data: PuckSlideData = { root: { props: { title: 'Image ownership' } }, content: [image] };
    const change = vi.fn<NonNullable<ContextType<typeof CanvasToolsContext>>['change']>();
    const uploaded = asset('uploaded');
    const list = vi
        .fn<LessonImageLibrary['list']>()
        .mockResolvedValue({ items: [], next_cursor: null });
    const upload = vi.fn<LessonImageLibrary['upload']>().mockResolvedValue(uploaded);
    render(
        <LessonImageLibraryContext.Provider value={{ list, upload }}>
            <CanvasToolsContext.Provider
                value={{ data, selectedId: image.props.id, change, inspectImage: vi.fn() }}
            >
                <CanvasImage {...image.props} />
            </CanvasToolsContext.Provider>
        </LessonImageLibraryContext.Provider>,
    );
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Replace image' })));
    const dialog = screen.getByRole('dialog', { name: 'Image library' });
    const file = new File(['png-data'], 'upload.png', { type: 'image/png' });
    await act(async () => {
        fireEvent.change(screen.getByLabelText(/^Upload image/), { target: { files: [file] } });
    });
    expect(upload).toHaveBeenCalledExactlyOnceWith(file, expect.any(AbortSignal));
    expect(change).toHaveBeenCalledExactlyOnceWith(
        { ...data, content: [{ ...image, props: { ...image.props, src: uploaded.url } }] },
        'Image replaced',
    );
    expect(image.props.src).toBe('/original.png');
    await finishModalExit(dialog);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

it('retains upload status, disabled controls and retryable errors until a deferred upload succeeds', async () => {
    const failed = deferred<StaffImageAsset>();
    const retried = deferred<StaffImageAsset>();
    const list = vi
        .fn<LessonImageLibrary['list']>()
        .mockResolvedValue({ items: [asset('existing')], next_cursor: null });
    const upload = vi
        .fn<LessonImageLibrary['upload']>()
        .mockReturnValueOnce(failed.promise)
        .mockReturnValueOnce(retried.promise);
    const { select } = picker({ list, upload });
    const existing = await screen.findByRole('button', { name: 'Use existing.png' });
    const input = screen.getByLabelText(/Upload image/);
    const file = new File(['image'], 'new.png', { type: 'image/png' });
    fireEvent.change(input, { target: { files: [file] } });
    expect(nativeStatus('Uploading image…').parentElement).not.toHaveAttribute('class');
    expect(input).toBeDisabled();
    expect(existing).toBeDisabled();
    expect(upload).toHaveBeenCalledWith(file, expect.any(AbortSignal));
    await act(async () => failed.reject(new Error('Upload unavailable')));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Upload failed.');
    expect(input).toBeEnabled();
    expect(existing).toBeEnabled();
    expect(select).not.toHaveBeenCalled();
    fireEvent.change(input, { target: { files: [file] } });
    nativeStatus('Uploading image…');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await act(async () => retried.resolve(asset('uploaded')));
    expect(select).toHaveBeenCalledExactlyOnceWith('/images/uploaded.png');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

it('does not start upload feedback or a request for an unsupported file', async () => {
    const list = vi
        .fn<LessonImageLibrary['list']>()
        .mockResolvedValue({ items: [], next_cursor: null });
    const upload = vi.fn<LessonImageLibrary['upload']>();
    const { select } = picker({ list, upload });
    await screen.findByText('No images yet. Upload the first image above.');
    fireEvent.change(screen.getByLabelText(/Upload image/), {
        target: { files: [new File(['text'], 'invalid.txt', { type: 'text/plain' })] },
    });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
        'Choose a PNG, JPEG, or WebP image up to 5 MB.',
    );
    expect(upload).not.toHaveBeenCalled();
    expect(select).not.toHaveBeenCalled();
});

it('removes loading feedback and aborts a pending library request when its modal closes', async () => {
    const pending = deferred<StaffImagePage>();
    const list = vi.fn<LessonImageLibrary['list']>().mockReturnValue(pending.promise);
    const { select } = picker({ list, upload: vi.fn<LessonImageLibrary['upload']>() });
    nativeStatus('Loading images…');
    const signal = list.mock.calls[0]?.[1];
    expect(signal?.aborted).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(signal?.aborted).toBe(true);
    await act(async () => pending.reject(new Error('Late rejected response')));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(select).not.toHaveBeenCalled();
});

it('replaces deferred listing status with the existing error alert on failure', async () => {
    const pending = deferred<StaffImagePage>();
    const list = vi.fn<LessonImageLibrary['list']>().mockReturnValue(pending.promise);
    picker({ list, upload: vi.fn<LessonImageLibrary['upload']>() });
    nativeStatus('Loading images…');
    await act(async () => pending.reject(new Error('Listing unavailable')));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent(
        'Could not load images. Close this window and try again.',
    );
});

it('hides the image dialog while the retained slide editor is inactive and restores its search on return', async () => {
    const library: LessonImageLibrary = {
        list: vi
            .fn<LessonImageLibrary['list']>()
            .mockResolvedValue({ items: [asset('retained')], next_cursor: null }),
        upload: vi.fn<LessonImageLibrary['upload']>(),
    };
    const select = vi.fn();
    const content = (active: boolean) => (
        <LessonImageLibraryContext.Provider value={library}>
            <ImageAssetPicker active={active} hasImage={false} onSelect={select} />
        </LessonImageLibraryContext.Provider>
    );
    const view = render(content(true));
    fireEvent.click(screen.getByRole('button', { name: 'Choose image' }));
    await screen.findByRole('button', { name: 'Use retained.png' });
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'retained' } });
    view.rerender(content(false));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    view.rerender(content(true));
    await screen.findByRole('dialog');
    expect(screen.getByRole('searchbox')).toHaveValue('retained');
    expect(screen.getByRole('button', { name: 'Use retained.png' })).toBeVisible();
    expect(library.list).toHaveBeenCalledOnce();
    expect(select).not.toHaveBeenCalled();
});
