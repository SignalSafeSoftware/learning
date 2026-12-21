import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SimulatorContentEditor } from '../../src/simulators/SimulatorContentEditor.js';
it('selects successive messages in one conversation and reopens the preview after returning to threads', async () => {
    const onChange = vi.fn();
    render(
        <SimulatorContentEditor
            disabled={false}
            text={JSON.stringify({
                simulator_json: { entry_point: { app: 'messages', screen: 'threads' } },
                content_json: {
                    simulator_conversations: [
                        {
                            id: 'alice',
                            contact_name: 'Alice Chen',
                            contact_number: '+12025550110',
                            last_at: '2026-11-09T16:00:00Z',
                            messages: [
                                {
                                    id: 'first',
                                    from: 'them',
                                    text: 'First authored message',
                                    timestamp: '2026-11-09T15:00:00Z',
                                },
                                {
                                    id: 'second',
                                    from: 'me',
                                    text: 'Second authored message',
                                    timestamp: '2026-11-09T16:00:00Z',
                                },
                            ],
                        },
                    ],
                },
            })}
            onChange={onChange}
        />,
    );
    const tree = within(screen.getByRole('tree', { name: 'Conversations' }));
    fireEvent.click(tree.getByRole('treeitem', { name: 'First authored message' }));
    expect(screen.getByLabelText('Text')).toHaveValue('First authored message');
    const preview = within(screen.getByRole('complementary', { name: 'Live simulator preview' }));
    await preview.findByText('First authored message');
    fireEvent.click(tree.getByRole('treeitem', { name: 'Second authored message' }));
    expect(screen.getByLabelText('Text')).toHaveValue('Second authored message');
    fireEvent.click(preview.getByRole('button', { name: 'Back' }));
    await preview.findByRole('searchbox', { name: 'Search threads' });
    fireEvent.click(tree.getByRole('treeitem', { name: 'First authored message' }));
    expect(screen.getByLabelText('Text')).toHaveValue('First authored message');
    await preview.findByText('First authored message');
    expect(onChange).not.toHaveBeenCalled();
});
