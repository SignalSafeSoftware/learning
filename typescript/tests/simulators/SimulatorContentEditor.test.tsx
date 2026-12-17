import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type {
    SimulatorEditorProps,
    SimulatorEditorSection,
} from '@signalsafe/simulator-editor-react/editorTypes';
import { SimulatorContentEditor } from '../../src/simulators/SimulatorContentEditor.js';
const edits: readonly [SimulatorEditorSection, unknown][] = [
    ['home', { photos: { items: [] } }],
    ['vault', { folders: ['Evidence'], items: [] }],
    ['settings', { theme: 'night' }],
    ['photos', { items: [] }],
    ['messages', []],
    ['contacts', []],
    ['entry_point', { app: 'home', screen: 'home' }],
    ['email', { messages: [] }],
    ['phone', { calls: [] }],
    ['internet', { pages: [] }],
];
vi.mock('@signalsafe/simulator-editor-react/SimulatorEditor', () => ({
    SimulatorEditor: (props: SimulatorEditorProps) => (
        <section aria-label="Shared content editor boundary">
            {props.properties}
            {props.sectionExtras?.internet}
            {props.sectionCollectionExtras?.internet}
            <button onClick={() => props.onAddCollection?.internet?.()}>Choose library page</button>
            <output aria-label="Known preview contacts">{props.contacts?.length}</output>
            {edits.map(([section, value]) => (
                <button
                    key={section}
                    disabled={props.disabled}
                    onClick={() => props.onChange(section, value)}
                >
                    Edit {section} contract
                </button>
            ))}
            {props.renderPreview({
                onShortcutChange: vi.fn(),
                onSectionNavigate: vi.fn(),
                onEmailSelect: vi.fn(),
            })}
            {props.renderJsonEditor?.({
                value: '{}',
                onChange: vi.fn(),
                disabled: false,
                ariaLabel: 'Registered JSON editor',
                invalid: false,
            })}
            <button onClick={() => props.onViewChange?.('json')}>Open controlled JSON</button>
        </section>
    ),
}));
vi.mock('../../src/simulators/SimulatorContentPreview.js', () => ({
    SimulatorContentPreview: () => <p>Validated shared preview boundary</p>,
}));
function host(
    content: unknown = {
        simulator_json: { entry_point: { app: 'home', screen: 'home' } },
        content_json: { retained: 'original' },
    },
) {
    const changed = vi.fn<(text: string) => void>();
    function Host() {
        const [text, setText] = useState(JSON.stringify(content));
        return (
            <SimulatorContentEditor
                text={text}
                disabled={false}
                propertyHeader={<span>Simulation metadata</span>}
                onChange={(value) => {
                    changed(value);
                    setText(value);
                }}
            />
        );
    }
    render(<Host />);
    return changed;
}
it.each(edits.map(([section]) => section))(
    'preserves document ownership while updating the SDK %s section',
    (section) => {
        const changed = host();
        fireEvent.click(screen.getByRole('button', { name: `Edit ${section} contract` }));
        expect(changed).toHaveBeenCalledOnce();
        const text = changed.mock.calls[0]?.[0];
        if (!text) throw new Error('Missing changed content');
        expect(JSON.parse(text)).toMatchObject({ content_json: { retained: 'original' } });
        if (['home', 'vault', 'settings', 'photos'].includes(section))
            expect(text).toContain('simulator_home');
        else if (section === 'messages') expect(text).toContain('simulator_conversations');
        else expect(text).toContain(section);
    },
);
it.each([
    'null',
    '[]',
    '{unfinished',
    '{"__proto__":{}}',
    '{"simulator_json":{"phone":{"calls":"invalid"}}}',
])('preserves unfinished or rejected JSON for recovery: %s', (text) => {
    const changed = vi.fn();
    render(<SimulatorContentEditor text={text} disabled={false} onChange={changed} />);
    const field = screen.getByLabelText('Template content JSON');
    expect(field).toHaveValue(text);
    fireEvent.change(field, { target: { value: '{recovered draft' } });
    expect(changed).toHaveBeenCalledWith('{recovered draft');
    expect(
        screen.queryByRole('region', { name: 'Shared content editor boundary' }),
    ).not.toBeInTheDocument();
});
it('surfaces invalid device preview guidance without discarding editable template metadata', () => {
    render(<SimulatorContentEditor text="{}" disabled={false} onChange={vi.fn()} />);
    expect(
        screen.getByText('Complete valid device content to preview the simulator.'),
    ).toBeVisible();
    expect(screen.getByLabelText('Known preview contacts')).toHaveTextContent('0');
    expect(screen.getByLabelText('Registered JSON editor')).toBeInTheDocument();
});
it('migrates legacy call content for the package editor without changing the original text', () => {
    const text = JSON.stringify({
        simulator_json: {
            entry_point: { app: 'phone', screen: 'history' },
            phone: {
                history: [{ id: 'legacy', direction: 'in', timestamp: '2026-01-01T00:00:00Z' }],
            },
        },
    });
    const changed = vi.fn();
    render(<SimulatorContentEditor text={text} disabled={false} onChange={changed} />);
    expect(screen.getByText('Validated shared preview boundary')).toBeVisible();
    expect(changed).not.toHaveBeenCalled();
    expect(text).toContain('history');
});
it('forwards controlled view and validity ports while retaining metadata fields', () => {
    const page = vi.fn(),
        changed = vi.fn();
    render(
        <SimulatorContentEditor
            text={JSON.stringify({
                key: 'original',
                simulator_json: {
                    entry_point: { app: 'home', screen: 'home' },
                    contacts: [{ id: 'contact', display_name: 'Authored contact' }],
                },
            })}
            disabled={false}
            view="properties"
            onViewChange={page}
            onValidityChange={vi.fn()}
            onJsonValidityChange={vi.fn()}
            propertyHeader={<span>Metadata header</span>}
            onChange={changed}
        />,
    );
    expect(screen.getByLabelText('Known preview contacts')).toHaveTextContent('1');
    fireEvent.click(screen.getByRole('button', { name: 'Open controlled JSON' }));
    expect(page).toHaveBeenCalledWith('json');
    fireEvent.change(screen.getByLabelText('Key'), { target: { value: 'updated-key' } });
    expect(changed).toHaveBeenCalledWith(expect.stringContaining('updated-key'));
});

