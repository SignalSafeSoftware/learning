import { useContext } from 'react';
import { fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { BrowserPageContentContext } from '@signalsafe/simulator-react/apps/browser/BrowserPageContent';
import { SimulatorPageVersions } from '../../src/simulators/SimulatorPageVersions.js';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import { writePageCanvas } from '../../src/pages/pageCanvas.js';
it('renders retained canvas content through the shared renderer and preserves browser navigation', async () => {
    const read = vi.fn().mockResolvedValue({
        id: 'version',
        key: 'page',
        content: writePageCanvas({
            version: 1,
            blocks: [
                {
                    ...createBootstrapBlock('Text', 'link'),
                    props: {
                        ...createBootstrapBlock('Text', 'link').props,
                        text: '<a href="https://mock.test/destination">Destination</a>',
                        format: 'html',
                    },
                },
            ],
        }),
    });
    const hook = renderHook(() => useContext(BrowserPageContentContext), {
        wrapper: ({ children }) => (
            <SimulatorPageVersions read={read}>{children}</SimulatorPageVersions>
        ),
    });
    const resolver = hook.result.current;
    if (!resolver) throw new Error('Missing resolver');
    const result = await resolver('page', 'version', new AbortController().signal);
    if (typeof result === 'string') throw new Error('Expected live canvas component');
    const navigate = vi.fn();
    render(result.render(navigate));
    const link = await screen.findByRole('link', { name: 'Destination' });
    await waitFor(() => expect(link).toHaveAttribute('href', '#'));
    fireEvent.click(link);
    expect(navigate).toHaveBeenCalledWith('https://mock.test/destination');
});
