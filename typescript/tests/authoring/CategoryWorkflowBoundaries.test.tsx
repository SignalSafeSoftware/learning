import { StrictMode } from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type {
    CategoryPage,
    CategoryRecord,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { CategoriesPage, type CategoriesClient } from '../../src/authoring/CategoriesPage.js';
import { CategoriesSelect } from '../../src/authoring/CategoriesSelect.js';
import { useCategoryOptions } from '../../src/authoring/useCategoryOptions.js';
afterEach(() => vi.restoreAllMocks());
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
const category: CategoryRecord = {
    id: '9',
    key: 'report',
    name: 'Reporting',
    description: '# Safely report',
};
function page(): CategoryPage {
    return {
        items: [category],
        page: 0,
        pageSize: 50,
        total: 1,
        links: { first: '', self: '', last: '', next: null, previous: null },
    };
}
function fixture() {
    const read = vi.fn<CategoriesClient['categories']>().mockResolvedValue(page());
    const create = vi.fn<CategoriesClient['createCategory']>().mockResolvedValue(category);
    const update = vi.fn<CategoriesClient['updateCategory']>().mockResolvedValue(category);
    return {
        api: { categories: read, createCategory: create, updateCategory: update },
        read,
        create,
        update,
    };
}
function form() {
    const result = screen.getByLabelText('Category key').closest('form');
    if (!result) throw new Error('Expected category form');
    return result;
}
it('preserves edit values after a rejected save, reports failure and restores focus on cancel', async () => {
    const p = fixture(),
        failed = vi.fn(),
        error = new Error('service unavailable');
    p.update.mockRejectedValueOnce(error);
    render(<CategoriesPage api={p.api} onFailure={failed} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Reporting' }));
    fireEvent.change(screen.getByLabelText('Category name'), {
        target: { value: 'Correct reporting' },
    });
    fireEvent.submit(form());
    expect(await screen.findByRole('alert')).toHaveTextContent('Category could not be saved.');
    expect(failed).toHaveBeenCalledWith(error);
    expect(screen.getByLabelText('Category name')).toHaveValue('Correct reporting');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Edit Reporting' })).toHaveFocus(),
    );
});
it('validates programmatic form submission before calling a category mutation', async () => {
    const errors = vi.spyOn(console, 'error');
    const p = fixture();
    render(<CategoriesPage api={p.api} onFailure={vi.fn()} />);
    const create = await screen.findByRole('button', { name: 'Create category' });
    await act(async () => fireEvent.click(create));
    fireEvent.submit(form());
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a category key and name');
    expect(p.create).not.toHaveBeenCalled();
    expect(p.update).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
});
it('blocks repeated submits while saving and checks capability again before mutation', async () => {
    const p = fixture(),
        failed = vi.fn();
    let resolve: (value: CategoryRecord) => void = () => {
        throw new Error('missing pending request');
    };
    p.update.mockImplementationOnce(
        () =>
            new Promise<CategoryRecord>((done) => {
                resolve = done;
            }),
    );
    const view = render(<CategoriesPage api={p.api} onFailure={failed} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Reporting' }));
    view.rerender(<CategoriesPage api={p.api} onFailure={failed} canEdit={false} />);
    fireEvent.submit(form());
    expect(p.update).not.toHaveBeenCalled();
    view.rerender(<CategoriesPage api={p.api} onFailure={failed} canEdit />);
    fireEvent.submit(form());
    await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Save category' })).toBeDisabled(),
    );
    fireEvent.submit(form());
    expect(p.update).toHaveBeenCalledOnce();
    await act(async () => resolve(category));
    expect(await screen.findByRole('button', { name: 'Edit Reporting' })).toBeEnabled();
});
it('offers the category listing without edit actions for read-only capability', async () => {
    const p = fixture();
    render(<CategoriesPage api={p.api} onFailure={vi.fn()} canEdit={false} />);
    expect(await screen.findByText('Reporting')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Create category' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit Reporting' })).not.toBeInTheDocument();
});
it('retries a failed Select2 category load through its visible action', async () => {
    const p = fixture();
    p.read.mockRejectedValueOnce(new Error('offline'));
    render(
        <>
            <label htmlFor="retry-categories">Category keys</label>
            <CategoriesSelect
                api={p.api}
                id="retry-categories"
                value={['old-key']}
                onChange={vi.fn()}
            />
        </>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByLabelText('Category keys')).toBeEnabled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(p.read).toHaveBeenCalledTimes(2);
});
it('aborts category-option reads and ignores a rejection after unmount', async () => {
    const p = fixture();
    let reject: (error: Error) => void = () => {
        throw new Error('missing request');
    };
    p.read.mockImplementationOnce(
        () =>
            new Promise<CategoryPage>((_resolve, fail) => {
                reject = fail;
            }),
    );
    const view = renderHook(() => useCategoryOptions(p.api));
    const signal = p.read.mock.calls[0]?.[1];
    expect(signal?.aborted).toBe(false);
    view.unmount();
    expect(signal?.aborted).toBe(true);
    await act(async () => reject(new Error('late rejection')));
    expect(p.read).toHaveBeenCalledOnce();
});