it.each(['home', 'vault'])('initializes absent home metadata through the %s port', (section) => {
    const first = host({ simulator_json: { entry_point: { app: 'home', screen: 'home' } } });
    fireEvent.click(screen.getByRole('button', { name: `Edit ${section} contract` }));
    expect(first).toHaveBeenCalledOnce();
});
it('uses default home fields when the stored optional authored home is a scalar', () => {
    const changed = host({
        content_json: { simulator_home: [] },
        simulator_json: { entry_point: { app: 'home', screen: 'home' } },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Edit photos contract' }));
    expect(changed).toHaveBeenCalledWith(expect.stringContaining('simulator_home'));
});

it('retains Page library selections and updates the default Internet page through the shared editor slots', async () => {
    const onChange = vi.fn();
    const api = {
        pages: vi.fn().mockResolvedValue({
            items: [
                {
                    id: 'catalog',
                    key: 'catalog',
                    name: 'Library page',
                    url: 'https://library.test/page',
                    content: 'Example',
                },
            ],
            total: 1,
        }),
        pinPage: vi.fn().mockResolvedValue({ id: 'a'.repeat(64), key: 'catalog' }),
    };
    render(
        <SimulatorContentEditor
            text={JSON.stringify({
                simulator_json: {
                    internet: {
                        pages: [
                            { id: 'first', title: 'First' },
                            { id: 'second', title: 'Second' },
                        ],
                    },
                },
            })}
            disabled={false}
            onChange={onChange}
            pageLibrary={api}
        />,
    );
    fireEvent.change(screen.getByRole('combobox', { name: 'Default Internet page' }), {
        target: { value: 'second' },
    });
    expect(JSON.parse(onChange.mock.calls[0]![0]).simulator_json.internet.pages[0].id).toBe(
        'second',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Choose library page' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Include Library page' }));
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(2));
    expect(JSON.parse(onChange.mock.calls[1]![0]).simulator_json.internet.pages[2].content).toBe(
        `page:catalog@${'a'.repeat(64)}`,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});
