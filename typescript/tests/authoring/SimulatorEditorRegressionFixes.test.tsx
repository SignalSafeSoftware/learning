import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { SimulatorContentEditor } from '../../src/simulators/SimulatorContentEditor.js';
const stamp = '2026-11-10T12:00:00Z';
function setup() {
    function Editor() {
        const [text, setText] = useState(
            JSON.stringify({
                simulator_json: {
                    entry_point: { app: 'home', screen: 'home' },
                    internet: {
                        pages: [
                            {
                                id: 'support',
                                title: 'IT support',
                                url: 'https://device.example.test/support',
                                content: 'Support body',
                            },
                        ],
                    },
                    email: { messages: [] },
                },
                content_json: {
                    simulator_home: {
                        vault: { folders: ['Unfiled'], items: [] },
                        photos: {
                            items: [
                                {
                                    id: 'photo',
                                    title: 'Original photo',
                                    caption: '',
                                    asset: {
                                        name: 'test.png',
                                        mime: 'image/png',
                                        data: 'data:image/png;base64,AAAA',
                                    },
                                    original: {
                                        capturedAt: '',
                                        timeZone: '',
                                        latitude: null,
                                        longitude: null,
                                    },
                                    metadata: {
                                        capturedAt: '',
                                        timeZone: '',
                                        latitude: null,
                                        longitude: null,
                                    },
                                    createdAt: stamp,
                                    updatedAt: stamp,
                                },
                            ],
                        },
                    },
                },
            }),
        );
        return <SimulatorContentEditor text={text} onChange={setText} disabled={false} />;
    }
    render(<Editor />);
    return {
        shortcut: (name: string) =>
            fireEvent.click(
                within(
                    screen.getByRole('navigation', { name: 'Simulator content sections' }),
                ).getByRole('button', { name }),
            ),
        preview: () =>
            within(screen.getByRole('complementary', { name: 'Live simulator preview' })),
        fields: () => within(screen.getByRole('region', { name: 'Simulator content editor' })),
        tree: () => within(screen.getByRole('region', { name: 'Simulator collections' })),
    };
}
it.each([
    ['compose', 'New email'],
    ['outbox', 'Sent'],
    ['trash', 'Trash'],
])('opens the authored email %s starting screen', async (value, title) => {
    const view = setup();
    view.shortcut('Starting screen');
    fireEvent.change(screen.getByLabelText('Starting app'), { target: { value: 'email' } });
    fireEvent.change(screen.getByLabelText('Starting screen'), { target: { value } });
    expect(await view.preview().findByRole('heading', { name: title })).toBeDefined();
});
it('preserves the current browser preview when opening Starting screen and capturing it', async () => {
    const view = setup();
    view.shortcut('Browser pages');
    fireEvent.click(view.tree().getByRole('button', { name: 'IT support' }));
    view.shortcut('Starting screen');
    expect(view.preview().getByRole('searchbox', { name: 'Search or enter address' })).toHaveValue(
        'https://device.example.test/support',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Starting Page' }));
    expect(screen.getByLabelText('Starting app')).toHaveValue('internet');
    expect(screen.getByLabelText('Starting screen')).toHaveValue('support');
    expect(view.preview().getByRole('searchbox', { name: 'Search or enter address' })).toHaveValue(
        'https://device.example.test/support',
    );
});
it('opens new Vault folders immediately', async () => {
    const view = setup();
    view.shortcut('Vault');
    fireEvent.click(view.tree().getByRole('button', { name: 'Add vault folder' }));
    expect(await view.preview().findByRole('heading', { name: 'New folder' })).toBeDefined();
    expect(view.fields().getByLabelText('Folder name')).toHaveValue('New folder');
});
it('refreshes an open photo detail after authoring edits', async () => {
    const view = setup();
    view.shortcut('Photos');
    fireEvent.click(view.tree().getByRole('button', { name: 'Original photo' }));
    await view.preview().findByText('Original photo');
    fireEvent.change(view.fields().getByLabelText('Title'), { target: { value: 'Updated photo' } });
    expect(await view.preview().findByText('Updated photo')).toBeVisible();
});
it('refreshes the appearance form after an authored preset change', async () => {
    const view = setup();
    view.shortcut('Settings');
    fireEvent.change(view.fields().getByLabelText('Appearance preset'), {
        target: { value: 'sage' },
    });
    expect(await view.preview().findByLabelText('Theme')).toHaveValue('sage');
});
it('keeps a repeated collection screen selection valid', () => {
    setup().shortcut('Starting screen');
    fireEvent.change(screen.getByLabelText('Starting app'), { target: { value: 'email' } });
    for (const value of ['compose', 'list', 'list']) {
        fireEvent.change(screen.getByLabelText('Starting screen'), { target: { value } });
        expect(screen.getByLabelText('Starting screen')).toHaveValue(value);
    }
});
