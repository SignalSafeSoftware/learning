import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LessonSimulatorPicker } from '../../src/lessons/editor/LessonSimulatorPicker.js';
import {
    LessonSimulatorLibraryContext,
    createLessonSimulatorSnapshot,
    setSlideSimulatorSnapshot,
    type LessonSimulatorLibrary,
    type LessonSimulatorPage,
    type LessonSimulatorSnapshot,
} from '../../src/lessons/editor/LessonSimulatorLibrary.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';

afterEach(cleanup);
function deferred<Value>() {
    let complete: (value: Value) => void = () => {
        throw new Error('Promise not initialized');
    };
    let fail: (reason: unknown) => void = () => {
        throw new Error('Promise not initialized');
    };
    const promise = new Promise<Value>((resolve, reject) => {
        complete = resolve;
        fail = reject;
    });
    return {
        promise,
        resolve: (value: Value) => complete(value),
        reject: (reason: unknown) => fail(reason),
    };
}
const draftId = '48d1d49b-284c-4b81-bce4-8129e146c331';
const first = { id: `staff-draft:${draftId}`, label: 'First' };
const second = {
    id: 'staff-draft:48d1d49b-284c-4b81-bce4-8129e146c332',
    label: 'Second',
};
function saved(id = draftId) {
    return createLessonSimulatorSnapshot(
        { entry_point: { app: 'home', screen: 'home' } },
        {},
        {
            kind: 'staff-draft',
            draft_id: id,
            template_id: draftId,
            updated_at: '2026-11-22T12:00:00Z',
            name: 'Saved',
        },
    );
}
function mount(library: LessonSimulatorLibrary) {
    const document = createSlideDocument();
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing fixture slide');
    const change = vi.fn<Parameters<typeof LessonSimulatorPicker>[0]['onChange']>();
    const element = (
        <LessonSimulatorLibraryContext.Provider value={library}>
            <LessonSimulatorPicker document={document} slideId={slide.id} onChange={change} />
        </LessonSimulatorLibraryContext.Provider>
    );
    return { ...render(element), change, document, slideId: slide.id };
}
it.each(['resolve', 'reject'] as const)(
    'ignores an aborted initial listing %s after unmount',
    async (result) => {
        const pending = deferred<LessonSimulatorPage>();
        const list = vi.fn<LessonSimulatorLibrary['list']>().mockReturnValue(pending.promise);
        const host = mount({ list, load: vi.fn<LessonSimulatorLibrary['load']>() });
        const signal = list.mock.calls[0]?.[1];
        host.unmount();
        expect(signal?.aborted).toBe(true);
        await act(async () => {
            if (result === 'resolve') pending.resolve({ options: [first] });
            else pending.reject(new Error('Late network failure'));
        });
        expect(host.change).not.toHaveBeenCalled();
        expect(screen.queryByRole('option', { name: 'First' })).not.toBeInTheDocument();
    },
);
it('deduplicates successive pages and preserves existing options after a later page fails', async () => {
    const page = deferred<LessonSimulatorPage>();
    const list = vi
        .fn<LessonSimulatorLibrary['list']>()
        .mockResolvedValueOnce({ options: [first], nextPage: 1 })
        .mockReturnValueOnce(page.promise)
        .mockRejectedValueOnce(new Error('Page unavailable'));
    mount({ list, load: vi.fn<LessonSimulatorLibrary['load']>() });
    fireEvent.click(await screen.findByRole('button', { name: 'Load more simulators' }));
    expect(screen.getByRole('button', { name: 'Load more simulators' })).toBeDisabled();
    await act(async () => page.resolve({ options: [first, second], nextPage: 2 }));
    expect(screen.getAllByRole('option', { name: 'First' })).toHaveLength(1);
    expect(screen.getByRole('option', { name: 'Second' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Load more simulators' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
        'More simulators could not be loaded.',
    );
    expect(screen.getByRole('option', { name: 'First' })).toBeInTheDocument();
    expect(list.mock.calls.map(([index]) => index)).toEqual([0, 1, 2]);
});
it.each(['resolve', 'reject'] as const)(
    'ignores an aborted pagination %s after unmount',
    async (result) => {
        const pending = deferred<LessonSimulatorPage>();
        const list = vi
            .fn<LessonSimulatorLibrary['list']>()
            .mockResolvedValueOnce({ options: [first], nextPage: 1 })
            .mockReturnValueOnce(pending.promise);
        const host = mount({ list, load: vi.fn<LessonSimulatorLibrary['load']>() });
        fireEvent.click(await screen.findByRole('button', { name: 'Load more simulators' }));
        const signal = list.mock.calls[1]?.[1];
        host.unmount();
        expect(signal?.aborted).toBe(true);
        await act(async () =>
            result === 'resolve'
                ? pending.resolve({ options: [second] })
                : pending.reject(new Error('Late page failure')),
        );
        expect(host.change).not.toHaveBeenCalled();
    },
);
it('rejects a mismatched saved-source response and suppresses an explicitly cancelled failure', async () => {
    const pending = deferred<LessonSimulatorSnapshot>();
    const load = vi
        .fn<LessonSimulatorLibrary['load']>()
        .mockResolvedValueOnce(saved('48d1d49b-284c-4b81-bce4-8129e146c333'))
        .mockReturnValueOnce(pending.promise);
    const host = mount({
        list: vi.fn<LessonSimulatorLibrary['list']>().mockResolvedValue({ options: [first] }),
        load,
    });
    await screen.findByRole('option', { name: 'First' });
    fireEvent.change(screen.getByLabelText('Saved simulator'), {
        target: { value: first.id },
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
        'Your current simulator is unchanged.',
    );
    fireEvent.change(screen.getByLabelText('Saved simulator'), {
        target: { value: first.id },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel simulator selection' }));
    await act(async () => pending.reject(new Error('Cancelled request failed')));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(host.change).not.toHaveBeenCalled();
});

it('ignores the current saved source whether listed or represented only by its snapshot', async () => {
    const base = createSlideDocument();
    const slide = base.lesson.slides[0];
    if (!slide) throw new Error('Missing fixture slide');
    const document = setSlideSimulatorSnapshot(base, slide.id, saved());
    if (!document) throw new Error('Missing saved fixture');
    for (const options of [[first], []]) {
        const load = vi.fn<LessonSimulatorLibrary['load']>();
        const library = {
            list: vi.fn<LessonSimulatorLibrary['list']>().mockResolvedValue({ options }),
            load,
        };
        const view = render(
            <LessonSimulatorLibraryContext.Provider value={library}>
                <LessonSimulatorPicker document={document} slideId={slide.id} onChange={vi.fn()} />
            </LessonSimulatorLibraryContext.Provider>,
        );
        await act(async () => {});
        fireEvent.change(screen.getByLabelText('Saved simulator'), {
            target: { value: first.id },
        });
        expect(load).not.toHaveBeenCalled();
        view.unmount();
    }
});
it('does not restore a slide deleted by the author while its picker is still mounted', async () => {
    const document = createSlideDocument();
    const change = vi.fn();
    const load = vi.fn<LessonSimulatorLibrary['load']>().mockResolvedValue(saved());
    render(
        <LessonSimulatorLibraryContext.Provider
            value={{
                list: vi
                    .fn<LessonSimulatorLibrary['list']>()
                    .mockResolvedValue({ options: [first] }),
                load,
            }}
        >
            <LessonSimulatorPicker document={document} slideId="deleted-slide" onChange={change} />
        </LessonSimulatorLibraryContext.Provider>,
    );
    await screen.findByRole('option', { name: 'First' });
    fireEvent.change(screen.getByLabelText('Saved simulator'), {
        target: { value: first.id },
    });
    await act(async () => {});
    fireEvent.change(screen.getByLabelText('Saved simulator'), {
        target: { value: '' },
    });
    expect(load).toHaveBeenCalledOnce();
    expect(change).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
