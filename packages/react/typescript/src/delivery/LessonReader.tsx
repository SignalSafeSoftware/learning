import { LessonSlides } from '../lessons/editor/LessonSlides.js';
import { PropertyTable, PropertyRow } from '@signalsafe/platform-react/PropertyTable';
import {
    DetailActionGroup,
    DetailActionButton,
} from '@signalsafe/platform-react/DetailActionGroup';
import { DetailPageBack, DetailPageHeading } from '@signalsafe/platform-react/HistoryDetailDialog';
import { useDetailBreadcrumb } from '@signalsafe/platform-react/detailBreadcrumbs';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
    LessonDetail,
    LessonEntryBody,
} from '@signalsafe/learning-core/contracts/delivery/types';
import MarkdownPreview from '../lessons/editor/LegacyLessonMarkdown.js';
import type { LearningDeliveryClient } from './ports.js';
import { useLearningHost } from './LearningHost.js';
import { LessonCompletion } from './LessonCompletion.js';
import { lessonStudyTarget } from '@signalsafe/learning-core/delivery/lessonStudy';
export function LessonReader({
    api,
    entry,
    onBack,
    onFailure,
}: Readonly<{
    api: LearningDeliveryClient;
    entry: Pick<LessonEntryBody, 'lesson_id'> & Partial<Pick<LessonEntryBody, 'editing_revision'>>;
    onBack: () => void;
    onFailure: (error: unknown) => void;
}>) {
    const host = useLearningHost();
    const [lesson, setLesson] = useState<LessonDetail>();
    const revision = entry.editing_revision ?? lesson?.editing_revision;
    const target = useMemo(
        () =>
            revision === undefined
                ? undefined
                : lessonStudyTarget.parse({
                      lesson_id: entry.lesson_id,
                      source: {
                          kind: 'lesson',
                          lesson_id: entry.lesson_id,
                          editing_revision: revision,
                      },
                  }),
        [entry.lesson_id, revision],
    );
    const [reload, setReload] = useState(0);
    const [loading, setLoading] = useState(true);
    const heading = useRef<HTMLHeadingElement>(null);
    const fail = useCallback(
        (error: unknown) => {
            if (
                host.errors.isHttpError(error) &&
                ([401, 403, 409].includes(error.status) || error.code === 'authentication_changed')
            )
                setLesson(undefined);
            onFailure(error);
        },
        [onFailure, host.errors],
    );
    const breadcrumbReturn = useDetailBreadcrumb(lesson?.title || undefined, 'Lessons', onBack);
    useEffect(() => {
        heading.current?.focus();
    }, []);
    const requestInputs1 = [api, entry.lesson_id, entry.editing_revision, fail, reload] as const;
    const [previousRequestInputs1, setPreviousRequestInputs1] = useState<typeof requestInputs1>();
    if (
        !previousRequestInputs1 ||
        requestInputs1.some((value, index) => !Object.is(value, previousRequestInputs1[index]))
    ) {
        setPreviousRequestInputs1(requestInputs1);
        setLesson(undefined);
        setLoading(true);
    }
    useEffect(() => {
        const controller = new AbortController();

        void api.lessons
            .detail(entry.lesson_id, controller.signal)
            .then((value) => {
                if (controller.signal.aborted) return;
                if (
                    (entry.editing_revision !== undefined &&
                        value.editing_revision !== entry.editing_revision) ||
                    !value.is_active
                )
                    throw host.errors.create(
                        409,
                        'conflict',
                        'lesson changed or was archived. Reload lessons before reading.',
                    );
                setLesson(value);
            })
            .catch((error: unknown) => {
                if (!controller.signal.aborted) fail(error);
            })
            .finally(() => {
                if (!controller.signal.aborted) setLoading(false);
            });
        return () => controller.abort();
    }, [api, entry.lesson_id, entry.editing_revision, fail, reload]);
    const unavailableTitle = loading ? 'Loading lesson…' : 'lesson unavailable';
    return (
        <section aria-labelledby="lesson-read-title" aria-busy={loading}>
            {!breadcrumbReturn && (
                <DetailPageBack>
                    <button className="btn btn-outline-secondary mb-3" onClick={onBack}>
                        Back to lessons
                    </button>
                </DetailPageBack>
            )}
            <DetailPageHeading
                className="text-break"
                id="lesson-read-title"
                ref={heading}
                tabIndex={-1}
            >
                {lesson ? lesson.title || 'Untitled lesson' : unavailableTitle}
            </DetailPageHeading>
            <PropertyTable
                title="lesson properties"
                headerActions={
                    <DetailActionGroup label="Detail actions">
                        <DetailActionButton
                            icon="refresh"
                            label="Reload lesson"
                            disabled={loading}
                            onClick={() => setReload((value) => value + 1)}
                        />
                    </DetailActionGroup>
                }
            >
                <PropertyRow label="Revision">
                    {lesson?.editing_revision ?? 'Not available'}
                </PropertyRow>
                <PropertyRow label="Category">{lesson?.category ?? 'Not available'}</PropertyRow>
            </PropertyTable>
            {loading && (
                <p>
                    <output>Loading lesson…</output>
                </p>
            )}
            {lesson && target && (
                <article className="text-break">
                    {lesson.description && <p>{lesson.description}</p>}
                    {lesson.summary &&
                        lesson.summary !== lesson.description &&
                        lesson.summary !== lesson.short_takeaway && <p>{lesson.summary}</p>}
                    {lesson.content_json ? (
                        <LessonSlides document={lesson.content_json} readOnly />
                    ) : (
                        <MarkdownPreview
                            key={lesson.lesson_id + ':' + lesson.editing_revision}
                            source={lesson.content_markdown}
                            onSubmitCheckpointAttempt={async (command) => {
                                try {
                                    await api.lessonStudy.checkpoint(target, command);
                                } catch (error) {
                                    fail(error);
                                    throw error;
                                }
                            }}
                        />
                    )}
                    {lesson.short_takeaway && (
                        <p>
                            <strong>Takeaway: </strong>
                            {lesson.short_takeaway}
                        </p>
                    )}
                </article>
            )}
            {target && (
                <LessonCompletion
                    api={api}
                    target={target}
                    canComplete={lesson !== undefined}
                    onFailure={fail}
                />
            )}
            {host.renderLessonHistory(entry.lesson_id, onFailure)}
        </section>
    );
}
