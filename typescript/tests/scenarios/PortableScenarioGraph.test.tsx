import type { ComponentProps } from 'react';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { GraphEditorVersionInfo } from '@signalsafe/tree-spec-editor-react';
import type TreeSpecGraphEditor from '@signalsafe/tree-spec-editor';
import { PortableScenarioGraph } from '../../src/scenarios/PortableScenarioGraph.js';
import type { ScenarioGraphDraftEditor } from '../../src/scenarios/ScenarioGraphDraftEditor.js';
import { renderAuthoring } from '../authoring/authoringRenderFixture.js';
import { scenarioBody } from '../authoring/staffScenarioFixture.js';
vi.mock('@signalsafe/tree-spec-editor', () => ({
    default: ({
        tree,
        readOnly,
        onChange,
        getChoiceOutcome,
    }: ComponentProps<typeof TreeSpecGraphEditor>) => (
        <section aria-label="Published graph canvas" data-readonly={readOnly}>
            <output>{getChoiceOutcome?.('start', 'verify') ?? 'No classification'}</output>
            <button onClick={() => onChange(tree)}>Notify canvas normalization</button>
        </section>
    ),
}));
vi.mock('../../src/scenarios/ScenarioGraphDraftEditor.js', () => ({
    ScenarioGraphDraftEditor: ({
        value,
        onChange,
        readOnly,
        info,
        onSaveDraft,
        properties,
        view,
        onViewChange,
    }: ComponentProps<typeof ScenarioGraphDraftEditor>) => (
        <section aria-label="Draft graph controller" data-readonly={readOnly}>
            <span>{info?.name ?? 'No version metadata'}</span>
            {properties}
            <span>{view ?? 'Default view'}</span>
            <button disabled={readOnly} onClick={() => onChange(value)}>
                Emit authored graph
            </button>
            <button onClick={() => void onSaveDraft?.()}>Save existing draft</button>
            <button onClick={() => onViewChange?.('markup')}>Request graph JSON</button>
        </section>
    ),
}));
const version: GraphEditorVersionInfo = {
    scenarioId: scenarioBody.scenario_id,
    versionId: scenarioBody.release_id,
    name: 'Reviewed graph metadata',
    createdAt: null,
    updatedAt: null,
};
describe('portable graph authoring and publication boundary', () => {
    it.each([false, true])(
        'uses the read-only SDK canvas without an authoring callback: requested=%s',
        (readOnly) => {
            renderAuthoring(
                <PortableScenarioGraph value={scenarioBody.tree_spec} readOnly={readOnly} />,
            );
            expect(screen.getByRole('region', { name: 'Published graph canvas' })).toHaveAttribute(
                'data-readonly',
                'true',
            );
            fireEvent.click(screen.getByRole('button', { name: 'Notify canvas normalization' }));
            expect(screen.getByRole('region', { name: 'Published graph canvas' })).toHaveAttribute(
                'data-readonly',
                'true',
            );
        },
    );
    it('uses the draft controller and forwards a valid normalized authored graph', () => {
        const changed = vi.fn();
        renderAuthoring(
            <PortableScenarioGraph value={scenarioBody.tree_spec} onChange={changed} />,
        );
        expect(screen.getByRole('region', { name: 'Draft graph controller' })).toHaveAttribute(
            'data-readonly',
            'false',
        );
        expect(screen.getByText('No version metadata')).toBeVisible();
        expect(screen.getByText('Default view')).toBeVisible();
        fireEvent.click(screen.getByRole('button', { name: 'Emit authored graph' }));
        expect(changed).toHaveBeenCalledWith(expect.objectContaining({ start_node: 'start' }));
    });
    it('forwards explicit metadata, storage actions, page control and readonly authority', () => {
        const save = vi.fn<() => Promise<void>>().mockResolvedValue(),
            page = vi.fn();
        renderAuthoring(
            <PortableScenarioGraph
                value={scenarioBody.tree_spec}
                onChange={vi.fn()}
                readOnly
                info={version}
                onSaveDraft={save}
                properties={<span>Scenario properties slot</span>}
                view="canvas"
                onViewChange={page}
            />,
        );
        expect(screen.getByText('Reviewed graph metadata')).toBeVisible();
        expect(screen.getByText('Scenario properties slot')).toBeVisible();
        expect(screen.getByRole('button', { name: 'Emit authored graph' })).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: 'Save existing draft' }));
        expect(save).toHaveBeenCalledOnce();
        fireEvent.click(screen.getByRole('button', { name: 'Request graph JSON' }));
        expect(page).toHaveBeenCalledExactlyOnceWith('markup');
    });
    it('keeps incomplete editable drafts out of the published graph parser', () => {
        const value = {
            ...scenarioBody.tree_spec,
            nodes: { start: { type: 'prompt', prompt: '', choices: [] } },
            transitions: [],
        };
        renderAuthoring(<PortableScenarioGraph value={value} onChange={vi.fn()} />);
        expect(screen.getByRole('region', { name: 'Draft graph controller' })).toBeVisible();
        expect(
            screen.queryByRole('region', { name: 'Published graph canvas' }),
        ).not.toBeInTheDocument();
    });
    it.each([null, 'unfinished JSON'])(
        'shows recovery guidance without inventing a graph for %s',
        (value) => {
            renderAuthoring(<PortableScenarioGraph value={value} />);
            expect(screen.getByRole('status')).toHaveTextContent(
                'Complete valid TreeSpec JSON to open the graph.',
            );
            expect(
                screen.queryByRole('region', { name: 'Published graph canvas' }),
            ).not.toBeInTheDocument();
        },
    );
    it('retains supplied properties and exact JSON recovery for an invalid graph', () => {
        const page = vi.fn();
        renderAuthoring(
            <PortableScenarioGraph
                value={null}
                properties={<p>Unfinished scenario properties</p>}
                recoveryJson={
                    <textarea aria-label="Recover authored JSON" defaultValue="{ unfinished" />
                }
                view="markup"
                onViewChange={page}
            />,
        );
        expect(screen.getByLabelText('Recover authored JSON')).toHaveValue('{ unfinished');
        fireEvent.click(screen.getByRole('tab', { name: 'Canvas' }));
        expect(page).toHaveBeenCalledWith('canvas');
    });
    it('uses recovery guidance as the JSON fallback without a custom recovery field', () => {
        renderAuthoring(
            <PortableScenarioGraph value={null} properties={<p>Unfinished metadata</p>} />,
        );
        fireEvent.click(screen.getByRole('tab', { name: 'Source' }));
        expect(
            screen.getAllByText('Complete valid TreeSpec JSON to open the graph.').length,
        ).toBeGreaterThan(0);
    });
});
