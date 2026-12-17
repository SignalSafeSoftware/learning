import {
    StaffContentNavigationContext,
    useContentEditorPage,
    useContentTitle,
    useSavedContentRoute,
} from '../authoring/StaffContentNavigation.js';
import { StaffUnsavedChanges } from '../authoring/StaffUnsavedChanges.js';
import { useValidationFocus } from '@signalsafe/content-editor-react/useValidationFocus';
import { DialogFooter } from '@signalsafe/platform-react/DialogFooter';
import { FormSteps } from '@signalsafe/platform-react/FormSteps';
import { useContext, useEffect, useRef, useState, type SyntheticEvent } from 'react';
import type {
    StaffDraftRecord,
    StaffSimulatorPreview,
    StaffSimulatorPublishInput,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { type ContentClient } from '../authoring/client.js';
import { StaffDraftRecovery } from '../authoring/authoringRecovery.js';
import {
    newTemplateDraft,
    restoredTemplateDraft,
    prepareTemplatePublication,
    SimulatorContractMismatch,
    SimulatorActivityDatesRequired,
} from './templateDraft.js';
import { SimulatorContentEditor } from './SimulatorContentEditor.js';
import { SimulatorDevicePreview } from './SimulatorDevicePreview.js';

export function SimulatorAuthoringEditor({
    api,
    deviceContract,
    original,
    recovery,
    onBack,
    onFailure,
}: Readonly<{
    api: ContentClient;
    deviceContract: string;
    original?: StaffSimulatorPreview;
    recovery?: StaffDraftRecord;
    onBack: () => void;
    onFailure: (error: unknown) => void;
}>) {
    const navigation = useContext(StaffContentNavigationContext);
    const [store] = useState(() => new StaffDraftRecovery(api, recovery));
    const [draft, setDraft] = useState(() =>
        recovery === undefined
            ? newTemplateDraft(deviceContract, original)
            : restoredTemplateDraft(recovery),
    );
    const [command, setCommand] = useState<StaffSimulatorPublishInput | undefined>(() =>
        recovery?.command?.kind === 'template_publish' ? recovery.command.body : undefined,
    );
    const [contentValid, setContentValid] = useState(true);
    const [jsonValid, setJsonValid] = useState(true);
    const { page, setPage } = useContentEditorPage('properties', 'simulator');
    const [contentView, setContentView] = useState<'simulator' | 'json'>('simulator');
    const [savedId, setSavedId] = useState<string>();
    const [savedDraft, setSavedDraft] = useState(() => JSON.stringify(draft));
    const [busy, setBusy] = useState(false);
    const action = useRef(false);
    const active = useRef(true);
    useEffect(() => {
        active.current = true;
        return () => {
            active.current = false;
        };
    }, []);
    const [resolved, setResolved] = useState(false);
    const [message, setMessage] = useState('');
    const { validationRef, requestValidationFocus } = useValidationFocus();
    const frozen = store.record?.state === 'pending';
    const dirty = !resolved && (!jsonValid || JSON.stringify(draft) !== savedDraft);
    useContentTitle(draft.name);
    useSavedContentRoute(savedId, !dirty);
    function leave() {
        if (!dirty || window.confirm('Leave without saving your simulator changes?')) {
            navigation?.allowDeparture();
            onBack();
        }
    }
    async function save() {
        if (action.current || frozen || !contentValid) return;
        action.current = true;
        setBusy(true);
        setMessage('');
        try {
            const saved = await store.save(draft);
            if (!active.current) return;
            setSavedId(saved.draft_id);
            setSavedDraft(JSON.stringify(draft));
            setMessage('Draft saved. You can reopen it from Simulations.');
        } catch (error) {
            if (!active.current) return;
            setMessage('The draft could not be saved. Your edits are still on this page.');
            onFailure(error);
        } finally {
            action.current = false;
            if (active.current) setBusy(false);
        }
    }
    function review(event: SyntheticEvent<HTMLFormElement>) {
        event.preventDefault();
        if (action.current || !contentValid) return;
        setMessage('');
        try {
            setCommand(prepareTemplatePublication(draft, deviceContract));
        } catch (error) {
            requestValidationFocus();
            setMessage(
                error instanceof SimulatorContractMismatch ||
                    error instanceof SimulatorActivityDatesRequired
                    ? error.message
                    : 'Check the name and template JSON, including version, key and full device content.',
            );
        }
    }
    async function publish() {
        if (action.current || command === undefined) return;
        action.current = true;
        setBusy(true);
        setMessage('');
        try {
            await store.publish(draft, { kind: 'template_publish', body: command });
            if (!active.current) return;
            setResolved(true);
            setMessage('Simulator publication recorded.');
        } catch (error) {
            if (!active.current) return;
            setMessage('Publication could not be confirmed. Retry uses the same saved command.');
            onFailure(error);
        } finally {
            action.current = false;
            if (active.current) setBusy(false);
        }
    }
    return (
        <section aria-label="Template authoring">
            <StaffUnsavedChanges
                dirty={dirty}
                message="Leave without saving your simulator changes?"
            />
            <section aria-label="Template authoring">
                <h2 className={command ? 'visually-hidden' : undefined}>
                    {original === undefined ? 'Create simulator' : draft.name}
                </h2>
                {message && (
                    <p ref={validationRef} tabIndex={-1} role={resolved ? undefined : 'alert'}>
                        {resolved ? <output>{message}</output> : message}
                    </p>
                )}
                {command === undefined ? (
                    <>
                        <form id="staff-template-authoring" onSubmit={review} />
                        <div>
                            <FormSteps
                                allVisible
                                formId="staff-template-authoring"
                                disabled={busy}
                                steps={[
                                    {
                                        title: 'Simulator editor',
                                        hideHeading: true,
                                        content: (
                                            <SimulatorContentEditor
                                                {...(api.pageLibrary
                                                    ? { pageLibrary: api.pageLibrary }
                                                    : {})}
                                                view={
                                                    page === 'properties'
                                                        ? 'properties'
                                                        : contentView
                                                }
                                                onViewChange={(next) => {
                                                    if (next !== 'properties') setContentView(next);
                                                    setPage(
                                                        next === 'properties'
                                                            ? 'properties'
                                                            : 'simulator',
                                                    );
                                                }}
                                                propertyHeader={
                                                    <label className="form-label d-block">
                                                        Simulator name{' '}
                                                        <input
                                                            className="form-control"
                                                            value={draft.name}
                                                            maxLength={400}
                                                            required
                                                            form="staff-template-authoring"
                                                            onChange={(event) =>
                                                                setDraft({
                                                                    ...draft,
                                                                    name: event.target.value,
                                                                })
                                                            }
                                                        />
                                                    </label>
                                                }
                                                onValidityChange={setContentValid}
                                                onJsonValidityChange={setJsonValid}
                                                text={draft.content_json_text}
                                                disabled={busy || frozen}
                                                onChange={(text) =>
                                                    setDraft({ ...draft, content_json_text: text })
                                                }
                                            />
                                        ),
                                    },
                                ]}
                                actions={
                                    <button
                                        className="btn btn-primary"
                                        type="submit"
                                        disabled={busy || !contentValid}
                                    >
                                        Review simulator publication
                                    </button>
                                }
                                navigationActions={
                                    <>
                                        {' '}
                                        <button
                                            className="btn btn-outline-primary"
                                            type="button"
                                            disabled={busy || !contentValid}
                                            onClick={() => void save()}
                                        >
                                            Save template draft
                                        </button>
                                        <button
                                            className="btn btn-outline-secondary"
                                            type="button"
                                            disabled={busy}
                                            onClick={leave}
                                        >
                                            Cancel
                                        </button>
                                    </>
                                }
                            />
                        </div>
                    </>
                ) : (
                    <>
                        <h3>
                            {command.name} · Version {command.version}
                        </h3>
                        <p className="text-break">Release {command.release_id}</p>
                        <SimulatorDevicePreview content={command} />
                        <DialogFooter>
                            <button
                                className="btn btn-primary"
                                type="button"
                                disabled={busy || resolved}
                                onClick={() => void publish()}
                            >
                                {frozen
                                    ? 'Retry saved simulator publication'
                                    : 'Publish reviewed template'}
                            </button>
                            {!frozen && !resolved && (
                                <button
                                    className="btn btn-outline-secondary"
                                    type="button"
                                    disabled={busy || !contentValid}
                                    onClick={() => setCommand(undefined)}
                                >
                                    Edit template draft
                                </button>
                            )}
                            <button
                                className="btn btn-outline-secondary"
                                type="button"
                                disabled={busy}
                                onClick={leave}
                            >
                                Cancel
                            </button>
                        </DialogFooter>
                    </>
                )}
            </section>
        </section>
    );
}
