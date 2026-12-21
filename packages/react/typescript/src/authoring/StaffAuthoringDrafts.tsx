import { useContext, useCallback, useEffect, useRef, useState } from 'react';
import { StaffContentNavigationContext } from './StaffContentNavigation.js';
import { useValidationFocus } from '@signalsafe/content-editor-react/useValidationFocus';

import type {
    StaffDraftRecord,
    StaffLessonPreview,
    StaffCoursePreview,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { type ContentClient } from './client.js';
import { StaffCourseAuthor } from '../courses/StaffCourseAuthor.js';
import { ScenarioEditor } from '../scenarios/ScenarioEditor.js';
import { SimulatorAuthor } from '../simulators/SimulatorAuthor.js';
import { LessonPublicationForm } from '../lessons/LessonPublicationForm.js';

type Selection = {
    record: StaffDraftRecord;
    lesson?: StaffLessonPreview;
    course?: StaffCoursePreview;
};
type StaffAuthoringDraftsProps = Readonly<{
    draftId: string;
    api: ContentClient;
    onBack: () => void;
    onFailure: (error: unknown) => void;
}>;

export function StaffAuthoringDrafts(props: StaffAuthoringDraftsProps) {
    return <StaffAuthoringDraftSession key={props.draftId} {...props} />;
}

function StaffAuthoringDraftSession({
    api,
    onBack,
    onFailure,
    draftId,
}: StaffAuthoringDraftsProps) {
    const expectedKind = useContext(StaffContentNavigationContext)?.route.kind;
    const [selection, setSelection] = useState<Selection>();
    const [busy, setBusy] = useState(false);
    const inFlight = useRef(false);
    const active = useRef(true);
    useEffect(() => {
        active.current = true;
        return () => {
            active.current = false;
        };
    }, []);
    const [message, setMessage] = useState('');
    const { validationRef, requestValidationFocus } = useValidationFocus();
    function listing() {
        onBack();
    }
    const open = useCallback(
        async (identity: string) => {
            if (inFlight.current) return;
            inFlight.current = true;
            setBusy(true);
            setMessage('');
            try {
                const record = await api.authoringDraft(identity);
                if (!active.current) return;
                if (expectedKind && record.document.kind !== expectedKind)
                    throw new Error('Saved draft kind does not match this content page.');
                const source = record.document.source_release_id;
                const selected: Selection = { record };
                if (source !== null && record.document.kind === 'lesson')
                    selected.lesson = await api.lessonPreview(source);
                else if (source !== null && record.document.kind === 'course')
                    selected.course = await api.coursePreview(source);
                if (active.current) setSelection(selected);
            } catch (error) {
                if (!active.current) return;
                setMessage(
                    'Saved draft could not be loaded. Retry or return to the content table.',
                );
                onFailure(error);
            } finally {
                inFlight.current = false;
                if (active.current) setBusy(false);
            }
        },
        [api, onFailure, expectedKind],
    );
    const requested = useRef<string | undefined>(undefined);
    useEffect(() => {
        if (draftId && requested.current !== draftId) {
            requested.current = draftId;
            void open(draftId);
        }
    }, [draftId, open]);
    async function execute(record: StaffDraftRecord) {
        if (inFlight.current) return;
        inFlight.current = true;
        setBusy(true);
        setMessage('');
        try {
            const result = await api.executeAuthoringDraft(record.draft_id, {});
            if (active.current) setSelection({ record: result });
        } catch (error) {
            if (!active.current) return;
            requestValidationFocus();
            setMessage(
                'The saved draft could not be confirmed. Reload it to review its current status.',
            );
            onFailure(error);
        } finally {
            inFlight.current = false;
            if (active.current) setBusy(false);
        }
    }
    function renderSelectedDraft(selected: Selection) {
        const { record } = selected;
        if (record.state === 'resolved')
            return (
                <section aria-label="Resolved staff draft">
                    <h2>Publication command recorded</h2>
                    <p className="text-break">
                        Operation {record.receipt?.operation_id} · Release{' '}
                        {record.receipt?.release_id}
                    </p>
                    <button className="btn btn-outline-secondary" onClick={listing}>
                        Back to content
                    </button>
                </section>
            );
        if (
            record.command?.kind === 'lesson_withdraw' ||
            record.command?.kind === 'course_withdraw' ||
            record.command?.kind === 'template_withdraw' ||
            record.command?.kind === 'scenario_withdraw'
        )
            return (
                <section aria-label="Recover withdrawal">
                    <h2>Recover saved withdrawal</h2>
                    <p className="text-break">
                        Draft {record.draft_id} · Release {record.command.release_id}
                    </p>
                    <button
                        className="btn btn-outline-primary"
                        disabled={busy}
                        onClick={() => void execute(record)}
                    >
                        Execute saved withdrawal
                    </button>
                    <button className="btn btn-outline-primary" disabled={busy} onClick={listing}>
                        Back to content
                    </button>
                </section>
            );
        if (record.document.kind === 'scenario')
            return (
                <ScenarioEditor
                    api={api}
                    recovery={record}
                    onBack={listing}
                    onFailure={onFailure}
                />
            );
        if (record.document.kind === 'template')
            return (
                <SimulatorAuthor
                    api={api}
                    recovery={record}
                    onBack={listing}
                    onFailure={onFailure}
                />
            );
        if (record.document.kind === 'course')
            return (
                <StaffCourseAuthor
                    key={record.draft_id}
                    api={api}
                    recovery={record}
                    {...(selected.course === undefined ? {} : { original: selected.course })}
                    onCancel={listing}
                    onPublished={listing}
                    onFailure={onFailure}
                />
            );
        return (
            <LessonPublicationForm
                key={record.draft_id}
                api={api}
                recovery={record}
                {...(selected.lesson === undefined ? {} : { source: selected.lesson })}
                onBack={listing}
                onPublished={listing}
                onFailure={onFailure}
            />
        );
    }
    return (
        <>
            {busy && (
                <p>
                    <output>Loading saved draft…</output>
                </p>
            )}
            {message && (
                <p ref={validationRef} tabIndex={-1} role="alert">
                    {message}
                </p>
            )}
            {selection ? (
                renderSelectedDraft(selection)
            ) : (
                <div className="d-flex gap-2">
                    <button
                        type="button"
                        className="btn btn-outline-primary"
                        disabled={busy}
                        onClick={() => void open(draftId)}
                    >
                        Retry saved draft
                    </button>
                    <button type="button" className="btn btn-outline-secondary" onClick={onBack}>
                        Back to content
                    </button>
                </div>
            )}
        </>
    );
}