it('maintains one real category widget through StrictMode, rerender and unmount', async () => {
    const p = fixture(),
        changed = vi.fn();
    const view = render(
        <StrictMode>
            <CategoriesSelect api={p.api} id="strict-categories" value={[]} onChange={changed} />
        </StrictMode>,
    );
    await waitFor(() => expect(document.querySelectorAll('.select2-container')).toHaveLength(1));
    view.rerender(
        <StrictMode>
            <CategoriesSelect
                api={p.api}
                id="strict-categories"
                value={['report']}
                onChange={changed}
            />
        </StrictMode>,
    );
    await waitFor(() => expect(document.querySelector('select')).toHaveValue(['report']));
    expect(changed).not.toHaveBeenCalled();
    expect(document.querySelectorAll('.select2-container')).toHaveLength(1);
    view.unmount();
    expect(document.querySelectorAll('.select2-container')).toHaveLength(0);
});

it('serializes same-tick category submissions before disabled controls paint', async () => {
    const errors = vi.spyOn(console, 'error');
    const p = fixture();
    p.update.mockImplementation(() => new Promise(() => {}));
    render(<CategoriesPage api={p.api} onFailure={vi.fn()} />);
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

it('ignores a late category save failure after its editor unmounts', async () => {
    const p = fixture(),
        failed = vi.fn();
    let reject: (error: Error) => void = () => {
        throw new Error('Missing category write');
    };
    p.update.mockImplementationOnce(
        () =>
            new Promise((_done, fail) => {
                reject = fail;
            }),
    );
    const view = render(<CategoriesPage api={p.api} onFailure={failed} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Reporting' }));
    fireEvent.submit(form());
    expect(p.update).toHaveBeenCalledOnce();
    view.unmount();
    await act(async () => reject(new Error('late category failure')));
    expect(failed).not.toHaveBeenCalled();
});

it('finishes a durable category write without refreshing its unmounted listing', async () => {
    const p = fixture(),
        failed = vi.fn();
    let resolve: (value: CategoryRecord) => void = () => {
        throw new Error('Missing category write');
    };
    p.update.mockImplementationOnce(
        () =>
            new Promise((done) => {
                resolve = done;
            }),
    );
    const view = render(<CategoriesPage api={p.api} onFailure={failed} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit Reporting' }));
    fireEvent.submit(form());
    const reads = p.read.mock.calls.length;
    view.unmount();
    await act(async () => resolve(category));
    expect(p.update).toHaveBeenCalledOnce();
    expect(p.read).toHaveBeenCalledTimes(reads);
    expect(failed).not.toHaveBeenCalled();
});

it('keeps category saves active after StrictMode lifetime replay', async () => {
    const p = fixture(),
        failed = vi.fn();
    render(
        <StrictMode>
            <CategoriesPage api={p.api} onFailure={failed} />
        </StrictMode>,
    );
    const create = await screen.findByRole('button', { name: 'Create category' });
    await waitFor(() => expect(create).toBeEnabled());
    fireEvent.click(create);
    fireEvent.change(screen.getByLabelText('Category key'), { target: { value: 'report' } });
    fireEvent.change(screen.getByLabelText('Category name'), { target: { value: 'Reporting' } });
    fireEvent.submit(form());
    await waitFor(() =>
        expect(screen.queryByRole('heading', { name: 'Create category' })).not.toBeInTheDocument(),
    );
    expect(p.create).toHaveBeenCalledOnce();
    expect(failed).not.toHaveBeenCalled();
});
