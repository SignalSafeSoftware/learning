import type { InspectorNodeRenderContext } from '@signalsafe/tree-spec-editor';
import type { OutcomeValues } from '@signalsafe/learning-core/contracts/authoring/types';
import { ScenarioDraftPreview } from './ScenarioDraftPreview.js';
import { type ReactNode, useEffect, useId, useMemo, useRef } from 'react';

import { buildDefaultToolbarSpec, TOOLBAR_ITEM_KIND } from '@signalsafe/tree-spec-editor';
import {
    type GraphEditorVersionInfo,
    useTreeSpecEditor,
    type TreeSpecEditorAdapter,
} from '@signalsafe/tree-spec-editor-react';
import { ScenarioGraphEditorSurface } from './ScenarioGraphEditorSurface.js';
import { securityTemplateToolbarEntries } from '../simulators/securityTemplates.js';
import { useLearningAppearance } from '../authoring/LearningAppearance.js';

import { decompileTreeSpec, type TreeSpecWire } from '@signalsafe/tree-spec';
import { parseScenarioDraftGraph } from '@signalsafe/learning-core/content/scenarioGraph';

/** The package owns graph operations; the containing form owns its private draft and publication. */
export function ScenarioGraphDraftEditor({
    value,
    onChange,
    readOnly,
    info,
    onSaveDraft,
    availableOutcomes,
    properties,
    toolbarActions,
    view,
    onViewChange,
    renderExtraNodeFields,
}: Readonly<{
    value: TreeSpecWire;
    onChange: (value: TreeSpecWire) => void;
    readOnly: boolean;
    info?: GraphEditorVersionInfo;
    onSaveDraft?: () => Promise<void>;
    availableOutcomes?: readonly OutcomeValues[] | undefined;
    properties?: ReactNode;
    renderExtraNodeFields?: ((context: InspectorNodeRenderContext) => ReactNode) | undefined;
    toolbarActions?: ReactNode;
    view?: 'properties' | 'canvas' | 'markup';
    onViewChange?: (view: 'properties' | 'canvas' | 'markup') => void;
}>) {
    const entityId = useId();
    const { colorScheme } = useLearningAppearance();
    const initial = useRef(value);
    const change = useRef(onChange);
    useEffect(() => {
        change.current = onChange;
    }, [onChange]);
    const adapter = useMemo<TreeSpecEditorAdapter>(
        () => ({
            getVersion: () => Promise.resolve({ tree_spec: initial.current, is_published: false }),
            updateVersion: (_id, payload) =>
                Promise.resolve().then(() => {
                    const parsed = parseScenarioDraftGraph(payload.tree_spec);
                    if (parsed === null) throw new Error('Invalid scenario graph');
                    change.current(parsed);
                }),
        }),
        [],
    );
    const editor = useTreeSpecEditor({
        adapter,
        coerceRawSpec: parseScenarioDraftGraph,
        entityId,
        readOnly,
        enableAutosave: false,
        enableKeyboardShortcuts: false,
    });
    const incoming = JSON.stringify(value);
    const lastIncoming = useRef(incoming);
    const lastEmitted = useRef<string | undefined>(undefined);
    useEffect(() => {
        if (editor.tree === null || editor.compiledTreeSpec === null) return;
        if (lastIncoming.current !== incoming) {
            lastIncoming.current = incoming;
            if (lastEmitted.current !== incoming) {
                lastEmitted.current = incoming;
                editor.actions.setTree(decompileTreeSpec(value));
                return;
            }
        }
        const compiled = JSON.stringify(editor.compiledTreeSpec);
        // Initial compilation adds default graph positions; it is not an authored edit.
        if (lastEmitted.current === undefined) {
            lastEmitted.current = compiled;
            return;
        }
        if (!readOnly && compiled !== incoming && compiled !== lastEmitted.current) {
            lastEmitted.current = compiled;
            // Compile output can contain optional undefined properties; drafts retain JSON values.
            const serialized: unknown = JSON.parse(compiled);
            const next = parseScenarioDraftGraph(serialized);
            if (next === null) throw new Error('Graph editor produced an invalid draft document');
            change.current(next);
        }
    }, [editor.tree, editor.compiledTreeSpec, editor.actions, incoming, value, readOnly]);
    const toolbarItems = buildDefaultToolbarSpec({
        state: { ...editor, isPublished: readOnly, saving: readOnly },
        actions: {
            ...editor.actions,
            validate: async () => {
                await editor.actions.validate();
            },
            saveDraft: async () => {
                await onSaveDraft?.();
            },
            undo: () => {
                editor.actions.undo();
            },
            redo: () => {
                editor.actions.redo();
            },
        },
        capabilities: { canValidate: true },
        nodeTypes: [
            { type: 'prompt', label: 'Add prompt' },
            { type: 'node', label: 'Add node', patch: { choices: [] } },
        ],
        templates: securityTemplateToolbarEntries(),
    }).filter(
        (item) =>
            !(
                item.kind === TOOLBAR_ITEM_KIND.BUTTON &&
                item.id === 'save-draft' &&
                onSaveDraft === undefined
            ),
    );
    if (editor.loading)
        return (
            <p>
                <output>Loading scenario graph…</output>
            </p>
        );
    if (editor.tree === null) return <p role="alert">Could not open the scenario graph.</p>;
    return (
        <section aria-label="Scenario graph editor">
            <ScenarioGraphEditorSurface
                previewAction={
                    <ScenarioDraftPreview
                        wire={editor.compiledTreeSpec}
                        title={info?.name ?? editor.versionInfo?.name ?? 'Scenario preview'}
                    />
                }
                availableOutcomes={availableOutcomes}
                renderExtraNodeFields={renderExtraNodeFields}
                properties={properties}
                toolbarActions={toolbarActions}
                {...(view === undefined ? {} : { view: view })}
                {...(onViewChange === undefined ? {} : { onViewChange: onViewChange })}
                editor={editor}
                toolbarItems={toolbarItems}
                effectiveReadOnly={readOnly}
                {...(info === undefined ? {} : { versionInfo: info })}
                colorScheme={colorScheme}
            />
        </section>
    );
}
