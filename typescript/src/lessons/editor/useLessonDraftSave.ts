import { useCallback, useEffect, useRef, useState } from 'react';

export interface LessonDraftStore<Document extends object, Result extends { draft_id: string }> {
    save: (document: Document, signal?: AbortSignal) => Promise<Result>;
    validate: (document: Document) => boolean;
    isRejected: (error: unknown) => boolean;
}

const AUTOSAVE_DELAY_MS = 2000;
/** One in-flight save; a response acknowledges only the snapshot it actually sent. */
export function useLessonDraftSave<Document extends object, Result extends { draft_id: string }>(
    retained: LessonDraftStore<Document, Result>,
    document: Document,
    enabled: boolean,
) {
    const serialized = JSON.stringify(document);
    const [saved, setSaved] = useState(serialized);
    const [savedAt, setSavedAt] = useState<Date | null>(null);
    const [saving, setSaving] = useState(false);
    const [failed, setFailed] = useState(false);
    const [failureMessage, setFailureMessage] = useState('');
    const [savedId, setSavedId] = useState<string>();
    const flight = useRef<Promise<Result | undefined> | null>(null);
    const uncertain = useRef<Document | null>(null);
    const controller = useRef(new AbortController());
    useEffect(() => {
        const active = new AbortController();
        controller.current = active;
        return () => active.abort();
    }, []);
    const save = useCallback(
        async (value: Document) => {
            if (flight.current) return flight.current;
            if (controller.current.signal.aborted) return;
            const snapshot = uncertain.current ?? value;
            if (!retained.validate(snapshot)) {
                uncertain.current = null;
                setFailed(true);
                setFailureMessage(
                    'Draft was not saved. Check field lengths and values, then retry save.',
                );
                return;
            }
            const signal = controller.current.signal;
            setSaving(true);
            setFailed(false);
            const request = (async () => {
                try {
                    const result = await retained.save(snapshot, signal);
                    if (!signal.aborted) {
                        uncertain.current = null;
                        setSaved(JSON.stringify(snapshot));
                        setSavedAt(new Date());
                        setSavedId(result.draft_id);
                        return result;
                    }
                } catch (error) {
                    if (!signal.aborted) {
                        const rejected = retained.isRejected(error);
                        uncertain.current = rejected ? null : snapshot;
                        setFailureMessage(
                            rejected
                                ? 'Draft was rejected. Check field lengths and values, then retry save.'
                                : 'Save could not be confirmed. Retry save before reviewing or leaving.',
                        );
                        setFailed(true);
                    }
                } finally {
                    flight.current = null;
                    if (!signal.aborted) setSaving(false);
                }
                return undefined;
            })();
            flight.current = request;
            return await request;
        },
        [retained],
    );
    useEffect(() => {
        if (!enabled || serialized === saved || saving || failed) return;
        const timer = setTimeout(() => {
            void save(document);
        }, AUTOSAVE_DELAY_MS);
        return () => clearTimeout(timer);
    }, [document, serialized, saved, saving, failed, enabled, save]);
    return { dirty: serialized !== saved, saving, failed, failureMessage, savedAt, savedId, save };
}
