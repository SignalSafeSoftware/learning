import { StaffContentNavigationContext } from '../authoring/StaffContentNavigation.js';
import { matchesLessonSnapshot } from '@signalsafe/learning-core/content/categorySnapshots';
import { useContext, useEffect, useState } from 'react';
import type {
    StaffLessonPreview,
    StaffLessonPublicationReceipt,
    CategorySnapshotWire,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { type ContentClient, ContentHttpError } from '../authoring/client.js';
import { LessonPublicationForm } from './LessonPublicationForm.js';
import { LessonRelease } from './LessonRelease.js';

type ReleaseView = {
    kind: 'release';
    releaseId: string;
    notice: string;
    receipt?: StaffLessonPublicationReceipt;
};
type AuthorView =
    | { kind: 'loading'; failed?: boolean }
    | ReleaseView
    | {
          kind: 'draft';
          source?: StaffLessonPreview;
          category_snapshots?: CategorySnapshotWire[];
          previous?: ReleaseView;
      };

export function LessonAuthor({
    api,
    releaseId,
    editing = false,
    onBack,
    onFailure,
}: Readonly<{
    api: ContentClient;
    releaseId?: string;
    editing?: boolean;
    onBack: () => void;
    onFailure: (error: unknown) => void;
}>) {
    const navigation = useContext(StaffContentNavigationContext);
    const [view, setView] = useState<AuthorView>(() => {
        if (!releaseId) return { kind: 'draft' };
        if (editing) return { kind: 'loading' };
        return { kind: 'release', releaseId, notice: '' };
    });
    useEffect(() => {
        if (!editing || !releaseId) return;
        const controller = new AbortController();
        void Promise.all([
            api.lessonPreview(releaseId, controller.signal),
            api.lessonCategories(releaseId, controller.signal),
        ])
            .then(([source, manifest]) => {
                if (!matchesLessonSnapshot(source, manifest))
                    throw new ContentHttpError(
                        200,
                        'invalid_response',
                        'Invalid content response.',
                    );
                if (!controller.signal.aborted)
                    setView({
                        kind: 'draft',
                        source,
                        category_snapshots: manifest.category_snapshots,
                    });
            })
            .catch((error: unknown) => {
                if (!controller.signal.aborted) {
                    setView({ kind: 'loading', failed: true });
                    onFailure(error);
                }
            });
        return () => controller.abort();
    }, [api, editing, releaseId, onFailure]);
    if (view.kind === 'loading')
        return (
            <section>
                <p role={view.failed ? 'alert' : 'status'}>
                    {view.failed ? 'Could not load lesson for editing.' : 'Loading lesson…'}
                </p>
                <button type="button" className="btn btn-outline-secondary" onClick={onBack}>
                    Back to lessons
                </button>
            </section>
        );
    if (view.kind === 'draft')
        return (
            <LessonPublicationForm
                api={api}
                {...(view.source === undefined ? {} : { source: view.source })}
                {...(view.category_snapshots === undefined
                    ? {}
                    : { sourceCategorySnapshots: view.category_snapshots })}
                onFailure={onFailure}
                onBack={() => {
                    if (view.previous) setView(view.previous);
                    else onBack();
                }}
                onPublished={(receipt) =>
                    setView({
                        kind: 'release',
                        releaseId: receipt.release_id,
                        receipt,
                        notice: `Publication recorded by user ${receipt.actor_id}.`,
                    })
                }
            />
        );
    return (
        <LessonRelease
            key={view.releaseId}
            api={api}
            releaseId={view.releaseId}
            notice={view.notice}
            {...(view.receipt === undefined ? {} : { expected: view.receipt })}
            onBack={onBack}
            onFailure={onFailure}
            onNewVersion={(source, category_snapshots) =>
                navigation
                    ? navigation.editRelease(source.release_id)
                    : setView({ kind: 'draft', source, category_snapshots, previous: view })
            }
        />
    );
}
