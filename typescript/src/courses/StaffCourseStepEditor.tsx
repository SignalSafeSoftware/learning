import { authoringUuid } from '@signalsafe/content-editor-react/authoringUuid';
import { useValidationFocus } from '@signalsafe/content-editor-react/useValidationFocus';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import type {
    StaffCourseStep,
    StaffCourseDependency,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { type ContentClient } from '../authoring/client.js';
import { isAbortedRequest } from '../authoring/requestErrors.js';

export function StaffCourseStepEditor({
    api,
    onAdd,
    onCancel,
    onFailure,
}: Readonly<{
    api: ContentClient;
    onAdd: (step: StaffCourseStep) => void;
    onCancel: () => void;
    onFailure: (error: unknown) => void;
}>) {
    const [kind, setKind] = useState<StaffCourseStep['step_type']>('lesson');
    const [identity, setIdentity] = useState('');
    const [content, setContent] = useState<StaffCourseDependency>();
    const [loading, setLoading] = useState(false);
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [required, setRequired] = useState(true);
    const [message, setMessage] = useState('');
    const { validationRef, requestValidationFocus } = useValidationFocus();
    const controller = useRef<AbortController | undefined>(undefined);
    useEffect(() => () => controller.current?.abort(), []);
    function resetSource() {
        controller.current?.abort();
        setLoading(false);
        setContent(undefined);
        setMessage('');
    }
    async function load(event: SyntheticEvent) {
        event.preventDefault();
        controller.current?.abort();
        const current = new AbortController();
        controller.current = current;
        setLoading(true);
        setContent(undefined);
        setMessage('');
        try {
            const value = await api.courseDependency(kind, identity, current.signal);
            if (current.signal.aborted) return;
            if (value.withdrawn_at !== null) {
                setMessage('This release has been withdrawn. Choose another published version.');
                requestValidationFocus();
                return;
            }
            setContent(value);
            setName(value.name);
        } catch (error) {
            if (!current.signal.aborted && !isAbortedRequest(error)) {
                setMessage('The published release could not be loaded.');
                requestValidationFocus();
                onFailure(error);
            }
        } finally {
            if (!current.signal.aborted) setLoading(false);
        }
    }
    function add(content: StaffCourseDependency) {
        if (content.step_type !== kind || content.content.release_id !== identity) return;
        onAdd({
            step_id: authoringUuid(),
            order: 0,
            step_type: kind,
            required,
            completion_mode: kind === 'lesson' ? 'manual' : 'scenario',
            name,
            description,
            content: { ...content.content },
        });
    }
    return (
        <section className="card p-3 mb-3" aria-label="Add course step">
            <form onSubmit={(event) => void load(event)}>
                <label className="form-label d-block">
                    Step type{' '}
                    <select
                        className="form-select"
                        value={kind}
                        onChange={(event) => {
                            resetSource();
                            const next = event.target.value;
                            if (next === 'lesson' || next === 'practice_scenario') setKind(next);
                        }}
                    >
                        <option value="lesson">Lesson</option>
                        <option value="practice_scenario">Practice scenario</option>
                    </select>
                </label>
                <label className="form-label d-block">
                    Published release ID{' '}
                    <input
                        className="form-control"
                        required
                        value={identity}
                        onChange={(event) => {
                            resetSource();
                            setIdentity(event.target.value);
                        }}
                    />
                </label>
                <button type="submit" className="btn btn-outline-primary" disabled={loading}>
                    {loading ? 'Loading release…' : 'Load published release'}
                </button>
            </form>
            {loading && (
                <p>
                    <output>Loading published release…</output>
                </p>
            )}
            {message && (
                <p ref={validationRef} tabIndex={-1} role="alert">
                    {message}
                </p>
            )}
            {content && (
                <div className="mt-3">
                    <p className="text-break">
                        {content.name} · version {content.content.version}
                    </p>
                    <label className="form-label d-block">
                        Step name{' '}
                        <input
                            className="form-control"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                        />
                    </label>
                    <label className="form-label d-block">
                        Step description{' '}
                        <textarea
                            className="form-control"
                            value={description}
                            onChange={(event) => setDescription(event.target.value)}
                        />
                    </label>
                    <label className="form-check-label d-block mb-3">
                        <input
                            type="checkbox"
                            className="form-check-input me-2"
                            checked={required}
                            onChange={(event) => setRequired(event.target.checked)}
                        />{' '}
                        Required step
                    </label>
                    <button
                        type="button"
                        className="btn btn-primary"
                        disabled={name.trim().length === 0}
                        onClick={() => add(content)}
                    >
                        Add step
                    </button>
                </div>
            )}
            <button type="button" className="btn btn-outline-secondary mt-2" onClick={onCancel}>
                Cancel step
            </button>
        </section>
    );
}
