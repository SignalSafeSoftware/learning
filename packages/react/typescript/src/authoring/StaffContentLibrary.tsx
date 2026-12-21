import { DetailBreadcrumbContext } from '@signalsafe/platform-react/detailBreadcrumbs';
import { DetailPageBack } from '@signalsafe/platform-react/HistoryDetailDialog';
import {
    type ReactNode,
    useCallback,
    useContext,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { useAuthoringHost } from './AuthoringHost.js';
import {
    contentCollections,
    contentPath,
    contentSessionKey,
    readContentRoute,
    type ContentRoute,
    type ContentEditorPage,
} from './staffContentRoutes.js';
import { StaffContentNavigationContext, useContentTitle } from './StaffContentNavigation.js';
import { StaffDetailBreadcrumbContext } from './StaffDetailBreadcrumb.js';
import type { TableConfig, TableSelection } from '@signalsafe/data-table/configuration';
import { NativePagedTable } from '@signalsafe/platform-react/NativePagedTable';
import { useTableActionFocus } from '@signalsafe/platform-react/useTableActionFocus';
import { textColumn, numberColumn } from '@signalsafe/platform-react/tableColumns';
import { zStaffContentEntry } from '@signalsafe/learning-core/contracts/authoring/zod';
import type {
    StaffContentEntry,
    StaffCoursePreview,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { type ContentClient } from './client.js';
import { ContentAuthoringCapability } from './ContentAuthoringCapability.js';
import { StaffAuthoringDrafts } from './StaffAuthoringDrafts.js';
import { ScenarioEditor } from '../scenarios/ScenarioEditor.js';
import { ScenarioRelease } from '../scenarios/ScenarioRelease.js';
import { LessonAuthor } from '../lessons/LessonAuthor.js';
import { SimulatorAuthor } from '../simulators/SimulatorAuthor.js';
import { SimulatorRelease } from '../simulators/SimulatorRelease.js';
import { StaffCourseAuthor } from '../courses/StaffCourseAuthor.js';
import { StaffCourseRelease } from '../courses/StaffCourseRelease.js';
import { isAbortedRequest } from './requestErrors.js';

type Kind = StaffContentEntry['kind'];
const titles: Record<Kind, string> = {
    scenario: 'Scenarios',
    lesson: 'Lessons',
    course: 'Courses',
    template: 'Simulators',
};
const createLabels: Record<Kind, string> = {
    scenario: 'Create scenario',
    lesson: 'Create lesson',
    course: 'Create course',
    template: 'Create simulator',
};

function draftActionLabel(row: StaffContentEntry): string {
    if (row.status === 'Publication recorded')
        return `View receipt for ${row.title || 'untitled draft'}`;
    const action = row.status === 'Draft' ? 'Edit' : 'Recover';
    return `${action} draft ${row.title || 'untitled draft'}`;
}
function recordActionLabel(row: StaffContentEntry, edit: boolean): string {
    if (row.record_type === 'release')
        return `${edit ? 'Edit' : 'View'} ${row.title}, version ${row.version}`;
    return draftActionLabel(row);
}
function contentViewTitle(route: Exclude<ContentRoute, { type: 'list' }>, kind: Kind): string {
    if (route.type === 'release' && route.mode === 'preview') return 'Preview';
    if (route.page === 'graph') return 'Graph editor';
    if (route.page === 'simulator') return 'Simulator editor';
    if (route.page === 'slides') return 'Slide editor';
    if (kind === 'lesson') return 'Lesson editor';
    if (kind === 'scenario') return 'Scenario editor';
    return 'Properties';
}

function CourseRelease({
    api,
    identity,
    editing = false,
    onBack,
    onEdit,
    onFailure,
}: Readonly<{
    api: ContentClient;
    identity: string;
    editing?: boolean;
    onBack: () => void;
    onEdit: () => void;
    onFailure: (error: unknown) => void;
}>) {
    const [preview, setPreview] = useState<StaffCoursePreview>();
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        const controller = new AbortController();
        void api
            .coursePreview(identity, controller.signal)
            .then((value) => {
                if (!controller.signal.aborted) setPreview(value);
            })
            .catch((error: unknown) => {
                if (!isAbortedRequest(error) && !controller.signal.aborted) {
                    setFailed(true);
                    onFailure(error);
                }
            });
        return () => controller.abort();
    }, [api, identity, onFailure]);
    useContentTitle(preview?.name);
    if (editing && preview)
        return (
            <StaffCourseAuthor
                api={api}
                original={preview}
                onCancel={onBack}
                onPublished={onBack}
                onFailure={onFailure}
            />
        );
    if (!preview)
        return (
            <section>
                <p role={failed ? 'alert' : 'status'}>
                    {failed ? 'Could not load course release.' : 'Loading course release…'}
                </p>
                <DetailPageBack>
                    <button type="button" onClick={onBack}>
                        Back to courses
                    </button>
                </DetailPageBack>
            </section>
        );
    return (
        <StaffCourseRelease
            api={api}
            entry={{ ...preview, step_count: preview.steps.length }}
            onBack={onBack}
            onVersion={onEdit}
            onChanged={onBack}
            onFailure={onFailure}
        />
    );
}

