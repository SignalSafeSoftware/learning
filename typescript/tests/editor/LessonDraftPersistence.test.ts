import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    useLessonDraftSave,
    type LessonDraftStore,
} from '../../src/lessons/editor/useLessonDraftSave.js';

type Document = Readonly<{ title: string }>;
type Result = Readonly<{ draft_id: string }>;
function pendingSave() {
    let resolve!: (value: Result) => void;
    let reject!: (error: unknown) => void;
    const promise = new Promise<Result>((success, failure) => {
        resolve = success;
        reject = failure;
    });
    return { promise, resolve, reject };
}
function createStore(
    save = vi
        .fn<LessonDraftStore<Document, Result>['save']>()
        .mockResolvedValue({ draft_id: 'saved' }),
) {
    return {
        save,
        validate: vi.fn((document: Document) => document.title.length > 0),
        isRejected: vi.fn((error: unknown) => error instanceof RangeError),
    };
}
afterEach(() => {
    cleanup();
    vi.useRealTimers();
});
describe('draft persistence lifecycle', () => {
    it('debounces edits and acknowledges only the document snapshot actually sent', async () => {
        vi.useFakeTimers();
        const request = pendingSave();
        const store = createStore(vi.fn().mockReturnValue(request.promise));
        const initial = { title: 'initial' };
        const edited = { title: 'edited' };
        const latest = { title: 'latest' };
        const view = renderHook(
            ({ document, enabled }) => useLessonDraftSave(store, document, enabled),
            { initialProps: { document: initial, enabled: true } },
        );
        expect(view.result.current).toMatchObject({
            dirty: false,
            savedAt: null,
            savedId: undefined,
        });
        view.rerender({ document: edited, enabled: false });
        await act(() => vi.advanceTimersByTimeAsync(2000));
        expect(store.save).not.toHaveBeenCalled();
        view.rerender({ document: edited, enabled: true });
        await act(() => vi.advanceTimersByTimeAsync(1000));
        view.rerender({ document: latest, enabled: true });
        await act(() => vi.advanceTimersByTimeAsync(1999));
        expect(store.save).not.toHaveBeenCalled();
        await act(() => vi.advanceTimersByTimeAsync(1));
        expect(store.save).toHaveBeenCalledWith(latest, expect.any(AbortSignal));
        expect(view.result.current.saving).toBe(true);
        view.rerender({ document: edited, enabled: true });
        await act(async () => {
            request.resolve({ draft_id: 'one' });
            await request.promise;
        });
        expect(view.result.current).toMatchObject({
            dirty: true,
            saving: false,
            failed: false,
            savedId: 'one',
        });
        expect(view.result.current.savedAt).toBeInstanceOf(Date);
    });
    it('coalesces concurrent explicit saves into the in-flight request', async () => {
        const request = pendingSave();
        const store = createStore(vi.fn().mockReturnValue(request.promise));
        const view = renderHook(() => useLessonDraftSave(store, { title: 'current' }, false));
        let first!: Promise<Result | undefined>, second!: Promise<Result | undefined>;
        act(() => {
            first = view.result.current.save({ title: 'first' });
            second = view.result.current.save({ title: 'second' });
        });
        expect(store.save).toHaveBeenCalledTimes(1);
        await act(async () => {
            request.resolve({ draft_id: 'shared' });
            expect(await first).toEqual({ draft_id: 'shared' });
            expect(await second).toEqual({ draft_id: 'shared' });
        });
        expect(view.result.current.savedId).toBe('shared');
    });
    it('retains an uncertain snapshot for an idempotent retry, then permits new edits', async () => {
        const store = createStore(
            vi
                .fn()
                .mockRejectedValueOnce(new Error('network unavailable'))
                .mockResolvedValue({ draft_id: 'recovered' }),
        );
        const view = renderHook(() => useLessonDraftSave(store, { title: 'current' }, false));
        const uncertain = { title: 'uncertain' };
        await act(async () => {
            expect(await view.result.current.save(uncertain)).toBeUndefined();
        });
        expect(view.result.current).toMatchObject({
            failed: true,
            saving: false,
            failureMessage: 'Save could not be confirmed. Retry save before reviewing or leaving.',
        });
        await act(async () => {
            await view.result.current.save({ title: 'newer' });
        });
        expect(store.save.mock.calls[1]?.[0]).toEqual(uncertain);
        expect(view.result.current.failed).toBe(false);
        await act(async () => {
            await view.result.current.save({ title: 'newest' });
        });
        expect(store.save.mock.calls[2]?.[0]).toEqual({ title: 'newest' });
    });
    it('clears rejected snapshots and reports validation failures without a request', async () => {
        const store = createStore(
            vi
                .fn()
                .mockRejectedValueOnce(new RangeError('rejected'))
                .mockResolvedValue({ draft_id: 'fixed' }),
        );
        const view = renderHook(() => useLessonDraftSave(store, { title: 'current' }, false));
        await act(async () => {
            await view.result.current.save({ title: 'rejected' });
        });
        expect(view.result.current.failureMessage).toBe(
            'Draft was rejected. Check field lengths and values, then retry save.',
        );
        await act(async () => {
            await view.result.current.save({ title: '' });
        });
        expect(store.save).toHaveBeenCalledTimes(1);
        expect(view.result.current.failureMessage).toBe(
            'Draft was not saved. Check field lengths and values, then retry save.',
        );
        await act(async () => {
            await view.result.current.save({ title: 'fixed' });
        });
        expect(store.save.mock.calls[1]?.[0]).toEqual({ title: 'fixed' });
    });
    it.each(['resolve', 'reject'] as const)(
        'aborts unmounted work and ignores a late %s',
        async (settle) => {
            const request = pendingSave();
            const store = createStore(vi.fn().mockReturnValue(request.promise));
            const view = renderHook(() => useLessonDraftSave(store, { title: 'current' }, false));
            let save!: Promise<Result | undefined>;
            act(() => {
                save = view.result.current.save({ title: 'pending' });
            });
            const signal = store.save.mock.calls[0]?.[1];
            const saveAgain = view.result.current.save;
            view.unmount();
            expect(signal?.aborted).toBe(true);
            await act(async () => {
                if (settle === 'resolve') request.resolve({ draft_id: 'late' });
                else request.reject(new Error('late'));
                expect(await save).toBeUndefined();
            });
            expect(await saveAgain({ title: 'unmounted' })).toBeUndefined();
            expect(store.save).toHaveBeenCalledTimes(1);
            expect(store.isRejected).not.toHaveBeenCalled();
        },
    );
});
