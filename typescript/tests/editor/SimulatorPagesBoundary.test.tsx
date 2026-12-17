import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
    SimulatorDefaultPage,
    SimulatorPagesPicker,
    type SimulatorPageLibrary,
} from '../../src/simulators/SimulatorPagesPicker.js';
const item = {
    id: 'one',
    key: 'one',
    name: 'Example',
    url: 'https://example.test/page',
    content: 'Example',
};
function api(url = item.url): SimulatorPageLibrary {
    return {
        pages: vi.fn().mockResolvedValue({ items: [{ ...item, url }], total: 1 }),
        pinPage: vi.fn().mockResolvedValue({ id: 'a'.repeat(64), key: 'one' }),
    };
}
it.each([
    {},
    { simulator_json: { internet: {} } },
    { simulator_json: { internet: { pages: [null, false] } } },
])('shows an empty default for incomplete browser documents %j', (document) => {
    const changed = vi.fn();
    render(<SimulatorDefaultPage document={document} disabled={false} onChange={changed} />);
    expect(screen.getByRole('option')).toHaveTextContent('No pages included');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'missing' } });
    expect(changed).not.toHaveBeenCalled();
});
it('changes Internet starting targets while preserving URL-only page labels', () => {
    const changed = vi.fn();
    render(
        <SimulatorDefaultPage
            document={{
                simulator_json: {
                    entry_point: { app: 'internet', screen: 'a' },
                    internet: {
                        pages: [
                            { id: 'a', url: 'https://a.test' },
                            { id: 'b', title: 'Second' },
                        ],
                    },
                },
            }}
            disabled={false}
            onChange={changed}
        />,
    );
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'b' } });
    expect(changed).toHaveBeenCalledWith(
        expect.objectContaining({
            simulator_json: expect.objectContaining({
                entry_point: { app: 'internet', screen: 'b' },
            }),
        }),
    );
});
it.each(['not a URL', 'ftp://example.test/page', 'https://user:password@example.test/page'])(
    'rejects unsafe mocked destination %s before retaining content',
    async (url) => {
        const library = api(url),
            changed = vi.fn();
        render(
            <SimulatorPagesPicker
                open
                onClose={vi.fn()}
                api={library}
                document={{}}
                disabled={false}
                onChange={changed}
            />,
        );
        fireEvent.click(await screen.findByRole('button', { name: 'Include Example' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('unique HTTP or HTTPS');
        expect(library.pinPage).not.toHaveBeenCalled();
        expect(changed).not.toHaveBeenCalled();
    },
);
it('reports failed retention without changing the simulator', async () => {
    const library = api(),
        changed = vi.fn();
    vi.mocked(library.pinPage).mockRejectedValue(new Error('offline'));
    render(
        <SimulatorPagesPicker
            open
            onClose={vi.fn()}
            api={library}
            document={{}}
            disabled={false}
            onChange={changed}
        />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Include Example' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be retained');
    expect(changed).not.toHaveBeenCalled();
});
it.each(['closed', 'replaced', 'disabled'] as const)(
    'discards a retained page after the picker is %s',
    async (change) => {
        const library = api(),
            changed = vi.fn();
        let finish: ((value: { id: string; key: string }) => void) | undefined;
        vi.mocked(library.pinPage).mockImplementation(
            () =>
                new Promise((resolve) => {
                    finish = resolve;
                }),
        );
        const document = {},
            props = {
                open: true,
                onClose: vi.fn(),
                api: library,
                document,
                disabled: false,
                onChange: changed,
            };
        const view = render(<SimulatorPagesPicker {...props} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Include Example' }));
        await waitFor(() => expect(library.pinPage).toHaveBeenCalledOnce());
        view.rerender(
            <SimulatorPagesPicker
                {...props}
                open={change !== 'closed'}
                document={change === 'replaced' ? { changed: true } : document}
                disabled={change === 'disabled'}
            />,
        );
        await act(async () => finish?.({ id: 'a'.repeat(64), key: 'one' }));
        expect(changed).not.toHaveBeenCalled();
    },
);
it('includes the first page into an incomplete Internet starting target', async () => {
    const changed = vi.fn();
    render(
        <SimulatorPagesPicker
            open
            onClose={vi.fn()}
            api={api()}
            document={{ simulator_json: { entry_point: { app: 'internet', screen: 'missing' } } }}
            disabled={false}
            onChange={changed}
        />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Include Example' }));
    await waitFor(() => expect(changed).toHaveBeenCalledOnce());
    expect(changed).toHaveBeenCalledWith(
        expect.objectContaining({
            simulator_json: expect.objectContaining({
                entry_point: expect.objectContaining({
                    app: 'internet',
                    screen: expect.stringMatching(/^page-/),
                }),
            }),
        }),
    );
});
it('ignores malformed authored URLs while adding a library page and repairs an absent starting screen', async () => {
    const changed = vi.fn();
    render(
        <SimulatorPagesPicker
            open
            onClose={vi.fn()}
            api={api()}
            document={{
                simulator_json: {
                    entry_point: { app: 'internet', screen: 'missing' },
                    internet: { pages: [{ url: 42 }, { id: 'manual', url: false }] },
                },
                content_json: { simulator_page_sources: { one: 'missing' } },
            }}
            disabled={false}
            onChange={changed}
        />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Include Example' }));
    await waitFor(() => expect(changed).toHaveBeenCalledOnce());
    expect(changed).toHaveBeenCalledWith(
        expect.objectContaining({
            simulator_json: expect.objectContaining({
                entry_point: { app: 'internet', screen: 'landing' },
            }),
        }),
    );
});
it('updates a URL-only default without inventing an Internet entry point', () => {
    const changed = vi.fn();
    render(
        <SimulatorDefaultPage
            document={{
                simulator_json: {
                    internet: {
                        pages: [{ title: 'No identity' }, { id: 'next', url: 'https://next.test' }],
                    },
                },
            }}
            disabled={false}
            onChange={changed}
        />,
    );
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'next' } });
    expect(changed).toHaveBeenCalledWith({
        simulator_json: {
            internet: {
                pages: [{ id: 'next', url: 'https://next.test' }, { title: 'No identity' }],
            },
        },
    });
});
it('refreshes an included page while retaining every other authored browser page', async () => {
    const changed = vi.fn();
    const other = { id: 'other', url: 'https://other.test', title: 'Other' };
    render(
        <SimulatorPagesPicker
            open
            onClose={vi.fn()}
            api={api()}
            document={{
                simulator_json: { internet: { pages: [{ id: 'saved', url: item.url }, other] } },
                content_json: { simulator_page_sources: { one: 'saved' } },
            }}
            disabled={false}
            onChange={changed}
        />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Refresh Example' }));
    await waitFor(() => expect(changed).toHaveBeenCalledOnce());
    expect(changed).toHaveBeenCalledWith(
        expect.objectContaining({
            simulator_json: expect.objectContaining({
                internet: {
                    pages: [
                        expect.objectContaining({
                            id: 'saved',
                            content: `page:one@${'a'.repeat(64)}`,
                        }),
                        other,
                    ],
                },
            }),
        }),
    );
});