type ContentEditorContext = Readonly<{
    api: ContentClient;
    kind: Kind;
    route: ContentRoute;
    canAuthor: boolean;
    selected: StaffContentEntry | undefined;
    editingRelease: boolean;
    creating: boolean;
    back: () => void;
    editRelease: (id: string) => void;
    onFailure: (error: unknown) => void;
}>;

function releaseContentEditor({
    api,
    kind,
    selected,
    editingRelease,
    back,
    editRelease,
    onFailure,
}: ContentEditorContext & { selected: StaffContentEntry }) {
    if (kind === 'scenario')
        return (
            <ScenarioRelease
                api={api}
                releaseId={selected.record_id}
                editing={editingRelease}
                onBack={back}
                onFailure={onFailure}
            />
        );
    if (kind === 'lesson')
        return (
            <LessonAuthor
                api={api}
                releaseId={selected.record_id}
                editing={editingRelease}
                onBack={back}
                onFailure={onFailure}
            />
        );
    if (kind === 'template')
        return editingRelease ? (
            <SimulatorAuthor
                api={api}
                releaseId={selected.record_id}
                onBack={back}
                onFailure={onFailure}
            />
        ) : (
            <SimulatorRelease
                api={api}
                releaseId={selected.record_id}
                onBack={back}
                onFailure={onFailure}
            />
        );
    return (
        <CourseRelease
            api={api}
            identity={selected.record_id}
            editing={editingRelease}
            onBack={back}
            onEdit={() => editRelease(selected.record_id)}
            onFailure={onFailure}
        />
    );
}

function newContentEditor({ api, kind, back, onFailure }: ContentEditorContext) {
    if (kind === 'scenario')
        return <ScenarioEditor api={api} onBack={back} onFailure={onFailure} />;
    if (kind === 'lesson') return <LessonAuthor api={api} onBack={back} onFailure={onFailure} />;
    if (kind === 'template')
        return <SimulatorAuthor api={api} onBack={back} onFailure={onFailure} />;
    return <StaffCourseAuthor api={api} onCancel={back} onPublished={back} onFailure={onFailure} />;
}

function contentEditorForRoute(context: ContentEditorContext) {
    const { route, canAuthor, selected, api, back, onFailure, creating } = context;
    if (
        !canAuthor &&
        (route.type === 'new' ||
            route.type === 'draft' ||
            (route.type === 'release' && route.mode === 'edit'))
    )
        return <p role="alert">You do not have permission to author this content.</p>;
    if (selected?.record_type === 'draft')
        return (
            <StaffAuthoringDrafts
                key={selected.record_id}
                api={api}
                draftId={selected.record_id}
                onBack={back}
                onFailure={onFailure}
            />
        );
    if (selected) return releaseContentEditor({ ...context, selected });
    if (creating) return newContentEditor(context);
    return undefined;
}

function selectedContentEntry(
    route: ContentRoute,
    rows: readonly StaffContentEntry[],
    kind: Kind,
    detailTitle: Readonly<{ key: string; label: string }>,
    sessionKey: string,
): StaffContentEntry | undefined {
    if (route.type !== 'draft' && route.type !== 'release') return undefined;
    return (
        rows.find((row) => row.record_type === route.type && row.record_id === route.id) ?? {
            kind,
            record_type: route.type,
            record_id: route.id,
            title: detailTitle.key === sessionKey ? detailTitle.label : 'Loading content…',
            category: '',
            version: null,
            status: route.type === 'draft' ? 'Draft' : 'Published',
            updated_at: '',
        }
    );
}

