import type { CollectionPage } from '@signalsafe/learning-core/content/collectionPage';
import { StrictMode } from 'react';
import $ from 'jquery';
import type { AjaxOptions, DataFormat, Options, ProcessedResult } from 'select2';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CourseScenarioSelect } from '../../src/courses/CourseScenarioSelect.js';
import type { ContentClient } from '../../src/authoring/client.js';
import type {
    StaffCourseStep,
    StaffContentEntry,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { contentClientFixture } from './contentClientFixture.js';
import { dependency, LESSON_RELEASE } from './staffCourseFixture.js';
type Results = ProcessedResult<DataFormat>;
let configured: Options<DataFormat, Results> | undefined;
beforeEach(() => {
    configured = undefined;
    // Exercise the typed external Select2 adapter contract separately from the real-widget UI tests.
    vi.spyOn($.fn, 'select2').mockImplementation(function (
        this: JQuery,
        command?: Options<DataFormat, Results> | string,
    ) {
        if (typeof command === 'object') configured = command;
        return this;
    });
});
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});
function ajax(): AjaxOptions<DataFormat, Results> {
    if (!configured?.ajax) throw new Error('Expected Select2 AJAX configuration');
    return configured.ajax;
}
function transport(
    settings: JQuery.AjaxSettings,
    success: (data: Results) => undefined,
    failure: () => undefined,
): unknown {
    const send = ajax().transport;
    if (!send) throw new Error('Expected transport');
    return send(settings, success, failure);
}
const row: StaffContentEntry = {
    kind: 'scenario',
    record_id: LESSON_RELEASE,
    record_type: 'release',
    status: 'Published',
    title: 'Verify a request',
    version: 1,
    category: '',
    updated_at: '2026-01-01T00:00:00Z',
};
function fixture() {
    const read = vi.fn<ContentClient['contentPage']>().mockImplementation(async (_kind, _q) => ({
        items: [
            row,
            { ...row, record_type: 'draft', status: 'Draft' },
            { ...row, status: 'Withdrawn' },
        ],

        total: 21,
    }));
    const choose = vi
        .fn<ContentClient['courseDependency']>()
        .mockResolvedValue({ ...dependency, step_type: 'baseline_test' });
    const changed = vi.fn<(step: StaffCourseStep | null) => void>(),
        failed = vi.fn();
    const api = contentClientFixture({ contentPage: read, courseDependency: choose });
    const props = {
        api,
        kind: 'baseline_test' as const,
        label: 'Baseline scenario',
        value: null,
        disabled: false,
        onChange: changed,
        onFailure: failed,
    };
    return { read, choose, changed, failed, props, api };
}
function select() {
    const node = screen.getByLabelText('Baseline scenario', { selector: 'select' });
    if (!(node instanceof HTMLSelectElement)) throw new Error('Expected select');
    return node;
}
function option(id = LESSON_RELEASE) {
    const node = select();
    node.add(new Option('Candidate', id));
    fireEvent.change(node, { target: { value: id } });
}
it.each([
    undefined,
    'unexpected',
    { term: 1, page: '2' },
    { term: '', page: 0 },
    { term: '', page: 1.5 },
    { term: '', page: Number.NaN },
    { term: 'bank', page: 2 },
])(
    'normalizes typed SDK transport settings %j into an authenticated scenario query',
    async (data) => {
        const p = fixture();
        render(<CourseScenarioSelect {...p.props} />);
        const success = vi.fn<(value: Results) => undefined>(),
            failure = vi.fn<() => undefined>();
        transport({ data }, success, failure);
        await waitFor(() => expect(success).toHaveBeenCalledOnce());
        const query = p.read.mock.calls[0]?.[1];
        const hasSearch =
            typeof data === 'object' && data !== null && 'term' in data && data.term === 'bank';
        expect(query).toMatchObject({
            page: hasSearch ? 1 : 0,
            pageSize: 20,
            sort: [{ column: 'title', direction: 'asc' }],
        });
        expect(query?.filters).toEqual([
            { column: 'state', operator: 'equals', value: 'Published' },
            ...(hasSearch ? [{ column: 'title', operator: 'contains', value: 'bank' }] : []),
        ]);
        expect(success).toHaveBeenCalledWith({
            results: [{ id: LESSON_RELEASE, text: 'Verify a request · version 1' }],
            pagination: { more: !hasSearch },
        });
        expect(failure).not.toHaveBeenCalled();
    },
);
it('keeps SDK query defaults and result identity intact', () => {
    const p = fixture();
    render(<CourseScenarioSelect {...p.props} />);
    const adapter = ajax();
    if (typeof adapter.data !== 'function' || !adapter.processResults)
        throw new Error('Expected data/result adapters');
    expect(adapter.data({})).toEqual({ term: '', page: 1 });
    expect(adapter.data({ term: 'verify', page: 3 })).toEqual({ term: 'verify', page: 3 });
    const result: Results = { results: [], pagination: { more: false } };
    expect(adapter.processResults(result, {})).toBe(result);
});
it('reports current search failure and aborts a superseded request before accepting its result', async () => {
    const p = fixture();
    let resolve: (page: CollectionPage<StaffContentEntry>) => void = () => {
        throw new Error('missing request');
    };
    p.read.mockImplementationOnce(
        () =>
            new Promise<CollectionPage<StaffContentEntry>>((done) => {
                resolve = done;
            }),
    );
    const error = new Error('offline');
    p.read.mockRejectedValueOnce(error);
    render(<CourseScenarioSelect {...p.props} />);
    const first = vi.fn<(value: Results) => undefined>(),
        second = vi.fn<(value: Results) => undefined>(),
        failure = vi.fn<() => undefined>();
    transport({ data: { page: 1 } }, first, failure);
    const signal = p.read.mock.calls[0]?.[2];
    transport({ data: { page: 2 } }, second, failure);
    expect(signal?.aborted).toBe(true);
    await waitFor(() => expect(p.failed).toHaveBeenCalledWith(error));
    expect(failure).toHaveBeenCalledOnce();
    await act(async () => resolve({ items: [row], total: 1 }));
    expect(first).not.toHaveBeenCalled();
    expect(second).not.toHaveBeenCalled();
});
it('provides the SDK abort handle and ignores a rejection from an aborted search', async () => {
    const p = fixture();
    let reject: (error: Error) => void = () => {
        throw new Error('missing request');
    };
    p.read.mockImplementationOnce(
        () =>
            new Promise<CollectionPage<StaffContentEntry>>((_done, fail) => {
                reject = fail;
            }),
    );
    render(<CourseScenarioSelect {...p.props} />);
    const success = vi.fn<(value: Results) => undefined>(),
        failure = vi.fn<() => undefined>();
    const handle = transport({}, success, failure);
    if (
        typeof handle !== 'object' ||
        handle === null ||
        !('abort' in handle) ||
        typeof handle.abort !== 'function'
    )
        throw new Error('Expected SDK cancellation handle');
    handle.abort();
    expect(p.read.mock.calls[0]?.[2]?.aborted).toBe(true);
    await act(async () => reject(new Error('aborted')));
    expect(success).not.toHaveBeenCalled();
    expect(failure).not.toHaveBeenCalled();
    expect(p.failed).not.toHaveBeenCalled();
});
it.each([
    { ...dependency, step_type: 'baseline_test' as const, withdrawn_at: '2026-01-01T00:00:00Z' },
    { ...dependency, step_type: 'final_test' as const },
    {
        ...dependency,
        step_type: 'baseline_test' as const,
        content: { ...dependency.content, release_id: '00000000-0000-0000-0000-000000000090' },
    },
])(
    'preserves the previous selection when dependency identity or availability changes',
    async (value) => {
        const p = fixture();
        p.choose.mockResolvedValue(value);
        render(<CourseScenarioSelect {...p.props} />);
        option();
        expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');
        expect(p.changed).not.toHaveBeenCalled();
        expect(select()).toHaveValue('');
        expect(p.failed).toHaveBeenCalledOnce();
    },
);
it('updates the selected option and callback without remounting and supports clearing', async () => {
    const p = fixture();
    const view = render(
        <StrictMode>
            <CourseScenarioSelect {...p.props} />
        </StrictMode>,
    );
    option();
    await waitFor(() => expect(p.changed).toHaveBeenCalledOnce());
    const value = p.changed.mock.calls[0]?.[0];
    if (!value) throw new Error('Expected selected step');
    const next = vi.fn();
    view.rerender(
        <StrictMode>
            <CourseScenarioSelect
                {...p.props}
                value={{ ...value, name: 'Renamed selection' }}
                onChange={next}
            />
        </StrictMode>,
    );
    expect(select()).toHaveValue(LESSON_RELEASE);
    fireEvent.change(select(), { target: { value: '' } });
    expect(next).toHaveBeenCalledWith(null);
    expect(p.changed).toHaveBeenCalledOnce();
    view.unmount();
});
it('cancels in-flight selection on replacement and unmount without late notifications', async () => {
    const p = fixture();
    let complete: (value: Awaited<ReturnType<ContentClient['courseDependency']>>) => void = () => {
        throw new Error('missing request');
    };
    p.choose.mockImplementationOnce(
        () =>
            new Promise((done) => {
                complete = done;
            }),
    );
    const view = render(<CourseScenarioSelect {...p.props} />);
    option();
    const signal = p.choose.mock.calls[0]?.[2];
    fireEvent.change(select(), { target: { value: '' } });
    expect(signal?.aborted).toBe(true);
    await act(async () => complete({ ...dependency, step_type: 'baseline_test' }));
    expect(p.changed).toHaveBeenCalledWith(null);
    expect(p.changed).toHaveBeenCalledOnce();
    let reject: (error: Error) => void = () => {
        throw new Error('missing selection');
    };
    p.choose.mockImplementationOnce(
        () =>
            new Promise((_done, fail) => {
                reject = fail;
            }),
    );
    option();
    const last = p.choose.mock.calls[1]?.[2];
    view.unmount();
    expect(last?.aborted).toBe(true);
    await act(async () => reject(new Error('late')));
    expect(p.failed).not.toHaveBeenCalled();
});

it('inserts a retained exact scenario option before search results are available', () => {
    const p = fixture();
    const value: StaffCourseStep = {
        step_id: '00000000-0000-0000-0000-000000000091',
        order: 0,
        step_type: 'baseline_test',
        required: false,
        completion_mode: 'scenario',
        name: 'Retained baseline',
        description: '',
        content: { ...dependency.content },
    };
    render(<CourseScenarioSelect {...p.props} value={value} disabled />);
    expect(select()).toHaveValue(LESSON_RELEASE);
    expect(select()).toBeDisabled();
    expect(
        screen.getByRole('option', { name: 'Retained baseline · version 1' }),
    ).toBeInTheDocument();
});
