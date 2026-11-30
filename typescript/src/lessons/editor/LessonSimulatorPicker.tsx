import { useLayoutEffect, useContext, useEffect, useId, useRef, useState } from 'react';
import type { LessonSlideDocumentInput } from '@signalsafe/learning-core/content/lessonContracts/types';
import {
    LessonSimulatorLibraryContext,
    createLessonSimulatorSnapshot,
    lessonSimulatorSourceId,
    lessonSimulatorSourceLabel,
    resolveSlideSimulator,
    setSlideSimulatorSnapshot,
    type LessonSimulatorOption,
} from './LessonSimulatorLibrary.js';

export function LessonSimulatorPicker({
    document,
    slideId,
    onChange,
}: Readonly<{
    document: LessonSlideDocumentInput;
    slideId: string;
    onChange: (document: LessonSlideDocumentInput, label?: string) => void;
}>) {
    const library = useContext(LessonSimulatorLibraryContext);
    const id = useId();
    const [options, setOptions] = useState<readonly LessonSimulatorOption[]>([]);
    const [nextPage, setNextPage] = useState<number>();
    const [listing, setListing] = useState(false);
    const [listError, setListError] = useState('');
    const [selectionError, setSelectionError] = useState('');
    const [pendingId, setPendingId] = useState<string>();
    const [retry, setRetry] = useState(0);
    const listRequest = useRef<AbortController | null>(null);
    const loadRequest = useRef<AbortController | null>(null);
    const latest = useRef(document);
    useLayoutEffect(() => {
        latest.current = document;
    });
    const effective = resolveSlideSimulator(document, slideId);
    const fingerprint = JSON.stringify([slideId, effective]);
    const latestFingerprint = useRef(fingerprint);
    useLayoutEffect(() => {
        latestFingerprint.current = fingerprint;
    });
    const requestInputs1 = [fingerprint, library] as const;
    const [previousRequestInputs1, setPreviousRequestInputs1] = useState<typeof requestInputs1>();
    if (
        !previousRequestInputs1 ||
        requestInputs1.some((value, index) => !Object.is(value, previousRequestInputs1[index]))
    ) {
        setPreviousRequestInputs1(requestInputs1);
        setPendingId(undefined);
    }
    useEffect(() => {
        loadRequest.current?.abort();
        loadRequest.current = null;
    }, [fingerprint, library]);
    useEffect(() => {
        return () => loadRequest.current?.abort();
    }, []);
    const requestInputs2 = [library, retry] as const;
    const [previousRequestInputs2, setPreviousRequestInputs2] = useState<typeof requestInputs2>();
    if (
        !previousRequestInputs2 ||
        requestInputs2.some((value, index) => !Object.is(value, previousRequestInputs2[index]))
    ) {
        setPreviousRequestInputs2(requestInputs2);
        if (library) {
            setListing(true);
            setListError('');
            setOptions([]);
            setNextPage(undefined);
        }
    }
    useEffect(() => {
        if (!library) return;
        const request = new AbortController();
        listRequest.current = request;

        library.list(0, request.signal).then(
            (page) => {
                if (request.signal.aborted) return;
                setOptions(page.options);
                setNextPage(page.nextPage);
                setListing(false);
            },
            () => {
                if (request.signal.aborted) return;
                setListError('Saved simulators could not be loaded.');
                setListing(false);
            },
        );
        return () => {
            request.abort();
            listRequest.current?.abort();
        };
    }, [library, retry]);
    if (!library) return null;
    const currentId = effective.simulator_source
        ? lessonSimulatorSourceId(effective.simulator_source)
        : '';
    const cancel = () => {
        loadRequest.current?.abort();
        loadRequest.current = null;
        setPendingId(undefined);
    };
    const select = async (value: string) => {
        cancel();
        setSelectionError('');
        if (!value) {
            const { simulator_source: _source, ...embedded } = resolveSlideSimulator(
                latest.current,
                slideId,
            );
            const next = setSlideSimulatorSnapshot(latest.current, slideId, embedded);
            if (next) onChange(next, 'Keep embedded simulator snapshot');
            return;
        }
        const option = options.find((item) => item.id === value);
        if (!option || value === currentId) return;
        const request = new AbortController();
        loadRequest.current = request;
        const baseline = latestFingerprint.current;
        setPendingId(value);
        try {
            const loaded = await library.load(option, request.signal);
            if (request.signal.aborted || baseline !== latestFingerprint.current) return;
            const snapshot = createLessonSimulatorSnapshot(
                loaded.simulator,
                loaded.simulator_content,
                loaded.simulator_source,
            );
            if (lessonSimulatorSourceId(snapshot.simulator_source) !== value)
                throw new Error('The library returned a different simulator.');
            const next = setSlideSimulatorSnapshot(latest.current, slideId, snapshot);
            if (next) onChange(next, 'Change saved simulator');
        } catch {
            if (!request.signal.aborted)
                setSelectionError(
                    'The saved simulator could not be loaded. It may be unavailable or incompatible. Your current simulator is unchanged.',
                );
        } finally {
            if (loadRequest.current === request) {
                loadRequest.current = null;
                setPendingId(undefined);
            }
        }
    };
    const more = async (pageNumber: number) => {
        listRequest.current?.abort();
        const request = new AbortController();
        listRequest.current = request;
        setListing(true);
        setListError('');
        try {
            const page = await library.list(pageNumber, request.signal);
            if (request.signal.aborted) return;
            setOptions((current) => [
                ...current,
                ...page.options.filter((item) => !current.some((old) => old.id === item.id)),
            ]);
            setNextPage(page.nextPage);
        } catch {
            if (!request.signal.aborted) setListError('More simulators could not be loaded.');
        } finally {
            if (!request.signal.aborted) setListing(false);
        }
    };
    return (
        <section aria-label="Simulator source">
            <label className="form-label" htmlFor={id}>
                Saved simulator
            </label>
            <select
                id={id}
                className="form-select"
                value={pendingId ?? currentId}
                onChange={(event) => void select(event.target.value)}
                aria-describedby={`${id}-scope`}
            >
                <option value="">Embedded simulator</option>
                {effective.simulator_source && !options.some((item) => item.id === currentId) && (
                    <option value={currentId}>
                        {lessonSimulatorSourceLabel(effective.simulator_source)} · saved snapshot
                    </option>
                )}
                {options.map((option) => (
                    <option key={option.id} value={option.id}>
                        {option.label}
                    </option>
                ))}
            </select>
            <p id={`${id}-scope`} className="form-text mb-0">
                Applies only to this simulator.
            </p>
            {listing && (
                <p>
                    <output>Loading saved simulators…</output>
                </p>
            )}
            {!listing && !listError && options.length === 0 && (
                <p>
                    <output>No saved simulators are available.</output>
                </p>
            )}
            {listError && (
                <>
                    <p role="alert">{listError}</p>
                    <button
                        className="btn btn-sm btn-secondary"
                        type="button"
                        onClick={() => setRetry((value) => value + 1)}
                    >
                        Retry saved simulators
                    </button>
                </>
            )}
            {nextPage !== undefined && (
                <button
                    className="btn btn-sm btn-secondary"
                    type="button"
                    disabled={listing}
                    onClick={() => void more(nextPage)}
                >
                    Load more simulators
                </button>
            )}
            {pendingId && (
                <>
                    <p>
                        <output>Loading simulator…</output>
                    </p>
                    <button className="btn btn-sm btn-secondary" type="button" onClick={cancel}>
                        Cancel simulator selection
                    </button>
                </>
            )}
            {selectionError && <p role="alert">{selectionError}</p>}
        </section>
    );
}
