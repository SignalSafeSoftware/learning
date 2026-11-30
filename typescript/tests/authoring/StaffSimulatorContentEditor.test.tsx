import { useState } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SimulatorContentEditor } from '../../src/simulators/SimulatorContentEditor.js';
afterEach(() => vi.restoreAllMocks());

vi.mock('../../src/simulators/SimulatorDeviceShell.js', () => ({ default: () => <div /> }));
it('preserves fixed menus and other content while editing section JSON', async () => {
    const errors = vi.spyOn(console, 'error');
    const menu = { main_menu_items: [{ id: 'home', app: 'home', label: 'Home' }] };
    const changed = vi.fn();
    const validity = vi.fn();
    function Editor() {
        const [text, setText] = useState(
            JSON.stringify({
                key: 'retained',
                device_contract: 'retained-contract',
                simulator_json: {
                    device: menu,
                    entry_point: { app: 'email', screen: 'list' },
                    email: { messages: [] },
                },
                variants: [{ key: 'untouched' }],
            }),
        );
        return (
            <SimulatorContentEditor
                text={text}
                disabled={false}
                onValidityChange={validity}
                onChange={(next) => {
                    changed(next);
                    setText(next);
                }}
            />
        );
    }
    render(<Editor />);
    expect(screen.queryByRole('button', { name: 'Directory' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Device' })).not.toBeInTheDocument();
    expect(screen.queryByText('Main menu items')).not.toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Email' })));
    fireEvent.click(screen.getByRole('tab', { name: 'JSON' }));
    const editor = screen.getByLabelText('Simulator content JSON');
    fireEvent.change(editor, {
        target: {
            value: '{"messages":[{"id":"mail","subject":"Edited","from":"sender@example.test","folder_id":"inbox"}]}',
        },
    });
    const saved = JSON.parse(changed.mock.calls[changed.mock.calls.length - 1]?.[0]);
    expect(saved.simulator_json.device).toEqual(menu);
    expect(saved.device_contract).toBe('retained-contract');
    expect(saved.variants).toEqual([{ key: 'untouched' }]);
    expect(saved.simulator_json.email.messages[0].subject).toBe('Edited');
    fireEvent.click(screen.getByRole('treeitem', { name: 'Edited' }));
    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Panel edit' } });
    expect(JSON.parse((editor as HTMLTextAreaElement).value).messages[0].subject).toBe(
        'Panel edit',
    );
    fireEvent.change(editor, { target: { value: '{unfinished' } });
    expect(screen.getByRole('alert')).toHaveTextContent('Enter valid JSON');
    expect(validity).toHaveBeenLastCalledWith(false);
    expect(changed).toHaveBeenCalledTimes(2);
    await act(async () => fireEvent.change(editor, { target: { value: '{"messages":[]}' } }));
    expect(validity).toHaveBeenLastCalledWith(true);
    expect(errors).not.toHaveBeenCalled();
});

it('hides the redundant SMS snippet while retaining it in unchanged draft data', () => {
    render(
        <SimulatorContentEditor
            text={JSON.stringify({
                simulator_json: {
                    messages: {
                        thread_detail: {
                            id: 'one',
                            messages: [{ from: 'them', text: 'Latest message' }],
                        },
                        threads: [{ id: 'one', snippet: 'Old summary' }],
                    },
                },
            })}
            disabled={false}
            onChange={vi.fn()}
        />,
    );
    expect(screen.queryByLabelText('Snippet')).not.toBeInTheDocument();
    expect(screen.getByRole('tree', { name: 'Conversations' })).toBeInTheDocument();
    expect(screen.getByRole('treeitem', { name: 'Latest message' })).toBeInTheDocument();
});

it('updates the authoring panel when navigating inside the preview and retains Starting screen editing', async () => {
    const changed = vi.fn();
    render(
        <SimulatorContentEditor
            text={JSON.stringify({
                simulator_json: {
                    entry_point: { app: 'home', screen: 'home' },
                    home: {},
                    internet: {
                        pages: [
                            {
                                id: 'portal',
                                title: 'Company website',
                                url: 'https://example.test',
                                content: 'Page',
                            },
                        ],
                    },
                },
            })}
            disabled={false}
            onChange={changed}
        />,
    );
    const preview = screen.getByRole('complementary', { name: 'Live simulator preview' });
    fireEvent.click(within(preview).getByRole('button', { name: 'Internet' }));
    expect(await screen.findByRole('region', { name: 'Browser content panel' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Company website' })).toBeInTheDocument();
    const shortcuts = screen.getByRole('navigation', { name: 'Simulator content sections' });
    expect(within(shortcuts).getByRole('button', { name: 'Browser pages' })).toHaveAttribute(
        'aria-current',
        'true',
    );
    fireEvent.click(within(shortcuts).getByRole('button', { name: 'Starting screen' }));
    expect(await screen.findByLabelText('Starting app')).toHaveValue('home');
    expect(screen.getByLabelText('Starting screen')).toHaveValue('home');
    expect(changed).not.toHaveBeenCalled();
});

it('follows initial Email and opened mailbox records into the matching authoring fields', async () => {
    const changed = vi.fn();
    render(
        <SimulatorContentEditor
            disabled={false}
            onChange={changed}
            text={JSON.stringify({
                simulator_json: {
                    entry_point: { app: 'email', screen: 'list' },
                    email: {
                        messages: [
                            {
                                id: 'one',
                                subject: 'First email',
                                body: 'First content',
                                from: 'one@example.test',
                                date_at: '2026-11-08T15:00:00Z',
                                folder_id: 'inbox',
                            },
                            {
                                id: 'two',
                                subject: 'Second email',
                                body: 'Second content',
                                from: 'two@example.test',
                                date_at: '2026-11-08T16:00:00Z',
                                folder_id: 'inbox',
                            },
                        ],
                    },
                },
            })}
        />,
    );
    expect(await screen.findByRole('region', { name: 'Emails panel' })).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Conversations panel' })).not.toBeInTheDocument();
    const preview = within(screen.getByRole('complementary', { name: 'Live simulator preview' }));
    fireEvent.click(await preview.findByRole('button', { name: /Inbox/ }));
    fireEvent.click(await preview.findByRole('button', { name: /First email/ }));
    expect(await screen.findByLabelText('Subject')).toHaveValue('First email');
    expect(screen.getByLabelText('Body')).toHaveValue('First content');
    fireEvent.click(preview.getByRole('button', { name: 'Back' }));
    fireEvent.click(await preview.findByRole('button', { name: /Second email/ }));
    expect(await screen.findByLabelText('Subject')).toHaveValue('Second email');
    expect(screen.getByLabelText('Body')).toHaveValue('Second content');
    expect(changed).not.toHaveBeenCalled();
});
