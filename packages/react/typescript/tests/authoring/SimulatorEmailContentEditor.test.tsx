import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { SimulatorEmailContentEditor } from '@signalsafe/simulator-editor-react/SimulatorEmailContentEditor';
import { simulatorPreviewData } from '../../src/simulators/preview/simulatorPreviewData.js';

it('uses fixed mailbox folders and preserves existing data when assigning an email to Draft', () => {
    const original = {
        folders: [{ id: 'inbox', name: 'Inbox', type: 'inbox' }],
        subject: 'Retained subject',
        messages: [
            {
                id: 'mail',
                folder_id: 'outbox',
                subject: 'Saved message',
                from: 'sender@example.test',
            },
        ],
    };
    let saved = original;
    function Editor() {
        const [value, setValue] = useState<unknown>(original);
        return (
            <SimulatorEmailContentEditor
                value={value}
                onChange={(next) => {
                    setValue(next);
                    if (typeof next === 'object' && next !== null) saved = { ...original, ...next };
                }}
            />
        );
    }
    render(<Editor />);
    expect(screen.queryByLabelText('Email folders')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Type')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Expand Sent' }));
    fireEvent.click(screen.getByRole('treeitem', { name: 'Saved message' }));
    const select = screen.getByRole('combobox', { name: 'Folder' });
    expect(select).toHaveValue('Sent');
    fireEvent.focus(select);
    expect(screen.getAllByRole('option').map((item) => item.textContent)).toEqual([
        'Inbox',
        'Draft',
        'Sent',
        'Trash',
    ]);
    fireEvent.change(select, { target: { value: 'drafts' } });
    fireEvent.keyDown(select, { key: 'Enter' });
    expect(saved.folders).toEqual(original.folders);
    expect(saved.subject).toBe(original.subject);
    expect(saved.messages[0]?.folder_id).toBe('drafts');
    expect(original.messages[0]?.folder_id).toBe('outbox');
    const preview = simulatorPreviewData({
        simulator_json: { entry_point: { app: 'email', screen: 'list' }, email: saved },
    });
    expect(preview.mail[0]?.folder).toBe('drafts');
});
