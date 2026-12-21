import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LessonSimulatorPicker } from '../../src/lessons/editor/LessonSimulatorPicker.js';
import {
    LessonSimulatorLibraryContext,
    createLessonSimulatorSnapshot,
    resolveSlideSimulator,
    type LessonSimulatorLibrary,
    type LessonSimulatorPage,
    type LessonSimulatorSnapshot,
} from '../../src/lessons/editor/LessonSimulatorLibrary.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';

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

const sourceId = '48d1d49b-284c-4b81-bce4-8129e146c331';
const option = { id: `staff-draft:${sourceId}`, label: 'Saved simulator' };

function snapshot() {
    return createLessonSimulatorSnapshot(
        { entry_point: { app: 'home', screen: 'home' } },
        {},
        {
            kind: 'staff-draft',
            draft_id: sourceId,
            template_id: '48d1d49b-284c-4b81-bce4-8129e146c332',
            updated_at: '2026-11-22T12:00:00Z',
            name: option.label,
        },
    );
}

function picker(library: LessonSimulatorLibrary) {
    const document = createSlideDocument();
    const slideId = document.lesson.slides[0]?.id;
    if (!slideId) throw new Error('Missing fixture slide');
    const change = vi.fn<Parameters<typeof LessonSimulatorPicker>[0]['onChange']>();
    render(
        <LessonSimulatorLibraryContext.Provider value={library}>
            <LessonSimulatorPicker document={document} slideId={slideId} onChange={change} />
        </LessonSimulatorLibraryContext.Provider>,
    );
    return { document, slideId, change };
}

function nativeStatus(text: string) {
    const status = screen.getByRole('status');
    expect(status.tagName).toBe('OUTPUT');
    expect(status).not.toHaveAttribute('role');
    expect(status).toHaveTextContent(text);
    expect(status.parentElement?.tagName).toBe('P');
    expect(status.parentElement).not.toHaveAttribute('role');
    expect(status.parentElement).not.toHaveAttribute('class');
    return status;
}

it('retains native feedback through deferred listing and a successful empty result', async () => {
    const pending = deferred<LessonSimulatorPage>();
    const list = vi.fn<LessonSimulatorLibrary['list']>().mockReturnValue(pending.promise);
    const { change } = picker({ list, load: vi.fn<LessonSimulatorLibrary['load']>() });
    nativeStatus('Loading saved simulators…');
    expect(list).toHaveBeenCalledWith(0, expect.any(AbortSignal));
    await act(async () => pending.resolve({ options: [] }));
    nativeStatus('No saved simulators are available.');
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(change).not.toHaveBeenCalled();
});

it('keeps listing errors separate from status and retries with the same accessible controls', async () => {
    const failed = deferred<LessonSimulatorPage>();
    const retried = deferred<LessonSimulatorPage>();
    const list = vi
        .fn<LessonSimulatorLibrary['list']>()
        .mockReturnValueOnce(failed.promise)
        .mockReturnValueOnce(retried.promise);
    const { change } = picker({ list, load: vi.fn<LessonSimulatorLibrary['load']>() });
    nativeStatus('Loading saved simulators…');
    await act(async () => failed.reject(new Error('Listing unavailable')));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Saved simulators could not be loaded.');
    fireEvent.click(screen.getByRole('button', { name: 'Retry saved simulators' }));
    nativeStatus('Loading saved simulators…');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await act(async () => retried.resolve({ options: [option] }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: option.label })).toBeInTheDocument();
    expect(change).not.toHaveBeenCalled();
});

it('cancels pending selection outside the status and ignores its late successful response', async () => {
    const pending = deferred<LessonSimulatorSnapshot>();
    const list = vi.fn<LessonSimulatorLibrary['list']>().mockResolvedValue({ options: [option] });
    const load = vi.fn<LessonSimulatorLibrary['load']>().mockReturnValue(pending.promise);
    const { document, change } = picker({ list, load });
    const before = JSON.stringify(document);
    await screen.findByRole('option', { name: option.label });
    fireEvent.change(screen.getByRole('combobox', { name: 'Saved simulator' }), {
        target: { value: option.id },
    });
    const status = nativeStatus('Loading simulator…');
    const cancel = screen.getByRole('button', { name: 'Cancel simulator selection' });
    expect(status).not.toContainElement(cancel);
    const signal = load.mock.calls[0]?.[1];
    expect(signal?.aborted).toBe(false);
    fireEvent.click(cancel);
    expect(signal?.aborted).toBe(true);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await act(async () => pending.resolve(snapshot()));
    expect(change).not.toHaveBeenCalled();
    expect(JSON.stringify(document)).toBe(before);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('removes pending selection feedback after failure without changing the embedded document', async () => {
    const pending = deferred<LessonSimulatorSnapshot>();
    const list = vi.fn<LessonSimulatorLibrary['list']>().mockResolvedValue({ options: [option] });
    const load = vi.fn<LessonSimulatorLibrary['load']>().mockReturnValue(pending.promise);
    const { document, change } = picker({ list, load });
    const before = JSON.stringify(document);
    await screen.findByRole('option', { name: option.label });
    fireEvent.change(screen.getByLabelText('Saved simulator'), { target: { value: option.id } });
    nativeStatus('Loading simulator…');
    await act(async () => pending.reject(new Error('Snapshot unavailable')));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Your current simulator is unchanged.');
    expect(change).not.toHaveBeenCalled();
    expect(JSON.stringify(document)).toBe(before);
});

it('commits a successful deferred selection exactly once and removes its loading feedback', async () => {
    const pending = deferred<LessonSimulatorSnapshot>();
    const list = vi.fn<LessonSimulatorLibrary['list']>().mockResolvedValue({ options: [option] });
    const load = vi.fn<LessonSimulatorLibrary['load']>().mockReturnValue(pending.promise);
    const { document, slideId, change } = picker({ list, load });
    const before = JSON.stringify(document);
    await screen.findByRole('option', { name: option.label });
    fireEvent.change(screen.getByLabelText('Saved simulator'), { target: { value: option.id } });
    nativeStatus('Loading simulator…');
    const saved = snapshot();
    await act(async () => pending.resolve(saved));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(change).toHaveBeenCalledTimes(1);
    const call = change.mock.calls[0];
    if (!call) throw new Error('Missing change callback');
    expect(resolveSlideSimulator(call[0], slideId)).toEqual(saved);
    expect(call[1]).toBe('Change saved simulator');
    expect(JSON.stringify(document)).toBe(before);
});
