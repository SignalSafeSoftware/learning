import { sameJsonValue } from '@signalsafe/api-philosophy/runtime';
import { createStaffLessonSimulatorLibrary } from './lessonSimulatorLibrary.js';
import { lessonNarrationWarnings } from './editor/narration.js';
import { z, ZodError } from 'zod';
import { zStaffLessonDraftInput } from '@signalsafe/learning-core/contracts/authoring/zod';
import { useContentHistory } from '@signalsafe/content-editor-react/useContentHistory';
import { useLessonDraftSave } from './editor/useLessonDraftSave.js';
import { CategoriesSelect } from '../authoring/CategoriesSelect.js';
import {
    StaffContentNavigationContext,
    useContentTitle,
    useSavedContentRoute,
} from '../authoring/StaffContentNavigation.js';
import { StaffUnsavedChanges } from '../authoring/StaffUnsavedChanges.js';
import { useValidationFocus } from '@signalsafe/content-editor-react/useValidationFocus';
import { PropertyTable, PropertyRow } from '@signalsafe/platform-react/PropertyTable';
import { useContext, useEffect, useMemo, useRef, useState, type SyntheticEvent } from 'react';
import {
    type StaffLessonPreview,
    type StaffLessonPublishWithCategoriesInput,
    type StaffLessonPublicationReceipt,
    type CategorySnapshotWire,
    type StaffDraftRecord,
    type StaffLessonDraftInput,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { LessonReviewHeading } from './editor/LessonReviewHeading.js';
import { LessonReviewActions } from './editor/LessonReviewActions.js';
import { LessonEditor } from './editor/LessonEditor.js';
import { LessonMetadataFields } from './editor/LessonMetadataFields.js';
import { createSlideDocument, slideDocumentSchema } from './editor/slideDocument.js';
import {
    categorySnapshotDrafts,
    categorySnapshotCommand,
} from '@signalsafe/learning-core/content/lessonCategorySnapshotDraft';
import { type ContentClient } from '../authoring/client.js';

import { StaffDraftRecovery } from '../authoring/authoringRecovery.js';
import { LessonContent } from './LessonContent.js';
import { lessonCommand, lessonDraft, restoreLessonDraft, type LessonDraft } from './lessonDraft.js';
import { isAbortedRequest, isStaffConflict } from '../authoring/requestErrors.js';

const editorDraftSchema = zStaffLessonDraftInput
    .omit({ kind: true, category_snapshots: true, source_release_id: true })
    .required({ category: true, categories: true })
    .extend({
        content_json_text: z.string(),
        description: z.string(),
        minutes: z.string(),
        version: z.string(),
    });
function publicationErrors(error: unknown): string[] {
    if (error instanceof ZodError)
        return error.issues.map(
            (issue) => `${issue.path.join(' → ') || 'Lesson'}: ${issue.message}`,
        );
    if (error instanceof Error) return [error.message];
    return ['Check the lesson fields.'];
}

export function LessonPublicationForm({
    api,
    source,
    recovery,
    sourceCategorySnapshots = [],
    onPublished,
    onBack,
    onFailure,
}: Readonly<{
    api: ContentClient;
    source?: StaffLessonPreview;
    recovery?: StaffDraftRecord;
    sourceCategorySnapshots?: readonly CategorySnapshotWire[];
    onPublished: (value: StaffLessonPublicationReceipt) => void;
    onBack: () => void;
    onFailure: (error: unknown) => void;
}>) {
    const navigation = useContext(StaffContentNavigationContext);
    const simulatorLibrary = useMemo(() => createStaffLessonSimulatorLibrary(api), [api]);
    const [retained] = useState(() => new StaffDraftRecovery(api, recovery));
    const [initialDraft] = useState<LessonDraft>(() => {
        const document = recovery?.document;
        if (document?.kind === 'lesson') return restoreLessonDraft(document);
        const draft = lessonDraft(source);
        return {
            ...draft,
            categories: [
                ...new Set([
                    ...draft.categories,
                    ...sourceCategorySnapshots.map((item) => item.key),
                ]),
            ],
        };
    });
    const [category_snapshots] = useState(() =>
        recovery?.document.kind === 'lesson'
            ? recovery.document.category_snapshots.map((topic) => ({
                  ...topic,
                  editorId: topic.editor_id,
              }))
            : categorySnapshotDrafts(sourceCategorySnapshots),
    );
    const [initialText] = useState(() =>
        recovery?.document.kind === 'lesson' && recovery.document.content_json_text != null
            ? recovery.document.content_json_text
            : initialDraft.content_json_text ||
              JSON.stringify(
                  initialDraft.content_json ??
                      createSlideDocument(
                          initialDraft.content_markdown,
                          initialDraft.title || 'Slide 1',
                          category_snapshots,
                      ),
                  null,
                  2,
              ),
    );
    const history = useContentHistory(
        JSON.stringify({ ...initialDraft, content_json_text: initialText }),
    );
    const draft = editorDraftSchema.parse(JSON.parse(history.value));
    const slideText = draft.content_json_text;
    function setSlideText(text: string, label?: string, group?: string) {
        history.change(JSON.stringify({ ...draft, content_json_text: text }), label, group);
    }
    function document(): StaffLessonDraftInput {
        return {
            ...draft,
            content_json: (() => {
                try {
                    return slideDocumentSchema.parse(JSON.parse(slideText));
                } catch {
                    return draft.content_json ?? null;
                }
            })(),
            content_json_text: slideText,
            kind: 'lesson',
            source_release_id: recovery?.document.source_release_id ?? source?.release_id ?? null,
            category_snapshots: category_snapshots.map(
                ({ editorId, identity, key, name, description }) => ({
                    editor_id: editorId,
                    identity,
                    key,
                    name,
                    description,
                }),
            ),
        };
    }
    useContentTitle(draft.title);
    const [commandCategorySnapshots, setCommandCategorySnapshots] = useState<
        CategorySnapshotWire[]
    >(recovery?.command?.kind === 'lesson_publish' ? recovery.command.body.category_snapshots : []);
    const [command, setCommand] = useState<StaffLessonPublishWithCategoriesInput | undefined>(
        recovery?.command?.kind === 'lesson_publish' ? recovery.command.body : undefined,
    );
    const [attempted, setAttempted] = useState(recovery?.state === 'pending');
    const [blocked, setBlocked] = useState(false);
    const [busy, setBusy] = useState(false);
    const publishing = useRef(false);
    const [preparing, setPreparing] = useState(false);
    const [message, setMessage] = useState('');
    const { validationRef, requestValidationFocus } = useValidationFocus();
    const draftSave = useLessonDraftSave(retained, document(), !command && !busy && !preparing);
    useSavedContentRoute(
        draftSave.savedId,
        !draftSave.dirty && !draftSave.saving && !draftSave.failed,
    );
    const [validationMessages, setValidationMessages] = useState<string[]>([]);
    const controller = useRef(new AbortController());
    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        const active = new AbortController();
        controller.current = active;
        return () => active.abort();
    }, []);
    useEffect(() => {
        if (!command) heading.current?.focus();
    }, [command]);
    function update(key: keyof LessonDraft, value: string) {
        history.change(JSON.stringify({ ...draft, [key]: value }), `${key} edited`);
    }
    async function review(event: SyntheticEvent<HTMLFormElement>) {
        event.preventDefault();
        setMessage('');
        if (busy || preparing || draftSave.saving || draftSave.failed) return;
        setValidationMessages([]);
        try {
            const snapshots = categorySnapshotCommand(category_snapshots);
            const nextCommand = lessonCommand({ ...draft, content_json_text: slideText }, source);
            const snapshot = document();
            setPreparing(true);
            const saved = await draftSave.save(snapshot);
            if (!saved) return;
            if (!sameJsonValue(saved.document, snapshot)) {
                setMessage(
                    'The saved draft differs from this review. Save the current changes and review again.',
                );
                requestValidationFocus();
                return;
            }
            setCommand(nextCommand);
            setCommandCategorySnapshots(snapshots);
        } catch (error) {
            setValidationMessages(publicationErrors(error));
            requestValidationFocus();
            setMessage(
                'Check the required text, whole numbers and field lengths before reviewing.',
            );
        } finally {
            setPreparing(false);
        }
    }
    async function publish(
        event: SyntheticEvent<HTMLFormElement>,
        command: StaffLessonPublishWithCategoriesInput,
    ) {
        event.preventDefault();
        if (publishing.current || blocked) return;
        publishing.current = true;
        const signal = controller.current.signal;
        setBusy(true);
        setAttempted(true);
        setMessage('');
        try {
            const result = await retained.publish(
                document(),
                {
                    kind: 'lesson_publish',
                    body: { ...command, category_snapshots: commandCategorySnapshots },
                },
                signal,
            );
            const receipt = result.receipt;
            if (receipt === null || !('lesson_id' in receipt))
                throw new Error('Missing lesson publication receipt.');
            if (!signal.aborted) {
                navigation?.allowDeparture();
                if (navigation) navigation.previewRelease(receipt.release_id);
                else onPublished(receipt);
            }
        } catch (error) {
            if (signal.aborted || isAbortedRequest(error)) return;
            setBlocked(isStaffConflict(error));
            setMessage(
                isStaffConflict(error)
                    ? 'Publication conflicts with retained content. The submitted command is preserved. Return to the catalogue to inspect existing releases.'
                    : 'Publication could not be confirmed. Recover it from this content page or retry the exact submitted command.',
            );
            onFailure(error);
        } finally {
            publishing.current = false;
            if (!signal.aborted) setBusy(false);
        }
    }
    const reviewWarnings = command?.content_json
        ? lessonNarrationWarnings(command.content_json)
        : [];
    return (
        <section aria-label="Lesson authoring">
            <StaffUnsavedChanges
                dirty={draftSave.dirty}
                message="Leave without saving your lesson changes?"
            />
            <section aria-label="Lesson authoring">
                {!command && (
                    <h2 ref={heading} tabIndex={-1} className="visually-hidden">
                        {source ? 'Create a new lesson version' : 'Create a lesson'}
                    </h2>
                )}
                {validationMessages.length > 0 && (
                    <ul className="text-danger">
                        {validationMessages.map((item) => (
                            <li key={item}>{item}</li>
                        ))}
                    </ul>
                )}
                {message && (
                    <p ref={validationRef} tabIndex={-1} role="alert" className="text-break">
                        {message}
                    </p>
                )}
                {command ? (
                    <>
                        <LessonReviewHeading />
                        <p className="alert alert-success">
                            Ready to publish. This creates an immutable release; customer access is
                            granted separately.
                        </p>
                        <h3 className="text-break">
                            {command.title} · Version {command.version}
                        </h3>
                        <p className="text-break">
                            Lesson key: {command.key} · Estimated minutes:{' '}
                            {command.estimated_minutes ?? 'Not specified'}
                        </p>
                        {reviewWarnings.length > 0 && (
                            <details className="alert alert-warning">
                                <summary>
                                    {reviewWarnings.length} advisory narration warnings
                                </summary>
                                <ul>
                                    {reviewWarnings.map((warning) => (
                                        <li key={`${warning.slideId}:${warning.message}`}>
                                            Slide {warning.position + 1}: {warning.message}
                                        </li>
                                    ))}
                                </ul>
                            </details>
                        )}
                        <LessonContent key={command.release_id} data={command} />
                        <PropertyTable title="Publication properties" className="text-break">
                            <PropertyRow label={'Lesson identity'}>{command.lesson_id}</PropertyRow>
                            <PropertyRow label={'Release identity'}>
                                {command.release_id}
                            </PropertyRow>
                            <PropertyRow label={'Publication time'}>
                                {command.published_at}
                            </PropertyRow>
                        </PropertyTable>
                        <LessonReviewActions
                            busy={busy}
                            attempted={attempted}
                            blocked={blocked}
                            publish={(event) => void publish(event, command)}
                            edit={() => {
                                setCommand(undefined);
                                setMessage('');
                            }}
                            cancel={() => {
                                navigation?.allowDeparture();
                                onBack();
                            }}
                            unsaved={draftSave.dirty || draftSave.saving || draftSave.failed}
                        />
                        {attempted && (
                            <p className="mt-2">
                                The submitted text and identities are frozen. The command is
                                retained privately in content drafts for recovery.
                            </p>
                        )}
                    </>
                ) : (
                    <form
                        id="staff-lesson-authoring"
                        aria-label="Lesson draft"
                        onSubmit={(event) => void review(event)}
                        noValidate
                    >
                        <fieldset disabled={busy || preparing} className="border-0 p-0 m-0">
                            <LessonEditor
                                title={draft.title}
                                text={slideText}
                                onChange={setSlideText}
                                history={history}
                                disabled={busy || preparing}
                                imageAssets={api.lessonImages}
                                simulatorLibrary={simulatorLibrary}
                                workflow={{
                                    saveDraft: () => void draftSave.save(document()),
                                    cancel: () => {
                                        navigation?.allowDeparture();
                                        onBack();
                                    },
                                }}
                                draftState={draftSave}
                                properties={
                                    <LessonMetadataFields
                                        value={draft}
                                        onChange={update}
                                        publication
                                        disabled={busy}
                                        categoryEditor={
                                            <CategoriesSelect
                                                api={api}
                                                disabled={
                                                    busy || preparing || command !== undefined
                                                }
                                                id="lesson-categories"
                                                value={draft.categories}
                                                onChange={(categories) =>
                                                    history.change(
                                                        JSON.stringify({
                                                            ...draft,
                                                            category: '',
                                                            categories,
                                                        }),
                                                        'Categories edited',
                                                    )
                                                }
                                            />
                                        }
                                    >
                                        <label className="form-label d-block">
                                            Version{' '}
                                            <input
                                                className="form-control"
                                                inputMode="numeric"
                                                required
                                                value={draft.version}
                                                readOnly={!source}
                                                onChange={(event) =>
                                                    update('version', event.target.value)
                                                }
                                            />
                                        </label>
                                        <label className="form-label d-block">
                                            Estimated minutes{' '}
                                            <input
                                                className="form-control"
                                                inputMode="numeric"
                                                value={draft.minutes}
                                                onChange={(event) =>
                                                    update('minutes', event.target.value)
                                                }
                                            />
                                        </label>
                                    </LessonMetadataFields>
                                }
                            />
                        </fieldset>
                    </form>
                )}
            </section>
        </section>
    );
}
