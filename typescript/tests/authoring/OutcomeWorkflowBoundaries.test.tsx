import { StrictMode } from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type {
    OutcomePage,
    OutcomeRecord,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { OutcomesPage, type OutcomesClient } from '../../src/authoring/OutcomesPage.js';
import { useOutcomeOptions } from '../../src/authoring/useOutcomeOptions.js';
afterEach(() => vi.restoreAllMocks());
const outcome: OutcomeRecord = {
    id: '9',
    key: 'report',
    name: 'Reporting',
    color: '#198754',
    text_color: null,
    position: 0,
};
function page(): OutcomePage {
    return {
        items: [outcome],
        page: 0,
        pageSize: 50,
        total: 1,
        links: { first: '', self: '', last: '', next: null, previous: null },
    };
}
function fixture() {
    const read = vi.fn<OutcomesClient['outcomes']>().mockResolvedValue(page());
    const create = vi.fn<OutcomesClient['createOutcome']>().mockResolvedValue(outcome);
    const update = vi.fn<OutcomesClient['updateOutcome']>().mockResolvedValue(outcome);
    return {
        api: { outcomes: read, createOutcome: create, updateOutcome: update },
        read,
        create,
        update,
    };
}
function form() {
    const result = screen.getByLabelText('Outcome key').closest('form');
    if (!result) throw new Error('Expected outcome form');
    return result;
}
it('preserves edit values after a rejected save, reports failure and restores focus on cancel', async () => {
    const p = fixture(),
        failed = vi.fn(),
        error = new Error('service unavailable');
    p.update.mockRejectedValueOnce(error);
    render(<OutcomesPage api={p.api} onFailure={failed} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Reporting' }));
    fireEvent.change(screen.getByLabelText('Outcome name'), {
        target: { value: 'Correct reporting' },
    });
    fireEvent.submit(form());
    expect(await screen.findByRole('alert')).toHaveTextContent('Outcome could not be saved.');
    expect(failed).toHaveBeenCalledWith(error);
    expect(screen.getByLabelText('Outcome name')).toHaveValue('Correct reporting');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Edit Reporting' })).toHaveFocus(),
    );
});
it('validates programmatic form submission before calling a outcome mutation', async () => {
    const errors = vi.spyOn(console, 'error');
    const p = fixture();
    render(<OutcomesPage api={p.api} onFailure={vi.fn()} />);
    const create = await screen.findByRole('button', { name: 'Create outcome' });
    await act(async () => fireEvent.click(create));
    fireEvent.submit(form());
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a lowercase outcome key');
    expect(p.create).not.toHaveBeenCalled();
    expect(p.update).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
});
it('blocks repeated submits while saving and checks capability again before mutation', async () => {
    const p = fixture(),
        failed = vi.fn();
    let resolve: (value: OutcomeRecord) => void = () => {
        throw new Error('missing pending request');
    };
    p.update.mockImplementationOnce(
        () =>
            new Promise<OutcomeRecord>((done) => {
                resolve = done;
            }),
    );
    const view = render(<OutcomesPage api={p.api} onFailure={failed} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Reporting' }));
    view.rerender(<OutcomesPage api={p.api} onFailure={failed} canEdit={false} />);
    fireEvent.submit(form());
    expect(p.update).not.toHaveBeenCalled();
    view.rerender(<OutcomesPage api={p.api} onFailure={failed} canEdit />);
    fireEvent.submit(form());
    await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Save outcome' })).toBeDisabled(),
    );
    fireEvent.submit(form());
    expect(p.update).toHaveBeenCalledOnce();
    await act(async () => resolve(outcome));
    expect(await screen.findByRole('button', { name: 'Edit Reporting' })).toBeEnabled();
});
it('offers the outcome listing without edit actions for read-only capability', async () => {
    const p = fixture();
    render(<OutcomesPage api={p.api} onFailure={vi.fn()} canEdit={false} />);
    expect(await screen.findByText('Reporting')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Create outcome' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit Reporting' })).not.toBeInTheDocument();
});
it('aborts outcome-option reads and ignores a rejection after unmount', async () => {
    const p = fixture();
    let reject: (error: Error) => void = () => {
        throw new Error('missing request');
    };
    p.read.mockImplementationOnce(
        () =>
            new Promise<OutcomePage>((_resolve, fail) => {
                reject = fail;
            }),
    );
    const view = renderHook(() => useOutcomeOptions(p.api));
    const signal = p.read.mock.calls[0]?.[1];
    expect(signal?.aborted).toBe(false);
    view.unmount();
    expect(signal?.aborted).toBe(true);
    await act(async () => reject(new Error('late rejection')));
    expect(p.read).toHaveBeenCalledOnce();
});

