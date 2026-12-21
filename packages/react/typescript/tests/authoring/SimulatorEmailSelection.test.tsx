import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SimulatorContentEditor } from '../../src/simulators/SimulatorContentEditor.js';

it('opens successive authored emails and reopens the same email after Back without modifying the document', async () => {
    const onChange = vi.fn();
    render(
        <SimulatorContentEditor
            disabled={false}
            onChange={onChange}
            text={JSON.stringify({
                simulator_json: {
                    entry_point: { app: 'email', screen: 'list' },
                    email: {
                        messages: [
                            {
                                id: 'one',
                                subject: 'First email',
                                snippet: 'First email',
                                body: 'First authored body',
                                from: 'sender@example.test',
                                to: 'learner@example.test',
                                folder_id: 'inbox',
                                date_at: '2026-11-09T15:00:00Z',
                            },
                            {
                                id: 'two',
                                subject: 'Second email',
                                snippet: 'Second email',
                                body: 'Second authored body',
                                from: 'sender@example.test',
                                to: 'learner@example.test',
                                folder_id: 'inbox',
                                date_at: '2026-11-09T16:00:00Z',
                            },
                        ],
                    },
                },
            })}
        />,
    );
    const tree = within(await screen.findByRole('tree', { name: 'Emails' }));
    const preview = within(screen.getByRole('complementary', { name: 'Live simulator preview' }));
    fireEvent.click(tree.getByRole('treeitem', { name: 'First email' }));
    expect(screen.getByLabelText('Subject')).toHaveValue('First email');
    await preview.findByText('First authored body');
    fireEvent.click(tree.getByRole('treeitem', { name: 'Second email' }));
    expect(screen.getByLabelText('Subject')).toHaveValue('Second email');
    await preview.findByText('Second authored body');
    fireEvent.click(preview.getByRole('button', { name: 'Back' }));
    await preview.findByRole('button', { name: /^Inbox\s*2$/ });
    fireEvent.click(tree.getByRole('treeitem', { name: 'Second email' }));
    await preview.findByText('Second authored body');
    expect(onChange).not.toHaveBeenCalled();
});
