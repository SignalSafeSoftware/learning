import { useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
    SimulatorPagesPicker,
    SimulatorDefaultPage,
    type SimulatorPageLibrary,
} from '../../src/simulators/SimulatorPagesPicker.js';
const item = {
    id: 'one',
    key: 'mock_payment',
    name: 'Mock payment',
    url: 'https://mock.test/pay',
    content: '# Payment\n[Next](https://mock.test/next)',
};
const document = {
    simulator_json: {
        entry_point: { app: 'messages', screen: 'threads' },
        internet: { pages: [{ id: 'original', url: 'https://mock.test/home', title: 'Original' }] },
        messages: { keep: true },
    },
    content_json: { keep: 'metadata' },
};
function PagesEditorFields(
    props: Omit<Parameters<typeof SimulatorPagesPicker>[0], 'open' | 'onClose'>,
) {
    const [open, setOpen] = useState(false);
    return (
        <>
            <SimulatorDefaultPage
                document={props.document}
                onChange={props.onChange}
                disabled={props.disabled}
            />
            <button type="button" disabled={props.disabled} onClick={() => setOpen(true)}>
                Add browser content item
            </button>
            <SimulatorPagesPicker {...props} open={open} onClose={() => setOpen(false)} />
        </>
    );
}
describe('simulator Page selection', () => {
    it('copies catalogue content and retains manual pages and unrelated content', async () => {
        const api: SimulatorPageLibrary = {
            pinPage: vi.fn().mockResolvedValue({ id: 'a'.repeat(64), key: item.key }),
            pages: vi.fn().mockResolvedValue({ items: [item], total: 1 }),
        };
        const onChange = vi.fn();
        const { rerender } = render(
            <PagesEditorFields
                api={api}
                document={document}
                onChange={onChange}
                disabled={false}
            />,
        );
        fireEvent.click(screen.getByRole('button', { name: 'Add browser content item' }));
        expect(await screen.findByRole('columnheader', { name: 'Name' })).toBeInTheDocument();
        expect(screen.getByRole('columnheader', { name: 'URL' })).toBeInTheDocument();
        expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeInTheDocument();
        const includeButton = await screen.findByRole('button', { name: 'Include Mock payment' });
        expect(includeButton).not.toHaveTextContent('Include Mock payment');

        await act(async () => {
            fireEvent.click(includeButton);
        });
        const next = onChange.mock.calls[0]?.[0];
        expect(next.simulator_json.messages).toEqual({ keep: true });
        expect(next.simulator_json.entry_point).toEqual(document.simulator_json.entry_point);
        expect(next.content_json.keep).toBe('metadata');
        expect(next.simulator_json.internet.pages[0]).toEqual(
            document.simulator_json.internet.pages[0],
        );
        expect(next.simulator_json.internet.pages[1]).toEqual(
            expect.objectContaining({ title: item.name, url: item.url, layout: 'html' }),
        );
        expect(next.simulator_json.internet.pages[1].content).toBe(
            `page:mock_payment@${'a'.repeat(64)}`,
        );
        rerender(
            <PagesEditorFields api={api} document={next} onChange={onChange} disabled={false} />,
        );
        fireEvent.click(screen.getByRole('button', { name: 'Done' }));
        fireEvent.change(await screen.findByRole('combobox', { name: 'Default Internet page' }), {
            target: { value: next.simulator_json.internet.pages[1].id },
        });
        expect(onChange.mock.calls[1]?.[0].simulator_json.internet.pages[0].title).toBe(item.name);
        expect(screen.queryByRole('button', { name: 'Remove Mock payment' })).toBeNull();
        expect(onChange).toHaveBeenCalledTimes(2);
    });
    it('reports catalogue failures with a retry and never replaces saved pages', async () => {
        const api: SimulatorPageLibrary = {
            pinPage: vi.fn().mockResolvedValue({ id: 'a'.repeat(64), key: item.key }),
            pages: vi.fn().mockRejectedValue(new Error('offline')),
        };
        const onChange = vi.fn();
        render(
            <PagesEditorFields
                api={api}
                document={document}
                onChange={onChange}
                disabled={false}
            />,
        );
        fireEvent.click(screen.getByRole('button', { name: 'Add browser content item' }));
        expect(await screen.findByText('Pages could not be loaded.')).toBeInTheDocument();
        fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
        await waitFor(() => expect(api.pages).toHaveBeenCalledTimes(2));
        expect(onChange).not.toHaveBeenCalled();
    });
});
it('rejects duplicate mocked URLs without overwriting manually authored content', async () => {
    const api: SimulatorPageLibrary = {
        pinPage: vi.fn().mockResolvedValue({ id: 'a'.repeat(64), key: item.key }),
        pages: vi.fn().mockResolvedValue({
            items: [{ ...item, url: 'https://mock.test/home#form' }],
            total: 1,
        }),
    };
    const onChange = vi.fn();
    render(
        <PagesEditorFields api={api} document={document} onChange={onChange} disabled={false} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add browser content item' }));
    const include = await screen.findByRole('button', { name: 'Include Mock payment' });
    await act(async () => {
        fireEvent.click(include);
    });
    expect(screen.getByRole('alert')).toHaveTextContent('unique HTTP or HTTPS');
    expect(onChange).not.toHaveBeenCalled();
});
it('refreshes the saved copy only after an explicit author action', async () => {
    const api: SimulatorPageLibrary = {
        pinPage: vi.fn().mockResolvedValue({ id: 'a'.repeat(64), key: item.key }),
        pages: vi.fn().mockResolvedValue({ items: [item], total: 1 }),
    };
    const onChange = vi.fn();
    const saved = {
        ...document,
        simulator_json: {
            ...document.simulator_json,
            internet: {
                pages: [
                    {
                        id: 'saved',
                        title: 'Old content',
                        url: item.url,
                        layout: 'html',
                        content: '<p>Old copy</p>',
                    },
                ],
            },
        },
        content_json: { simulator_page_sources: { one: 'saved' } },
    };
    render(<PagesEditorFields api={api} document={saved} onChange={onChange} disabled={false} />);
    expect(api.pages).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Refresh Mock payment' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add browser content item' }));
    const refresh = await screen.findByRole('button', { name: 'Refresh Mock payment' });
    expect(onChange).not.toHaveBeenCalled();
    await act(async () => {
        fireEvent.click(refresh);
    });
    expect(onChange.mock.calls[0]?.[0].simulator_json.internet.pages).toHaveLength(1);
    expect(onChange.mock.calls[0]?.[0].simulator_json.internet.pages[0]).toEqual(
        expect.objectContaining({ id: 'saved', title: item.name }),
    );
});
it('keeps unavailable saved copies visible and disables editing with the simulator', async () => {
    const api: SimulatorPageLibrary = {
        pinPage: vi.fn().mockResolvedValue({ id: 'a'.repeat(64), key: item.key }),
        pages: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    };
    const saved = {
        ...document,
        content_json: { simulator_page_sources: { removed: 'original' } },
    };
    render(<PagesEditorFields api={api} document={saved} onChange={vi.fn()} disabled />);
    expect(api.pages).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Add browser content item' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Remove Original' })).toBeNull();
    expect(screen.getByRole('option', { name: 'Original' })).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toBeDisabled();
});