it('serializes same-tick outcome submissions before disabled controls paint', async () => {
    const errors = vi.spyOn(console, 'error');
    const p = fixture();
    p.update.mockImplementation(() => new Promise(() => {}));
    render(<OutcomesPage api={p.api} onFailure={vi.fn()} />);
    const button = await screen.findByRole('button', { name: 'Edit Reporting' });
    await waitFor(() => expect(button).toBeEnabled());
    await act(async () => fireEvent.click(button));
    const target = form();
    act(() => {
        fireEvent.submit(target);
        fireEvent.submit(target);
    });
    expect(p.update).toHaveBeenCalledOnce();
    expect(errors).not.toHaveBeenCalled();
});

it('ignores a late outcome save failure after its editor unmounts', async () => {
    const p = fixture(),
        failed = vi.fn();
    let reject: (error: Error) => void = () => {
        throw new Error('Missing outcome write');
    };
    p.update.mockImplementationOnce(
        () =>
            new Promise((_done, fail) => {
                reject = fail;
            }),
    );
    const view = render(<OutcomesPage api={p.api} onFailure={failed} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Reporting' }));
    fireEvent.submit(form());
    expect(p.update).toHaveBeenCalledOnce();
    view.unmount();
    await act(async () => reject(new Error('late outcome failure')));
    expect(failed).not.toHaveBeenCalled();
});

it('finishes a durable outcome write without refreshing its unmounted listing', async () => {
    const p = fixture(),
        failed = vi.fn();
    let resolve: (value: OutcomeRecord) => void = () => {
        throw new Error('Missing outcome write');
    };
    p.update.mockImplementationOnce(
        () =>
            new Promise((done) => {
                resolve = done;
            }),
    );
    const view = render(<OutcomesPage api={p.api} onFailure={failed} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Reporting' }));
    fireEvent.submit(form());
    const reads = p.read.mock.calls.length;
    view.unmount();
    await act(async () => resolve(outcome));
    expect(p.update).toHaveBeenCalledOnce();
    expect(p.read).toHaveBeenCalledTimes(reads);
    expect(failed).not.toHaveBeenCalled();
});

it('keeps outcome saves active after StrictMode lifetime replay', async () => {
    const p = fixture(),
        failed = vi.fn();
    render(
        <StrictMode>
            <OutcomesPage api={p.api} onFailure={failed} />
        </StrictMode>,
    );
    const create = await screen.findByRole('button', { name: 'Create outcome' });
    await waitFor(() => expect(create).toBeEnabled());
    fireEvent.click(create);
    fireEvent.change(screen.getByLabelText('Outcome key'), { target: { value: 'report' } });
    fireEvent.change(screen.getByLabelText('Outcome name'), { target: { value: 'Reporting' } });
    fireEvent.submit(form());
    await waitFor(() =>
        expect(screen.queryByRole('heading', { name: 'Create outcome' })).not.toBeInTheDocument(),
    );
    expect(p.create).toHaveBeenCalledOnce();
    expect(failed).not.toHaveBeenCalled();
});

it('loads every outcome page and retries failed catalog reads', async () => {
    const p = fixture();
    p.read.mockRejectedValueOnce(new Error('offline'));
    const view = renderHook(() => useOutcomeOptions(p.api));
    await waitFor(() => expect(view.result.current.failed).toBe(true));
    p.read.mockResolvedValueOnce({ ...page(), total: 2 });
    p.read.mockResolvedValueOnce({ ...page(), items: [], total: 2, page: 1 });
    act(() => view.result.current.setRetry((value) => value + 1));
    await waitFor(() => expect(view.result.current.loading).toBe(false));
    expect(view.result.current.failed).toBe(false);
    expect(view.result.current.outcomes).toEqual([outcome]);
    expect(p.read.mock.calls.at(-1)?.[0].page).toBe(1);
});

it('ignores an outcome catalog response after its request was aborted', async () => {
    const p = fixture();
    let resolve: (value: OutcomePage) => void = () => {
        throw new Error('Missing read');
    };
    p.read.mockImplementationOnce(
        () =>
            new Promise((done) => {
                resolve = done;
            }),
    );
    const view = renderHook(() => useOutcomeOptions(p.api));
    view.unmount();
    await act(async () => resolve(page()));
    expect(p.read.mock.calls[0]?.[1]?.aborted).toBe(true);
});

it.each(['Auto', ''])(
    'clears an explicit foreground with %s while preserving the background',
    async (value) => {
        const p = fixture();
        p.read.mockResolvedValue({ ...page(), items: [{ ...outcome, text_color: 'light' }] });
        render(<OutcomesPage api={p.api} onFailure={vi.fn()} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Edit Reporting' }));
        expect(screen.getByLabelText('Outcome key')).toBeDisabled();
        fireEvent.change(screen.getByLabelText('Text color'), { target: { value } });
        fireEvent.submit(form());
        await waitFor(() =>
            expect(p.update).toHaveBeenCalledWith(
                '9',
                expect.objectContaining({ color: '#198754', text_color: null }),
            ),
        );
    },
);
