vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({
    MarkdownEditor: ({
        label,
        markdown,
        disabled,
        onChange,
    }: {
        label: string;
        markdown: string;
        disabled?: boolean;
        onChange: (value: string) => void;
    }) => (
        <textarea
            aria-label={label}
            value={markdown}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
        />
    ),
}));
import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { TreeSpecWire } from '@signalsafe/tree-spec';
import { PortableScenarioGraph } from '../../src/scenarios/PortableScenarioGraph.js';
import {
    parseScenarioGraph,
    parseScenarioDraftGraph,
} from '@signalsafe/learning-core/content/scenarioGraph';
import { scenarioBody } from './staffScenarioFixture.js';

// Exercise the real package orchestration and inspector; canvas geometry is checked in Chrome.
vi.mock('@signalsafe/tree-spec-editor', async (original) => ({
    ...(await original<typeof import('@signalsafe/tree-spec-editor')>()),
    default: () => <div aria-label="Package graph canvas" />,
}));
function graph(): TreeSpecWire {
    const parsed = parseScenarioGraph(scenarioBody.tree_spec);
    if (!parsed.value) throw new Error('Invalid fixture');
    return parsed.value;
}
function Harness({
    readOnly = false,
    properties = false,
    initial,
}: {
    readOnly?: boolean;
    properties?: boolean;
    initial?: TreeSpecWire;
}) {
    const [value, setValue] = useState(() => initial ?? graph());
    return (
        <>
            <PortableScenarioGraph
                value={value}
                onChange={setValue}
                readOnly={readOnly}
                properties={
                    properties ? (
                        <label>
                            Scenario title
                            <input defaultValue="Original" />
                        </label>
                    ) : undefined
                }
            />
            <output data-testid="draft">{JSON.stringify(value)}</output>
            <button
                onClick={() =>
                    setValue({
                        ...value,
                        nodes: {
                            ...value.nodes,
                            start: { ...value.nodes.start, prompt: 'External stimulus update' },
                        },
                    })
                }
            >
                Update from form
            </button>
        </>
    );
}
it('edits node prompts and adds nodes into the containing draft without losing transitions', async () => {
    render(<Harness />);
    expect(await screen.findByLabelText('Package graph canvas')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Source' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Canvas' })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: /^Promptstart$/ }));
    fireEvent.change(screen.getByLabelText('Display'), {
        target: { value: 'Verify the urgent request' },
    });
    await waitFor(() =>
        expect(screen.getByTestId('draft')).toHaveTextContent('Verify the urgent request'),
    );
    const changed = JSON.parse(screen.getByTestId('draft').textContent ?? '');
    expect(changed.transitions).toEqual(scenarioBody.tree_spec.transitions);
    fireEvent.click(screen.getByRole('button', { name: 'Add node' }));
    await waitFor(() =>
        expect(
            Object.keys(JSON.parse(screen.getByTestId('draft').textContent ?? '').nodes),
        ).toHaveLength(2),
    );
    expect(screen.getByRole('region', { name: 'Scenario graph editor' })).toBeInTheDocument();
    expect(screen.getByLabelText('Display')).toBeInTheDocument();
});
it('accepts external form changes without overwriting them with an older graph', async () => {
    render(<Harness />);
    fireEvent.click(await screen.findByRole('button', { name: /^Promptstart$/ }));
    fireEvent.change(screen.getByLabelText('Display'), { target: { value: 'Earlier graph edit' } });
    await waitFor(() =>
        expect(screen.getByTestId('draft')).toHaveTextContent('Earlier graph edit'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Update from form' }));
    await waitFor(() =>
        expect(screen.getByLabelText('Display')).toHaveValue('External stimulus update'),
    );
    fireEvent.change(screen.getByLabelText('Display'), {
        target: { value: 'Earlier graph edit' },
    });
    await waitFor(() =>
        expect(screen.getByTestId('draft')).toHaveTextContent('Earlier graph edit'),
    );
});
it('keeps frozen publication prompts read-only', async () => {
    render(<Harness readOnly />);
    fireEvent.click(await screen.findByRole('button', { name: /^Promptstart$/ }));
    expect(screen.getByLabelText('Display')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Add node' })).not.toBeInTheDocument();
});

it('reopens a saved draft with an unfinished node without discarding it', async () => {
    const value = graph();
    value.nodes.unfinished = { type: 'prompt', prompt: '', choices: [] };
    render(<PortableScenarioGraph value={value} onChange={vi.fn()} />);
    const target = (await screen.findAllByRole('button', { name: /unfinished.*prompt/ }))[0];
    if (!target) throw new Error('Expected the unfinished node button');
    fireEvent.click(target);
    expect(screen.getByLabelText('Display')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Add node' })).toBeInTheDocument();
});

it('rejects malformed draft field types while allowing unfinished text', () => {
    const value = graph();
    expect(
        parseScenarioDraftGraph({ ...value, nodes: { start: { prompt: 42, choices: [] } } }),
    ).toBeNull();
    expect(
        parseScenarioDraftGraph({ ...value, nodes: { start: { prompt: '', choices: false } } }),
    ).toBeNull();
    expect(
        parseScenarioDraftGraph({
            ...value,
            nodes: { start: { type: 'prompt', prompt: '', choices: [] } },
        }),
    ).not.toBeNull();
});

it('retains canvas, node selection and undo history across Properties, Canvas and JSON', async () => {
    render(<Harness properties />);
    fireEvent.click(await screen.findByRole('tab', { name: 'Canvas' }));
    const canvas = screen.getByLabelText('Package graph canvas');
    fireEvent.click(screen.getByRole('button', { name: /^Promptstart$/ }));
    fireEvent.change(screen.getByLabelText('Display'), {
        target: { value: 'Retained graph edit' },
    });
    await waitFor(() =>
        expect(screen.getByTestId('draft')).toHaveTextContent('Retained graph edit'),
    );
    const compiled = screen.getByTestId('draft').textContent;
    fireEvent.click(screen.getByRole('tab', { name: 'Source' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    fireEvent.change(screen.getByLabelText('Scenario title'), {
        target: { value: 'Edited metadata' },
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Canvas' }));
    expect(screen.getByLabelText('Package graph canvas')).toBe(canvas);
    expect(screen.getByLabelText('Display')).toHaveValue('Retained graph edit');
    expect(screen.getByTestId('draft').textContent).toBe(compiled);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(screen.getByLabelText('Display')).toHaveValue('Verify this sender'));
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    expect(screen.getByLabelText('Scenario title')).toHaveValue('Edited metadata');
});

it('shows preview classification errors in Issues and opens the affected choice for correction', async () => {
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
        configurable: true,
        value: vi.fn(),
    });
    const initial = graph();
    initial.nodes.start = {
        ...initial.nodes.start,
        choices: [
            { id: 'verify', label: 'Verify' },
            { id: 'finish', label: 'Finish' },
        ],
    };
    initial.transitions = [
        { from: ['start', 'verify'], to: 'start' },
        { from: ['start', 'finish'], to: 'END', outcome: 'safe' },
    ];
    render(<Harness initial={initial} />);
    const issue = await screen.findByRole('button', {
        name: /Choose an outcome classification for start:verify/,
    });
    fireEvent.click(issue);
    const classification = await screen.findByRole('combobox', { name: 'Outcome classification' });
    fireEvent.change(classification, { target: { value: 'safe' } });
    await waitFor(() =>
        expect(
            screen.queryByRole('button', {
                name: /Choose an outcome classification for start:verify/,
            }),
        ).toBeNull(),
    );
});
