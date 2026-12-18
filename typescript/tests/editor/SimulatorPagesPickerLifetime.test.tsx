import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
    SimulatorPagesPicker,
    type SimulatorPageLibrary,
} from '../../src/simulators/SimulatorPagesPicker.js';
import { deferred } from '../scenarios/asyncFixture.js';

const item = {
    id: 'page',
    key: 'destination',
    name: 'Destination',
    url: 'https://mock.test/page',
    content: '# Destination',
};
type Version = Awaited<ReturnType<SimulatorPageLibrary['pinPage']>>;
function fixture() {
    const old = deferred<Version>(),
        current = deferred<Version>();
    const api: SimulatorPageLibrary = {
        pages: vi.fn().mockResolvedValue({ items: [item], total: 1 }),
        pinPage: vi
            .fn<SimulatorPageLibrary['pinPage']>()
            .mockReturnValueOnce(old.promise)
            .mockReturnValueOnce(current.promise),
    };
    return {
        old,
        current,
        api,
        document: {},
        onChange: vi.fn(),
        onClose: vi.fn(),
        open: true,
        disabled: false,
    };
}
async function clickInclude() {
    const button = await screen.findByRole('button', { name: 'Include Destination' });
    await act(async () => fireEvent.click(button));
}
for (const transition of ['close/reopen', 'disable/enable', 'document ABA'] as const)
    it.each(['success', 'rejection'] as const)(
        `isolates an old %s after ${transition}, including a new pending operation`,
        async (settlement) => {
            const props = fixture();
            const view = render(<SimulatorPagesPicker {...props} />);
            await clickInclude();
            expect(props.api.pinPage).toHaveBeenCalledOnce();
            if (transition === 'close/reopen')
                view.rerender(<SimulatorPagesPicker {...props} open={false} />);
            else if (transition === 'disable/enable')
                view.rerender(<SimulatorPagesPicker {...props} disabled />);
            else
                view.rerender(<SimulatorPagesPicker {...props} document={{ replacement: true }} />);
            view.rerender(<SimulatorPagesPicker {...props} />);
            const include = await screen.findByRole('button', { name: 'Include Destination' });
            await waitFor(() => expect(include).toBeEnabled());
            await act(async () => fireEvent.click(include));
            expect(props.api.pinPage).toHaveBeenCalledTimes(2);
            expect(include).toBeDisabled();
            await act(async () => {
                if (settlement === 'success')
                    props.old.resolve({ id: 'a'.repeat(64), key: item.key });
                else props.old.reject(new Error('Old request failed'));
            });
            expect(props.onChange).not.toHaveBeenCalled();
            expect(screen.queryByRole('alert')).not.toBeInTheDocument();
            expect(include).toBeDisabled();
            await act(async () => props.current.resolve({ id: 'b'.repeat(64), key: item.key }));
            expect(props.onChange).toHaveBeenCalledExactlyOnceWith(
                expect.objectContaining({
                    simulator_json: expect.objectContaining({
                        internet: {
                            pages: [
                                expect.objectContaining({
                                    content: `page:${item.key}@${'b'.repeat(64)}`,
                                }),
                            ],
                        },
                    }),
                }),
            );
            await waitFor(() => expect(include).toBeEnabled());
        },
    );

it('does not clear a new failure when an old successful operation finishes', async () => {
    const props = fixture();
    const view = render(<SimulatorPagesPicker {...props} />);
    await clickInclude();
    view.rerender(<SimulatorPagesPicker {...props} open={false} />);
    view.rerender(<SimulatorPagesPicker {...props} />);
    await clickInclude();
    await act(async () => props.current.reject(new Error('Current request failed')));
    expect(screen.getByRole('alert')).toHaveTextContent('version could not be retained');
    await act(async () => props.old.resolve({ id: 'a'.repeat(64), key: item.key }));
    expect(screen.getByRole('alert')).toHaveTextContent('version could not be retained');
    expect(props.onChange).not.toHaveBeenCalled();
});

it.each(['success', 'rejection'] as const)(
    'ignores an old %s after unmount',
    async (settlement) => {
        const props = fixture();
        const view = render(<SimulatorPagesPicker {...props} />);
        await clickInclude();
        view.unmount();
        await act(async () => {
            if (settlement === 'success') props.old.resolve({ id: 'a'.repeat(64), key: item.key });
            else props.old.reject(new Error('Unmounted request failed'));
        });
        expect(props.onChange).not.toHaveBeenCalled();
    },
);

it('blocks a queued include immediately after close before the parent commits its closed prop', async () => {
    const props = fixture();
    render(<SimulatorPagesPicker {...props} />);
    const include = await screen.findByRole('button', { name: 'Include Destination' });
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await act(async () => fireEvent.click(include));
    expect(props.onClose).toHaveBeenCalledOnce();
    expect(props.api.pinPage).not.toHaveBeenCalled();
});

it('ignores a load rejection after close is requested and reopens without its error', async () => {
    const props = fixture();
    const loaded = deferred<Awaited<ReturnType<SimulatorPageLibrary['pages']>>>();
    vi.mocked(props.api.pages).mockReturnValueOnce(loaded.promise);
    const view = render(<SimulatorPagesPicker {...props} />);
    await waitFor(() => expect(props.api.pages).toHaveBeenCalledOnce());
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await act(async () => loaded.reject(new Error('Closing request failed')));
    expect(screen.queryByText('Pages could not be loaded.')).not.toBeInTheDocument();
    view.rerender(<SimulatorPagesPicker {...props} open={false} />);
    view.rerender(<SimulatorPagesPicker {...props} />);
    expect(await screen.findByRole('button', { name: 'Include Destination' })).toBeEnabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('does not let a closing table retry clear its retained error before the parent closes it', async () => {
    const props = fixture();
    vi.mocked(props.api.pages).mockRejectedValueOnce(new Error('Library unavailable'));
    render(<SimulatorPagesPicker {...props} />);
    expect(await screen.findByText('Pages could not be loaded.')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    const retry = await screen.findByRole('button', { name: 'Retry' });
    await act(async () => fireEvent.click(retry));
    await waitFor(() => expect(props.api.pages).toHaveBeenCalledTimes(2));
    expect(screen.getByText('Pages could not be loaded.')).toBeVisible();
    expect(props.onChange).not.toHaveBeenCalled();
});
