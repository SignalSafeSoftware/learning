import { MarkdownEditor } from '@signalsafe/content-editor-react/MarkdownEditor';
import { contentCategories } from '@signalsafe/learning-core/content/categories';
import { CategoriesSelect } from '../authoring/CategoriesSelect.js';
import {
    StaffContentNavigationContext,
    useContentEditorPage,
    useContentTitle,
    useSavedContentRoute,
} from '../authoring/StaffContentNavigation.js';
import { StaffUnsavedChanges } from '../authoring/StaffUnsavedChanges.js';
import { parseScenarioDraftGraph } from '@signalsafe/learning-core/content/scenarioGraph';
import { authoringUuid } from '@signalsafe/content-editor-react/authoringUuid';
import { useValidationFocus } from '@signalsafe/content-editor-react/useValidationFocus';
import { FormSteps } from '@signalsafe/platform-react/FormSteps';
import { useContext, useEffect, useId, useRef, useState } from 'react';
import type {
    StaffDraftRecord,
    StaffScenarioPreview,
    StaffScenarioPublishInput,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { zStaffScenarioPublishInput } from '@signalsafe/learning-core/contracts/authoring/zod';
import { PortableScenarioGraph } from './PortableScenarioGraph.js';
import { ScenarioStimulus } from './ScenarioStimulus.js';
import { type ContentClient } from '../authoring/client.js';
import { StaffDraftRecovery } from '../authoring/authoringRecovery.js';
import { scenarioDraft, scenarioDraftJson } from '@signalsafe/learning-core/content/scenarioDraft';
import { validScenarioStimuli } from '@signalsafe/learning-core/content/scenarioStimuli';
import { validScenarioPublicationSpec } from '@signalsafe/learning-core/content/scenarioSnapshot';

export function ScenarioEditor({
    api,
    source,
    recovery,
    onBack,
    onFailure,
}: Readonly<{
    api: ContentClient;
    source?: StaffScenarioPreview;
    recovery?: StaffDraftRecord;
    onBack: () => void;
    onFailure: (error: unknown) => void;
}>) {
    const categoriesId = useId();
    const navigation = useContext(StaffContentNavigationContext);
    const [retained] = useState(() => new StaffDraftRecovery(api, recovery));
    const [document, setDocument] = useState(() =>
        recovery?.document.kind === 'scenario'
            ? { ...recovery.document, categories: contentCategories(recovery.document) }
            : scenarioDraft(source),
    );
    const [command, setCommand] = useState<StaffScenarioPublishInput | undefined>(() =>
        recovery?.command?.kind === 'scenario_publish'
            ? zStaffScenarioPublishInput.parse(recovery.command.body)
            : undefined,
    );
    const { page, setPage } = useContentEditorPage('properties', 'graph');
    const [graphView, setGraphView] = useState<'canvas' | 'markup'>('canvas');
    const [savedId, setSavedId] = useState<string>();
    const [savedDocument, setSavedDocument] = useState(() => JSON.stringify(document));
    const [busy, setBusy] = useState(false);
    const action = useRef(false);
    const active = useRef(true);
    useEffect(() => {
        active.current = true;
        return () => {
            active.current = false;
        };
    }, []);
    const [message, setMessage] = useState('');
    const { validationRef, requestValidationFocus } = useValidationFocus();
    const [resolved, setResolved] = useState(recovery?.state === 'resolved');
    const locked = busy || resolved || retained.record?.state === 'pending';
    const dirty = !resolved && JSON.stringify(document) !== savedDocument;
    useContentTitle(document.title);
    useSavedContentRoute(savedId, !dirty);
    function leave() {
        if (!dirty || window.confirm('Leave without saving your scenario changes?')) {
            navigation?.allowDeparture();
            onBack();
        }
    }

    const graph = scenarioDraftJson(document.tree_spec_json_text);
    async function save() {
        if (action.current || locked) return;
        action.current = true;
        setBusy(true);
        setMessage('');
        try {
            const saved = await retained.save(document);
            if (!active.current) return;
            setSavedId(saved.draft_id);
            setSavedDocument(JSON.stringify(document));
            setMessage('Private scenario draft saved.');
        } catch (error) {
            if (!active.current) return;
            onFailure(error);
        } finally {
            action.current = false;
            if (active.current) setBusy(false);
        }
    }
    async function review() {
        if (action.current || locked) return;
        action.current = true;
        try {
            if (
                !/^[1-9][0-9]{0,9}$/.test(document.version) ||
                !/^(0|[1-9][0-9]{0,4})$/.test(document.difficulty) ||
                !validScenarioPublicationSpec(graph) ||
                !validScenarioStimuli(graph)
            )
                throw new Error('Complete a valid scenario graph, version and difficulty.');
            const prepared = zStaffScenarioPublishInput.parse({
                release_id: authoringUuid(),
                scenario_id: document.scenario_id,
                slug: document.slug,
                title: document.title,
                description: document.description ?? '',
                categories: contentCategories(document),
                version: Number(document.version),
                difficulty: Number(document.difficulty),
                tree_spec: graph,
                published_at: new Date().toISOString(),
            });
            setBusy(true);
            await retained.save(document);
            if (!active.current) return;
            setSavedDocument(JSON.stringify(document));
            setCommand(prepared);
            setMessage('Review this exact version before publishing.');
        } catch (error) {
            if (!active.current) return;
            setMessage('Complete the publication fields and valid TreeSpec JSON.');
            requestValidationFocus();
            onFailure(error);
        } finally {
            action.current = false;
            if (active.current) setBusy(false);
        }
    }
    async function publish() {
        if (action.current || !command || busy || resolved) return;
        action.current = true;
        setBusy(true);
        setMessage('');
        try {
            await retained.publish(document, { kind: 'scenario_publish', body: command });
            if (!active.current) return;
            setResolved(true);
            setMessage('Scenario published. The exact receipt is retained in content drafts.');
        } catch (error) {
            if (!active.current) return;
            setMessage(
                'Publication is unconfirmed. Retry this saved command or recover it from this content page.',
            );
            onFailure(error);
        } finally {
            action.current = false;
            if (active.current) setBusy(false);
        }
    }
    const properties = (
        <fieldset disabled={locked || command !== undefined}>
            {(['slug', 'title', 'difficulty', 'version'] as const).map((name) => (
                <label key={name} className="form-label d-block">
                    {name}
                    <input
                        className="form-control"
                        value={document[name]}
                        maxLength={
                            name === 'title'
                                ? 200
                                : name === 'slug'
                                  ? 50
                                  : name === 'version'
                                    ? 10
                                    : 5
                        }
                        onChange={(event) =>
                            setDocument((current) => ({
                                ...current,
                                [name]: event.target.value,
                            }))
                        }
                    />
                </label>
            ))}
            <div className="mb-3">
                <label htmlFor={categoriesId} className="form-label">
                    Categories
                </label>
                <CategoriesSelect
                    disabled={locked || command !== undefined}
                    id={categoriesId}
                    api={api}
                    value={contentCategories(document)}
                    onChange={(categories) =>
                        setDocument((current) => ({ ...current, category: '', categories }))
                    }
                />
            </div>
            <MarkdownEditor
                label="Description"
                markdown={document.description ?? ''}
                disabled={locked || command !== undefined}
                onChange={(description) => setDocument((current) => ({ ...current, description }))}
            />
        </fieldset>
    );
    return (
        <section aria-label="Scenario authoring">
            <StaffUnsavedChanges
                dirty={dirty}
                message="Leave without saving your scenario changes?"
            />
            <section aria-labelledby="scenario-author-title" aria-busy={busy}>
                <h2 id="scenario-author-title">
                    {document.title || (source ? 'Next scenario version' : 'Scenario authoring')}
                </h2>
                {message && (
                    <p ref={validationRef} tabIndex={-1} role="status">
                        {message}
                    </p>
                )}
                <FormSteps
                    allVisible
                    disabled={busy}
                    navigationActions={
                        <>
                            {!command && (
                                <button
                                    type="button"
                                    className="btn btn-outline-primary"
                                    disabled={locked}
                                    onClick={() => void save()}
                                >
                                    Save scenario draft
                                </button>
                            )}
                            <button
                                type="button"
                                className="btn btn-outline-secondary"
                                disabled={busy}
                                onClick={leave}
                            >
                                Cancel
                            </button>
                        </>
                    }
                    steps={[
                        {
                            title: 'Graph editor',
                            hideHeading: true,
                            content: (
                                <>
                                    <PortableScenarioGraph
                                        recoveryJson={
                                            parseScenarioDraftGraph(graph) === null ? (
                                                <section
                                                    className="my-3"
                                                    aria-label="Recover scenario JSON"
                                                >
                                                    <fieldset
                                                        disabled={locked || command !== undefined}
                                                    >
                                                        {' '}
                                                        <label className="form-label d-block">
                                                            TreeSpec JSON
                                                            <textarea
                                                                className="form-control"
                                                                rows={16}
                                                                maxLength={4000000}
                                                                value={document.tree_spec_json_text}
                                                                onChange={(event) =>
                                                                    setDocument((current) => ({
                                                                        ...current,
                                                                        tree_spec_json_text:
                                                                            event.target.value,
                                                                    }))
                                                                }
                                                            />
                                                        </label>
                                                    </fieldset>
                                                </section>
                                            ) : undefined
                                        }
                                        properties={properties}
                                        view={page === 'properties' ? 'properties' : graphView}
                                        onViewChange={(next) => {
                                            if (next !== 'properties') setGraphView(next);
                                            setPage(next === 'properties' ? 'properties' : 'graph');
                                        }}
                                        value={graph}
                                        info={{
                                            scenarioId: document.scenario_id,
                                            versionId: retained.record?.draft_id ?? 'Unsaved draft',
                                            name: document.title,
                                            createdAt: retained.record?.created_at ?? null,
                                            updatedAt: retained.record?.updated_at ?? null,
                                        }}
                                        onSaveDraft={save}
                                        readOnly={locked || command !== undefined}
                                        onChange={(value) =>
                                            setDocument((current) => ({
                                                ...current,
                                                tree_spec_json_text: JSON.stringify(value, null, 2),
                                            }))
                                        }
                                    />
                                    <ScenarioStimulus
                                        api={api}
                                        text={document.tree_spec_json_text}
                                        canStart={() => !action.current}
                                        onBusy={(next) => {
                                            action.current = next;
                                            setBusy(next);
                                        }}
                                        disabled={locked || command !== undefined}
                                        onChange={(text) =>
                                            setDocument((current) => ({
                                                ...current,
                                                tree_spec_json_text: text,
                                            }))
                                        }
                                        onFailure={onFailure}
                                    />
                                </>
                            ),
                        },
                    ]}
                    actions={
                        <>
                            {!command && (
                                <>
                                    <button
                                        className="btn btn-primary"
                                        disabled={locked}
                                        onClick={() => void review()}
                                    >
                                        Review scenario publication
                                    </button>
                                </>
                            )}
                            {command && !resolved && (
                                <>
                                    <p className="text-break">
                                        Release {command.release_id}, version {command.version}
                                    </p>
                                    <button
                                        className="btn btn-primary"
                                        disabled={busy}
                                        onClick={() => void publish()}
                                    >
                                        {retained.record?.state === 'pending'
                                            ? 'Retry saved scenario publication'
                                            : 'Confirm scenario publication'}
                                    </button>
                                    {retained.record?.state !== 'pending' && (
                                        <button
                                            className="btn btn-outline-secondary"
                                            disabled={busy}
                                            onClick={() => setCommand(undefined)}
                                        >
                                            Continue editing scenario
                                        </button>
                                    )}
                                </>
                            )}
                        </>
                    }
                />
            </section>
        </section>
    );
}