function selectedRelationReleases(selection: TableSelection | undefined): string[] {
    return selection?.scope === 'selected'
        ? selection.ids.filter((id) => id.startsWith('release:')).map((id) => id.slice(8))
        : [];
}

export function StaffContentLibrary({
    api,
    kind,
    onFailure,
    attachments,
    canAuthor = true,
}: Readonly<{
    api: ContentClient;
    kind: Kind;
    canAuthor?: boolean;
    onFailure: (error: unknown) => void;
    attachments?: Readonly<{
        target: 'companies' | 'users';
        render: (
            releaseIds: readonly string[],
            onClose: () => void,
            onSaved: () => void,
        ) => ReactNode;
    }>;
}>) {
    const [relation, setRelation] = useState(false);
    const [relationSources, setRelationSources] = useState<TableSelection>();
    const selectedReleaseIds = selectedRelationReleases(relationSources);
    const hasRelationSources =
        selectedReleaseIds.length > 0 &&
        relationSources?.scope === 'selected' &&
        selectedReleaseIds.length === relationSources.ids.length;
    const host = useAuthoringHost();
    const { location, navigate, href } = host;
    const routeHref = useCallback(
        (target: ContentRoute) => {
            const path = contentPath(target);
            return href?.(path) ?? path;
        },
        [href],
    );
    const parsed = useMemo(() => readContentRoute(location.pathname), [location.pathname]);
    const route = useMemo<ContentRoute>(
        () => (parsed?.kind === kind ? parsed : { type: 'list', kind }),
        [parsed, kind],
    );
    const [savedSession, setSavedSession] = useState<{
        draftId: string;
        origin: ContentRoute;
    }>();
    const adoptingDraft = route.type === 'draft' && route.id === savedSession?.draftId;
    const editorRoute = useMemo<ContentRoute>(
        () =>
            adoptingDraft && savedSession && route.type === 'draft'
                ? { ...savedSession.origin, page: route.page }
                : route,
        [adoptingDraft, savedSession, route],
    );
    if (
        savedSession &&
        !adoptingDraft &&
        contentSessionKey(route) !== contentSessionKey(savedSession.origin)
    )
        setSavedSession(undefined);
    const sessionKey = contentSessionKey(editorRoute);
    const [detailTitle, setDetailTitle] = useState({ key: '', label: '' });
    const setTitle = useCallback(
        (label: string) => setDetailTitle({ key: sessionKey, label }),
        [sessionKey],
    );
    const editingRelease = editorRoute.type === 'release' && editorRoute.mode === 'edit';
    const creating = editorRoute.type === 'new';
    const [busy, setBusy] = useState(true);
    const [reload, setReload] = useState(0);
    const [rows, setRows] = useState<StaffContentEntry[]>([]);
    const [previousSession, setPreviousSession] = useState(sessionKey);
    if (previousSession !== sessionKey) {
        setPreviousSession(sessionKey);
        if (route.type === 'list') {
            setBusy(true);
            setReload((value) => value + 1);
        }
    }
    const selected = selectedContentEntry(editorRoute, rows, kind, detailTitle, sessionKey);
    const departure = useRef({ key: sessionKey, allowed: false });
    useLayoutEffect(() => {
        if (departure.current.key !== sessionKey)
            departure.current = { key: sessionKey, allowed: false };
    }, [sessionKey]);
    const allowDeparture = useCallback(() => {
        departure.current.allowed = true;
    }, []);
    const departureAllowed = useCallback(() => departure.current.allowed, []);
    const restore = useRef<string | undefined>(undefined);
    const restoreArmed = useRef(false);
    const restoreLabel = useRef<string | undefined>(undefined);
    const heading = useRef<HTMLElement>(null);
    const listing = !selected && !creating;
    useLayoutEffect(() => {
        if (!listing && restore.current) restoreArmed.current = true;
    });
    useTableActionFocus(
        heading,
        () => {
            const restored = rows.some(
                (row) => `${row.record_type}:${row.record_id}` === restore.current,
            );
            return listing && restoreArmed.current && !busy && restored
                ? restoreLabel.current
                : undefined;
        },
        () => {
            restore.current = undefined;
            restoreArmed.current = false;
        },
    );
    const back = useCallback(() => {
        navigate(contentCollections[kind]);
    }, [navigate, kind]);
    const open = useCallback(
        (row: StaffContentEntry, edit: boolean) => {
            restoreArmed.current = false;
            restore.current = `${row.record_type}:${row.record_id}`;
            restoreLabel.current = recordActionLabel(row, edit);
            const next: ContentRoute =
                row.record_type === 'draft'
                    ? { type: 'draft', kind, id: row.record_id, page: 'properties' }
                    : {
                          type: 'release',
                          kind,
                          id: row.record_id,
                          mode: edit ? 'edit' : 'preview',
                          page: 'properties',
                      };
            setDetailTitle({ key: contentSessionKey(next), label: row.title });
            navigate(contentPath(next));
        },
        [kind, navigate],
    );
    const changePage = useCallback(
        (page: ContentEditorPage) => {
            const next = { ...route, page };
            navigate(contentPath(next));
        },
        [route, navigate],
    );
    const editRelease = useCallback(
        (id: string) => {
            navigate(contentPath({ type: 'release', kind, id, mode: 'edit', page: 'properties' }));
        },
        [kind, navigate],
    );
    const previewRelease = useCallback(
        (id: string) => {
            navigate(
                contentPath({ type: 'release', kind, id, mode: 'preview', page: 'properties' }),
            );
        },
        [kind, navigate],
    );
    const savedDraft = useCallback(
        (id: string) => {
            if (route.type === 'list' || (route.type === 'draft' && route.id === id)) return;
            setSavedSession({ draftId: id, origin: editorRoute });
            navigate(contentPath({ type: 'draft', kind, id, page: route.page }), {
                replace: true,
            });
        },
        [kind, navigate, route, editorRoute],
    );
    const setBreadcrumb = useContext(StaffDetailBreadcrumbContext);
    const title = detailTitle.key === sessionKey ? detailTitle.label : selected?.title;
    useEffect(() => {
        if (route.type === 'list' || !setBreadcrumb) return;
        setBreadcrumb({
            label: creating ? createLabels[kind] : title || titles[kind],
            path: location.pathname,
            collectionPath: contentCollections[kind],
            view: contentViewTitle(route, kind),
            onBack: back,
        });
        return () => setBreadcrumb(undefined);
    }, [setBreadcrumb, route, creating, kind, title, location.pathname, back]);
    const config = useMemo<TableConfig<StaffContentEntry>>(
        () => ({
            id: `staff-content-${kind}`,
            caption: titles[kind],
            ...(host.regional ? { regional: host.regional } : {}),
            getRowId: (row) => `${row.record_type}:${row.record_id}`,
            ...(canAuthor && kind === 'course' ? { selection: 'multiple' } : {}),
            pageSize: 20,
            pageSizes: [10, 20, 50, 100],
            defaultSort: [{ column: 'title', direction: 'asc' }],
            columns: [
                textColumn<StaffContentEntry>(
                    'title',
                    kind === 'scenario' ? 'Scenario' : 'Name',
                    (row) => row.title || 'Untitled draft',
                ),
                textColumn<StaffContentEntry>('state', 'Status', (row) => row.status),
                numberColumn<StaffContentEntry>('version', 'Version', (row) => row.version),
                textColumn<StaffContentEntry>(
                    'category',
                    kind === 'template' ? 'Channel' : 'Category',
                    (row) => row.category,
                ),
                {
                    id: 'created_on',
                    label: 'Updated',
                    kind: 'date',
                    sortable: true,
                    operators: [],
                    value: (row) => row.updated_at,
                    format: (_value, row) =>
                        host.formatDateTime?.(row.updated_at) ?? row.updated_at,
                },
            ],
            toolbar: [
                ...(canAuthor && kind === 'course' && attachments
                    ? [
                          {
                              id: 'course-attachments',
                              icon: 'sliders' as const,
                              label: `Attach ${attachments.target}`,
                              enabled: !busy && hasRelationSources,
                              ...(!hasRelationSources
                                  ? { reason: 'Select published rows first.' }
                                  : {}),
                              run: () => setRelation(true),
                          },
                      ]
                    : []),

                ...(canAuthor
                    ? [
                          {
                              id: 'create',
                              label: createLabels[kind],
                              icon: 'add' as const,
                              enabled: !busy,
                              run: () => {
                                  navigate(contentPath({ type: 'new', kind, page: 'properties' }));
                              },
                          },
                      ]
                    : []),
            ],
            actions: [
                ...(canAuthor
                    ? [
                          {
                              id: `edit-${kind}`,
                              href: (row: StaffContentEntry) =>
                                  routeHref({
                                      type: 'release',
                                      kind,
                                      id: row.record_id,
                                      mode: 'edit',
                                      page: 'properties',
                                  }),
                              label: (row: StaffContentEntry) =>
                                  `Edit ${row.title}, version ${row.version}`,
                              icon: 'edit' as const,
                              permission: (row: StaffContentEntry) => ({
                                  visible: row.record_type === 'release',
                                  enabled: !busy,
                              }),
                              run: (row: StaffContentEntry) => {
                                  open(row, true);
                              },
                          },
                      ]
                    : []),
                {
                    id: 'view',
                    href: (row: StaffContentEntry) =>
                        routeHref({
                            type: 'release',
                            kind,
                            id: row.record_id,
                            mode: 'preview',
                            page: 'properties',
                        }),
                    label: (row) => `View ${row.title}, version ${row.version}`,
                    icon: 'view',
                    permission: (row) => ({
                        visible: row.record_type === 'release',
                        enabled: !busy,
                    }),
                    run: (row) => {
                        open(row, false);
                    },
                },
                {
                    id: 'recover',
                    href: (row: StaffContentEntry) =>
                        routeHref({ type: 'draft', kind, id: row.record_id, page: 'properties' }),
                    label: draftActionLabel,
                    icon: 'edit',
                    permission: (row) => ({
                        visible: canAuthor && row.record_type === 'draft',
                        enabled: !busy,
                    }),
                    run: (row) => {
                        open(row, true);
                    },
                },
            ],
        }),
        [
            kind,
            busy,
            hasRelationSources,
            open,
            navigate,
            attachments,
            canAuthor,
            routeHref,
            host.regional,
            host.formatDateTime,
        ],
    );
    const editor = contentEditorForRoute({
        api,
        kind,
        route,
        canAuthor,
        selected,
        editingRelease,
        creating,
        back,
        editRelease,
        onFailure,
    });
    const navigation = useMemo(
        () => ({
            route,
            setTitle,
            changePage,
            editRelease,
            previewRelease,
            savedDraft,
            allowDeparture,
            departureAllowed,
        }),
        [
            route,
            setTitle,
            changePage,
            editRelease,
            previewRelease,
            savedDraft,
            allowDeparture,
            departureAllowed,
        ],
    );
    if (!parsed && location.pathname.startsWith(`${contentCollections[kind]}/`))
        return (
            <section>
                <p role="alert">This content page does not exist.</p>
                {host.renderLink(contentCollections[kind], `Back to ${titles[kind].toLowerCase()}`)}
            </section>
        );
    return (
        <>
            {canAuthor &&
                relation &&
                attachments?.render(
                    selectedReleaseIds,
                    () => setRelation(false),
                    () => {
                        setRelation(false);
                        setReload((value) => value + 1);
                    },
                )}
            <section ref={heading} tabIndex={-1} aria-label={titles[kind]} hidden={!listing}>
                <p>
                    Drafts are private to your account. Published versions and saved recovery
                    receipts are retained.
                </p>
                <NativePagedTable
                    key={kind}
                    queryControls
                    {...(kind === 'course' && relationSources !== undefined
                        ? { selection: relationSources }
                        : {})}
                    {...(kind === 'course' ? { onSelection: setRelationSources } : {})}
                    config={config}
                    refreshKey={reload}
                    disabled={!listing || relation}
                    onLoading={setBusy}
                    parseRow={zStaffContentEntry.parse}
                    onFailure={onFailure}
                    read={async (query, signal) => {
                        const page = await api.contentPage(kind, query, signal);
                        if (!signal.aborted) setRows([...page.items]);
                        return page;
                    }}
                />
            </section>
            <StaffContentNavigationContext.Provider value={navigation}>
                <DetailBreadcrumbContext.Provider value={undefined}>
                    <ContentAuthoringCapability.Provider value={canAuthor}>
                        <div key={sessionKey}>{editor}</div>
                    </ContentAuthoringCapability.Provider>
                </DetailBreadcrumbContext.Provider>
            </StaffContentNavigationContext.Provider>
        </>
    );
}
