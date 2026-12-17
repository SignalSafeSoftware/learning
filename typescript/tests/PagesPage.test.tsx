import $ from 'jquery';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { PagesPage, type PagesClient } from '../src/pages/PagesPage.js';
import { renderAuthoring as render } from './authoring/authoringRenderFixture.js';
import type { CategoriesClient } from '../src/authoring/CategoriesPage.js';
import type { PageRecord } from '@signalsafe/learning-core/contracts/authoring/types';

vi.mock('../src/pages/PageContentWorkspace.js', () => ({
    PageContentWorkspace: ({
        content,
        title,
        disabled,
        onChange,
        onTitleChange,
        onSave,
        onBack,
    }: Readonly<{
        content: string;
        title: string;
        disabled?: boolean;
        onChange: (value: string) => void;
        onTitleChange: (value: string) => void;
        onSave: (content: string, title: string) => void;
        onBack: () => void;
    }>) => (
        <>
            <label>
                Page editor title
                <input value={title} onChange={(event) => onTitleChange(event.target.value)} />
            </label>
            <label>
                Page content
                <textarea
                    disabled={disabled}
                    value={content}
                    onChange={(event) => onChange(event.target.value)}
                />
            </label>
            <button type="button" onClick={onBack}>
                Page properties
            </button>
            <button type="button" onClick={() => onSave(content, title)}>
                Save page
            </button>
            <button
                type="button"
                onClick={() => onSave(`${content} committed`, `${title} committed`)}
            >
                Commit inspector page
            </button>
        </>
    ),
}));
const page: PageRecord = {
    id: '7',
    key: 'account',
    name: 'Account page',
    url: 'https://account.example.test',
    content: '# Account',
    categories: [],
};
const categoryApi: Pick<CategoriesClient, 'categories'> = {
    categories: vi.fn<CategoriesClient['categories']>().mockResolvedValue({
        items: [{ id: '1', key: 'security', name: 'Security', description: '' }],
        total: 1,
    }),
};
function fixture() {
    let stored = page;
    return {
        pages: vi
            .fn<PagesClient['pages']>()
            .mockImplementation(async () => ({ items: [stored], total: 1 })),
        createPage: vi.fn<PagesClient['createPage']>().mockImplementation(async (values) => {
            stored = { ...values, id: '8', categories: values.categories ?? [] };
            return stored;
        }),
        updatePage: vi.fn<PagesClient['updatePage']>().mockImplementation(async (_id, values) => {
            stored = { ...stored, ...values, categories: values.categories ?? stored.categories };
            return stored;
        }),
    };
}
it('saves and reopens edits through the existing catalog and content-editor workflow', async () => {
    const api = fixture();
    render(<PagesPage api={api} categoryApi={categoryApi} onFailure={vi.fn()} />);
    const edit = await screen.findByRole('button', { name: 'Edit Account page' });
    expect(screen.getByText(page.url)).toBeVisible();
    await act(async () => fireEvent.click(edit));
    expect(screen.getByLabelText('Page key')).toBeDisabled();
    await screen.findByText('Security', { selector: 'option' });
    const categories = document.querySelector<HTMLSelectElement>('select[multiple]');
    if (!categories) throw new Error('Missing category selector');
    await act(async () => {
        $(categories).val(['security']).trigger('change');
    });
    expect(screen.queryByLabelText('Page content')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Page name'), { target: { value: 'New account' } });
    fireEvent.change(screen.getByLabelText('Mocked website URL'), {
        target: { value: 'https://account.example.test/sign-in' },
    });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Edit content' })));
    expect(screen.getByLabelText('Page content')).toHaveValue('# Account');
    fireEvent.change(screen.getByLabelText('Page content'), {
        target: { value: '# Updated content' },
    });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Page properties' })));
    expect(screen.getByLabelText('Page name')).toHaveValue('New account');
    expect(screen.getByLabelText('Mocked website URL')).toHaveValue(
        'https://account.example.test/sign-in',
    );
    expect(screen.queryByLabelText('Page content')).not.toBeInTheDocument();
    expect(api.updatePage).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Edit content' })));
    expect(screen.getByLabelText('Page content')).toHaveValue('# Updated content');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save page' })));
    await waitFor(() =>
        expect(api.updatePage).toHaveBeenCalledWith('7', {
            key: 'account',
            name: 'New account',
            url: 'https://account.example.test/sign-in',
            content: '# Updated content',
            categories: ['security'],
        }),
    );
    expect(api.pages.mock.calls.length).toBeGreaterThan(1);
    await act(async () =>
        fireEvent.click(await screen.findByRole('button', { name: 'Edit New account' })),
    );
    expect(screen.getByLabelText('Page name')).toHaveValue('New account');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Edit content' })));
    expect(screen.getByLabelText('Page content')).toHaveValue('# Updated content');
});
it('keeps authored edits after save failure and prevents script URLs before dispatch', async () => {
    const api = fixture();
    const onFailure = vi.fn();
    api.updatePage.mockRejectedValue(new Error('unavailable'));
    render(<PagesPage api={api} categoryApi={categoryApi} onFailure={onFailure} />);
    const edit = await screen.findByRole('button', { name: 'Edit Account page' });
    await act(async () => fireEvent.click(edit));
    const form = screen.getByLabelText('Page key').closest('form');
    if (!form) throw new Error('Missing Page editor form');
    fireEvent.change(screen.getByLabelText('Mocked website URL'), {
        target: { value: 'javascript:alert(1)' },
    });
    await act(async () => fireEvent.submit(form));
    expect(api.updatePage).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('HTTP or HTTPS');
    fireEvent.change(screen.getByLabelText('Mocked website URL'), { target: { value: page.url } });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Edit content' })));
    fireEvent.change(screen.getByLabelText('Page content'), {
        target: { value: 'Retain this edit' },
    });
    await act(async () => fireEvent.submit(form));
    expect(screen.getByRole('alert')).toHaveTextContent('Page could not be saved.');
    expect(screen.getByLabelText('Page content')).toHaveValue('Retain this edit');
    expect(onFailure).toHaveBeenCalledOnce();
});
it('offers create and cancel while read-only users have no row editing actions', async () => {
    const api = fixture();
    const view = render(<PagesPage api={api} categoryApi={categoryApi} onFailure={vi.fn()} />);
    await screen.findByRole('button', { name: 'Edit Account page' });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Create page' })));
    expect(screen.getByLabelText('Page key')).toBeEnabled();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Cancel' })));
    expect(api.createPage).not.toHaveBeenCalled();
    view.unmount();
    render(<PagesPage api={api} categoryApi={categoryApi} onFailure={vi.fn()} canEdit={false} />);
    await screen.findByText(page.url);
    expect(screen.queryByRole('button', { name: 'Edit Account page' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create page' })).not.toBeInTheDocument();
});

it('commits the editor latest content and title before creating and reopening a Page', async () => {
    const api = fixture();
    render(<PagesPage api={api} categoryApi={categoryApi} onFailure={vi.fn()} />);
    await screen.findByRole('button', { name: 'Edit Account page' });
    fireEvent.click(screen.getByRole('button', { name: 'Create page' }));
    fireEvent.change(screen.getByLabelText('Page key'), { target: { value: 'new_page' } });
    fireEvent.change(screen.getByLabelText('Page name'), { target: { value: 'New page' } });
    fireEvent.change(screen.getByLabelText('Mocked website URL'), {
        target: { value: 'https://example.test/new' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Edit content' }));
    fireEvent.change(screen.getByLabelText('Page editor title'), {
        target: { value: 'Edited page title' },
    });
    await act(async () =>
        fireEvent.click(screen.getByRole('button', { name: 'Commit inspector page' })),
    );
    await waitFor(() =>
        expect(api.createPage).toHaveBeenCalledWith({
            key: 'new_page',
            name: 'Edited page title committed',
            url: 'https://example.test/new',
            content: ' committed',
            categories: [],
        }),
    );
    await act(async () =>
        fireEvent.click(
            await screen.findByRole('button', { name: 'Edit Edited page title committed' }),
        ),
    );
    expect(screen.getByLabelText('Page name')).toHaveValue('Edited page title committed');
    fireEvent.click(screen.getByRole('button', { name: 'Edit content' }));
    expect(screen.getByLabelText('Page content')).toHaveValue(' committed');
});
