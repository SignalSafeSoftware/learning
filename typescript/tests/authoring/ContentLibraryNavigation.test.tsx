import { useContext, useState, type ComponentProps } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StaffContentLibrary } from '../../src/authoring/StaffContentLibrary.js';
import {
    StaffContentNavigationContext,
    useContentTitle,
} from '../../src/authoring/StaffContentNavigation.js';
import { StaffDetailBreadcrumbContext } from '../../src/authoring/StaffDetailBreadcrumb.js';
import type { StaffContentEntry } from '@signalsafe/learning-core/contracts/authoring/types';
import type { ContentClient } from '../../src/authoring/client.js';
import { AuthoringMemoryHost } from './authoringMemoryFixture.js';
import { contentClientFixture } from './contentClientFixture.js';
import { preview, receipt } from './staffCourseFixture.js';
afterEach(() => vi.restoreAllMocks());
const DRAFT = '00000000-0000-0000-0000-000000000099';
const RELEASE = preview.release_id;
/** A public navigation-port consumer keeps these parent workflow tests independent of leaf editors. */
function Editor({ label, onBack }: Readonly<{ label: string; onBack: () => void }>) {
    const navigation = useContext(StaffContentNavigationContext);
    if (!navigation) throw new Error('Expected authoring navigation');
    const [text, setText] = useState('');
    useContentTitle(label + ' title');
    return (
        <section aria-label={label}>
            <h2>{label}</h2>
            <input
                aria-label="Uncommitted title"
                value={text}
                onChange={(event) => setText(event.target.value)}
            />
            <output aria-label="Current editor route">{JSON.stringify(navigation.route)}</output>
            <button onClick={() => navigation.savedDraft(DRAFT)}>Retain draft address</button>
            <button onClick={() => navigation.changePage('graph')}>Graph tab</button>
            <button onClick={() => navigation.changePage('simulator')}>Simulator tab</button>
            <button onClick={() => navigation.changePage('properties')}>Properties tab</button>
            <button onClick={() => navigation.editRelease(RELEASE)}>Edit retained release</button>
            <button onClick={() => navigation.previewRelease(RELEASE)}>
                Preview retained release
            </button>
            <button
                onClick={() => {
                    navigation.allowDeparture();
                    setText(String(navigation.departureAllowed()));
                }}
            >
                Permit departure
            </button>
            <button onClick={onBack}>Return to collection</button>
        </section>
    );
}
vi.mock('../../src/courses/StaffCourseAuthor.js', () => ({
    StaffCourseAuthor: (
        props: ComponentProps<
            typeof import('../../src/courses/StaffCourseAuthor.js').StaffCourseAuthor
        >,
    ) => (
        <>
            <Editor
                label={props.original ? 'Version course' : 'New course'}
                onBack={props.onCancel}
            />
            <button onClick={() => props.onPublished(receipt)}>Publication recorded</button>
        </>
    ),
}));
vi.mock('../../src/lessons/LessonAuthor.js', () => ({
    LessonAuthor: (
        props: ComponentProps<typeof import('../../src/lessons/LessonAuthor.js').LessonAuthor>,
    ) => (
        <Editor label={props.releaseId ? 'Released lesson' : 'New lesson'} onBack={props.onBack} />
    ),
}));
vi.mock('../../src/scenarios/ScenarioEditor.js', () => ({
    ScenarioEditor: (
        props: ComponentProps<
            typeof import('../../src/scenarios/ScenarioEditor.js').ScenarioEditor
        >,
    ) => <Editor label="New scenario" onBack={props.onBack} />,
}));
vi.mock('../../src/scenarios/ScenarioRelease.js', () => ({
    ScenarioRelease: (
        props: ComponentProps<
            typeof import('../../src/scenarios/ScenarioRelease.js').ScenarioRelease
        >,
    ) => <Editor label="Released scenario" onBack={props.onBack} />,
}));
vi.mock('../../src/simulators/SimulatorAuthor.js', () => ({
    SimulatorAuthor: (
        props: ComponentProps<
            typeof import('../../src/simulators/SimulatorAuthor.js').SimulatorAuthor
        >,
    ) => (
        <Editor
            label={props.releaseId ? 'Version simulator' : 'New simulator'}
            onBack={props.onBack}
        />
    ),
}));
vi.mock('../../src/simulators/SimulatorRelease.js', () => ({
    SimulatorRelease: (
        props: ComponentProps<
            typeof import('../../src/simulators/SimulatorRelease.js').SimulatorRelease
        >,
    ) => <Editor label="Released simulator" onBack={props.onBack} />,
}));
vi.mock('../../src/authoring/StaffAuthoringDrafts.js', () => ({
    StaffAuthoringDrafts: (
        props: ComponentProps<
            typeof import('../../src/authoring/StaffAuthoringDrafts.js').StaffAuthoringDrafts
        >,
    ) => <Editor label="Retained draft" onBack={props.onBack} />,
}));
vi.mock('../../src/courses/StaffCourseRelease.js', () => ({
    StaffCourseRelease: (
        props: ComponentProps<
            typeof import('../../src/courses/StaffCourseRelease.js').StaffCourseRelease
        >,
    ) => (
        <section aria-label="Course publication">
            <h2>{props.entry.name}</h2>
            <button onClick={() => props.onVersion(preview)}>Version course publication</button>
            <button onClick={props.onBack}>Return to collection</button>
            <button onClick={props.onChanged}>Publication changed</button>
        </section>
    ),
}));
function ports(rows: StaffContentEntry[] = []) {
    const read = vi.fn<ContentClient['contentPage']>().mockImplementation(async (_kind, query) => ({
        items: rows,
        page: query.page,
        pageSize: query.pageSize,
        total: rows.length,
    }));
    const course = vi.fn<ContentClient['coursePreview']>().mockResolvedValue(preview);
    return {
        read,
        course,
        api: contentClientFixture({ contentPage: read, coursePreview: course }),
    };
}
function row(
    kind: StaffContentEntry['kind'],
    patch: Partial<StaffContentEntry> = {},
): StaffContentEntry {
    return {
        kind,
        record_id: RELEASE,
        record_type: 'release',
        title: 'Available record',
        version: 1,
        status: 'Published',
        category: 'security',
        updated_at: preview.published_at,
        ...patch,
    };
}
function mount(
    path: string,
    kind: StaffContentEntry['kind'],
    api: ContentClient,
    extra: Partial<ComponentProps<typeof StaffContentLibrary>> = {},
) {
    const failed = vi.fn(),
        breadcrumb = vi.fn();
    const view = render(
        <AuthoringMemoryHost initialEntries={[path]}>
            <StaffDetailBreadcrumbContext.Provider value={breadcrumb}>
                <StaffContentLibrary api={api} kind={kind} onFailure={failed} {...extra} />
            </StaffDetailBreadcrumbContext.Provider>
        </AuthoringMemoryHost>,
    );
    return { ...view, failed, breadcrumb };
}
describe('content workspace navigation port', () => {
    it('reloads the data-table controller when the host switches collection kind', async () => {
        const p = ports();
        const failure = vi.fn();
        function Collection({ kind }: Readonly<{ kind: StaffContentEntry['kind'] }>) {
            return (
                <AuthoringMemoryHost initialEntries={['/courses']}>
                    <StaffContentLibrary api={p.api} kind={kind} onFailure={failure} />
                </AuthoringMemoryHost>
            );
        }
        const view = render(<Collection kind="course" />);
        await waitFor(() =>
            expect(screen.getByRole('button', { name: 'Create course' })).toBeEnabled(),
        );
        view.rerender(<Collection kind="lesson" />);
        await waitFor(() =>
            expect(screen.getByRole('button', { name: 'Create lesson' })).toBeEnabled(),
        );
        expect(p.read).toHaveBeenLastCalledWith(
            'lesson',
            expect.anything(),
            expect.any(AbortSignal),
        );
        view.rerender(<Collection kind="course" />);
        await waitFor(() =>
            expect(screen.getByRole('button', { name: 'Create course' })).toBeEnabled(),
        );
        expect(p.read).toHaveBeenLastCalledWith(
            'course',
            expect.anything(),
            expect.any(AbortSignal),
        );
        expect(failure).not.toHaveBeenCalled();
    });

    it('formats release and draft action URLs through the static host without changing logical routes', async () => {
        const p = ports([
            row('course'),
            row('course', {
                record_id: DRAFT,
                record_type: 'draft',
                status: 'Draft',
                version: null,
            }),
        ]);
        render(
            <AuthoringMemoryHost initialEntries={['/courses']} href={(path) => '#' + path}>
                <StaffContentLibrary api={p.api} kind="course" onFailure={vi.fn()} />
            </AuthoringMemoryHost>,
        );
        expect(
            await screen.findByRole('link', { name: 'Edit Available record, version 1' }),
        ).toHaveAttribute('href', `#/courses/releases/${RELEASE}/edit/properties`);
        expect(
            screen.getByRole('link', { name: 'View Available record, version 1' }),
        ).toHaveAttribute('href', `#/courses/releases/${RELEASE}/preview`);
        expect(screen.getByRole('link', { name: 'Edit draft Available record' })).toHaveAttribute(
            'href',
            `#/courses/drafts/${DRAFT}/edit/properties`,
        );
        fireEvent.click(screen.getByRole('link', { name: 'View Available record, version 1' }));
        expect(await screen.findByRole('heading', { name: preview.name })).toBeVisible();
    });

    it.each([
        ['scenario', '/scenarios/new/edit/properties', 'New scenario'],
        ['lesson', '/lessons/new/edit/properties', 'New lesson'],
        ['template', '/simulators/new/edit/properties', 'New simulator'],
        ['course', '/courses/new/edit/properties', 'New course'],
    ] as const)(
        'opens the current %s author and returns to its collection',
        async (kind, path, label) => {
            const p = ports();
            mount(path, kind, p.api);
            expect(screen.getByRole('heading', { name: label })).toBeVisible();
            fireEvent.click(screen.getByRole('button', { name: 'Return to collection' }));
            await waitFor(() =>
                expect(
                    screen.getByRole('button', {
                        name: `Create ${kind === 'template' ? 'simulator' : kind}`,
                    }),
                ).toBeEnabled(),
            );
            expect(p.read).toHaveBeenCalled();
        },
    );
    it('adopts a saved draft address without remounting its editable session and resets on departure', async () => {
        const errors = vi.spyOn(console, 'error');
        const p = ports();
        const { breadcrumb } = mount('/scenarios/new/edit/properties', 'scenario', p.api);
        fireEvent.change(screen.getByLabelText('Uncommitted title'), {
            target: { value: 'Unsent text' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Retain draft address' }));
        expect(screen.getByRole('heading', { name: 'New scenario' })).toBeVisible();
        expect(screen.getByLabelText('Uncommitted title')).toHaveValue('Unsent text');
        expect(screen.getByLabelText('Current editor route')).toHaveTextContent(DRAFT);
        fireEvent.click(screen.getByRole('button', { name: 'Retain draft address' }));
        fireEvent.click(screen.getByRole('button', { name: 'Graph tab' }));
        await waitFor(() =>
            expect(breadcrumb).toHaveBeenCalledWith(
                expect.objectContaining({ view: 'Graph editor', label: 'Create scenario' }),
            ),
        );
        fireEvent.click(screen.getByRole('button', { name: 'Properties tab' }));
        fireEvent.click(screen.getByRole('button', { name: 'Permit departure' }));
        expect(screen.getByLabelText('Uncommitted title')).toHaveValue('true');
        await act(async () =>
            fireEvent.click(screen.getByRole('button', { name: 'Return to collection' })),
        );
        const create = await screen.findByRole('button', { name: 'Create scenario' });
        await waitFor(() => expect(create).toBeEnabled());
        await act(async () => fireEvent.click(create));
        expect(screen.getByLabelText('Uncommitted title')).toHaveValue('');
        expect(errors).not.toHaveBeenCalled();
    });
    it.each([
        ['scenario', '/scenarios/releases/source/preview', 'Released scenario'],
        ['lesson', '/lessons/releases/source/preview', 'Released lesson'],
        ['template', '/simulators/releases/source/preview', 'Released simulator'],
        ['template', '/simulators/releases/source/edit/properties', 'Version simulator'],
        ['course', '/courses/drafts/source/edit/properties', 'Retained draft'],
    ] as const)('chooses %s release/draft presentation from a deep link', (_kind, path, label) => {
        const p = ports();
        mount(path, _kind, p.api);
        expect(screen.getByRole('heading', { name: label })).toBeVisible();
    });
    it('routes preview and version creation through the current course release identity', async () => {
        const p = ports();
        mount(`/courses/releases/${RELEASE}/preview`, 'course', p.api);
        expect(await screen.findByRole('heading', { name: preview.name })).toBeVisible();
        fireEvent.click(screen.getByRole('button', { name: 'Version course publication' }));
        expect(await screen.findByRole('heading', { name: 'Version course' })).toBeVisible();
        fireEvent.click(screen.getByRole('button', { name: 'Preview retained release' }));
        expect(await screen.findByRole('heading', { name: preview.name })).toBeVisible();
        fireEvent.click(screen.getByRole('button', { name: 'Publication changed' }));
        await waitFor(() =>
            expect(screen.getByRole('button', { name: 'Create course' })).toBeEnabled(),
        );
    });
    it('identifies a lesson slide-editor deep link in its breadcrumb', async () => {
        const p = ports();
        const path = `/lessons/releases/${RELEASE}/edit/slides`;
        const { breadcrumb } = mount(path, 'lesson', p.api);
        expect(screen.getByRole('heading', { name: 'Released lesson' })).toBeVisible();
        await waitFor(() =>
            expect(breadcrumb).toHaveBeenCalledWith(
                expect.objectContaining({
                    collectionPath: '/lessons',
                    path,
                    view: 'Slide editor',
                }),
            ),
        );
    });
    it('provides simulator editor breadcrumbs for its secondary tab', async () => {
        const p = ports();
        const { breadcrumb } = mount('/simulators/new/edit/properties', 'template', p.api);
        fireEvent.click(screen.getByRole('button', { name: 'Simulator tab' }));
        await waitFor(() =>
            expect(breadcrumb).toHaveBeenCalledWith(
                expect.objectContaining({ view: 'Simulator editor' }),
            ),
        );
    });
    it('reports a failed course preview and cancels the pending request on unmount', async () => {
        const p = ports();
        const failure = new Error('not available');
        p.course.mockRejectedValueOnce(failure);
        const { failed } = mount(`/courses/releases/${RELEASE}/preview`, 'course', p.api);
        expect(await screen.findByRole('alert')).toHaveTextContent(
            'Could not load course release.',
        );
        expect(failed).toHaveBeenCalledWith(failure);
        fireEvent.click(screen.getByRole('button', { name: 'Back to courses' }));
        await waitFor(() =>
            expect(screen.getByRole('button', { name: 'Create course' })).toBeEnabled(),
        );
    });
    it('renders the host link for malformed deep links', () => {
        const p = ports();
        mount('/lessons/unsupported/private/edit/graph', 'lesson', p.api);
        expect(screen.getByRole('alert')).toHaveTextContent('This content page does not exist.');
        expect(screen.getByRole('link', { name: 'Back to lessons' })).toHaveAttribute(
            'href',
            '/lessons',
        );
    });
    it('offers scenario release editing through the shared editor route', async () => {
        const p = ports([row('scenario')]);
        mount('/scenarios', 'scenario', p.api);
        const edit = await screen.findByRole('link', {
            name: 'Edit Available record, version 1',
        });
        expect(edit).toHaveAttribute('href', `/scenarios/releases/${RELEASE}/edit/properties`);
        fireEvent.click(edit);
        expect(await screen.findByRole('heading', { name: 'Released scenario' })).toBeVisible();
    });

    it('keeps lesson table editing on the parent lesson page without a slide action', async () => {
        const p = ports([
            row('lesson'),
            row('lesson', {
                record_type: 'draft',
                record_id: DRAFT,
                status: 'Draft',
                version: null,
            }),
        ]);
        mount('/lessons', 'lesson', p.api);
        expect(
            await screen.findByRole('link', { name: 'Edit Available record, version 1' }),
        ).toHaveAttribute('href', `/lessons/releases/${RELEASE}/edit/properties`);
        expect(screen.getByRole('link', { name: 'Edit draft Available record' })).toHaveAttribute(
            'href',
            `/lessons/drafts/${DRAFT}/edit/properties`,
        );
        expect(screen.queryByRole('link', { name: /^Edit slides for/ })).not.toBeInTheDocument();
    });

    it('hides authoring for deep links when capability is absent', () => {
        const p = ports();
        mount(`/courses/drafts/${DRAFT}/edit/properties`, 'course', p.api, { canAuthor: false });
        expect(screen.getByRole('alert')).toHaveTextContent(
            'You do not have permission to author this content.',
        );
    });
    it('opens the existing edit/view/draft actions from table rows with authoring labels', async () => {
        const errors = vi.spyOn(console, 'error');
        const rows = [
            row('lesson'),
            row('lesson', {
                record_type: 'draft',
                record_id: DRAFT,
                status: 'Publication recorded',
                title: '',
                version: null,
            }),
        ];
        const p = ports(rows);
        mount('/lessons', 'lesson', p.api);
        const receiptLink = await screen.findByRole('link', {
            name: 'View receipt for untitled draft',
        });
        await act(async () => fireEvent.click(receiptLink));
        expect(screen.getByRole('heading', { name: 'Retained draft' })).toBeVisible();
        await act(async () =>
            fireEvent.click(screen.getByRole('button', { name: 'Return to collection' })),
        );
        const editLink = await screen.findByRole('link', {
            name: 'Edit Available record, version 1',
        });
        await act(async () => fireEvent.click(editLink));
        expect(screen.getByRole('heading', { name: 'Released lesson' })).toBeVisible();
        expect(errors).not.toHaveBeenCalled();
    });
});

it('passes only selected published identities to host attachments and refreshes after saving', async () => {
    const p = ports([
        row('course'),
        row('course', {
            record_type: 'draft',
            record_id: DRAFT,
            status: 'Draft',
            title: 'Private draft',
            version: null,
        }),
    ]);
    const attachments: NonNullable<ComponentProps<typeof StaffContentLibrary>['attachments']> = {
        target: 'users',
        render: (ids, onClose, onSaved) => (
            <section aria-label="Host assignments">
                <output aria-label="Attached release identities">{ids.join(',')}</output>
                <button onClick={onClose}>Close assignment</button>
                <button onClick={onSaved}>Save assignment</button>
            </section>
        ),
    };
    mount('/courses', 'course', p.api, { attachments });
    const action = await screen.findByRole('button', { name: /^Attach users/ });
    expect(action).toBeDisabled();
    fireEvent.click(await screen.findByRole('checkbox', { name: `Select row release:${RELEASE}` }));
    await waitFor(() => expect(action).toBeEnabled());
    fireEvent.click(action);
    expect(screen.getByLabelText('Attached release identities')).toHaveTextContent(RELEASE);
    fireEvent.click(screen.getByRole('button', { name: 'Close assignment' }));
    await waitFor(() => expect(action).toBeEnabled());
    fireEvent.click(action);
    const count = p.read.mock.calls.length;
    p.read.mockImplementationOnce(async (_kind, q) => ({
        items: [
            row('course', { title: 'Changed after assignment' }),
            row('course', {
                record_type: 'draft',
                record_id: DRAFT,
                status: 'Draft',
                title: 'Private draft',
                version: null,
            }),
        ],
        total: 2,
        page: q.page,
        pageSize: q.pageSize,
    }));
    fireEvent.click(screen.getByRole('button', { name: 'Save assignment' }));
    expect(
        await screen.findByRole('link', { name: 'View Changed after assignment, version 1' }),
    ).toBeVisible();
    expect(p.read.mock.calls.length).toBeGreaterThan(count);
    fireEvent.click(screen.getByRole('checkbox', { name: `Select row draft:${DRAFT}` }));
    expect(action).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox', { name: `Select row release:${RELEASE}` }));
    expect(action).toBeDisabled();
});
it('ignores a late table result after its request has been aborted', async () => {
    const p = ports();
    let done: (value: Awaited<ReturnType<ContentClient['contentPage']>>) => void = () => {
        throw new Error('Missing table read');
    };
    p.read.mockImplementationOnce(
        () =>
            new Promise((resolve) => {
                done = resolve;
            }),
    );
    const view = mount('/courses', 'course', p.api);
    await waitFor(() => expect(p.read).toHaveBeenCalledOnce());
    const signal = p.read.mock.calls[0]?.[2];
    view.unmount();
    expect(signal?.aborted).toBe(true);
    await act(async () => done({ items: [row('course')], total: 1, page: 0, pageSize: 20 }));
    expect(view.failed).not.toHaveBeenCalled();
});
it.each(['Draft', 'Publication pending', 'Publication recorded'] as const)(
    'keeps untitled %s recovery rows addressable',
    async (status) => {
        const p = ports([
            row('lesson', {
                record_type: 'draft',
                record_id: DRAFT,
                status,
                title: '',
                version: null,
            }),
        ]);
        mount('/lessons', 'lesson', p.api);
        const name =
            status === 'Publication recorded'
                ? 'View receipt for untitled draft'
                : `${status === 'Draft' ? 'Edit' : 'Recover'} draft untitled draft`;
        fireEvent.click(await screen.findByRole('link', { name }));
        expect(screen.getByRole('heading', { name: 'Retained draft' })).toBeVisible();
        fireEvent.click(screen.getByRole('button', { name: 'Return to collection' }));
        await waitFor(() => expect(screen.getByRole('link', { name })).toHaveFocus());
    },
);

it.each(['success', 'failure'] as const)(
    'does not leak a course preview %s into an unmounted session',
    async (outcome) => {
        const p = ports();
        let finish: () => void = () => {
            throw new Error('Missing preview request');
        };
        p.course.mockImplementationOnce(
            () =>
                new Promise((resolve, reject) => {
                    finish = () =>
                        outcome === 'success'
                            ? resolve(preview)
                            : reject(new Error('late preview'));
                }),
        );
        const view = mount(`/courses/releases/${RELEASE}/preview`, 'course', p.api);
        expect(screen.getByRole('status')).toHaveTextContent('Loading course release');
        const signal = p.course.mock.calls[0]?.[1];
        view.unmount();
        expect(signal?.aborted).toBe(true);
        await act(async () => finish());
        expect(view.failed).not.toHaveBeenCalled();
    },
);
it('treats an active preview transport cancellation as a cancellation rather than a load failure', async () => {
    const p = ports();
    p.course.mockRejectedValueOnce(new DOMException('Canceled', 'AbortError'));
    const view = mount(`/courses/releases/${RELEASE}/preview`, 'course', p.api);
    await act(async () => {
        const result = p.course.mock.results[0];
        if (result?.type === 'return') await result.value.catch(() => {});
    });
    expect(view.failed).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveTextContent('Loading course release');
});

it('opens a published preview from its real table action and restores that action on return', async () => {
    const p = ports([row('lesson')]);
    mount('/lessons', 'lesson', p.api);
    fireEvent.click(await screen.findByRole('link', { name: 'View Available record, version 1' }));
    expect(screen.getByRole('heading', { name: 'Released lesson' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Return to collection' }));
    await waitFor(() =>
        expect(
            screen.getByRole('link', { name: 'View Available record, version 1' }),
        ).toHaveFocus(),
    );
});
it.each([
    `/courses/new/edit/properties`,
    `/courses/drafts/${DRAFT}/edit/properties`,
    `/courses/releases/${RELEASE}/edit/properties`,
])('blocks the read-only authoring route %s before mounting an editor', (path) => {
    const p = ports();
    mount(path, 'course', p.api, { canAuthor: false });
    expect(screen.getByRole('alert')).toHaveTextContent(
        'You do not have permission to author this content.',
    );
    expect(p.course).not.toHaveBeenCalled();
});
