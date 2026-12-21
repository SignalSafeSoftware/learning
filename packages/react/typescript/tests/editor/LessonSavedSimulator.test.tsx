import { slideButton, slideInspector, slideTool } from '../shared/slideControls.js';
import { requiredFixture } from './requiredFixture.js';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SimulatorApp } from '@signalsafe/simulator-core/simulatorApp';
import { LessonDocumentEditor } from '../../src/lessons/editor/LessonDocumentEditor.js';
import { LessonSlides } from '../../src/lessons/editor/LessonSlides.js';
import {
    createLessonSimulatorSnapshot,
    resolveSlideSimulator,
    type LessonSimulatorLibrary,
} from '../../src/lessons/editor/LessonSimulatorLibrary.js';
import {
    createSlideDocument,
    slideDocumentStructureSchema,
} from '../../src/lessons/editor/slideDocument.js';
import { useContentHistory } from '@signalsafe/content-editor-react/useContentHistory';
import type { LessonSlideDocumentInput } from '@signalsafe/learning-core/content/lessonContracts/types';
import { zLessonSimulatorSource } from '@signalsafe/learning-core/content/lessonContracts/zod';

vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({
    MarkdownEditor: ({
        label,
        markdown,
        onChange,
    }: {
        label: string;
        markdown: string;
        onChange: (value: string) => void;
    }) => (
        <textarea
            aria-label={label}
            value={markdown}
            onChange={(event) => onChange(event.target.value)}
        />
    ),
}));

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

const firstOption = {
    id: 'staff-draft:48d1d49b-284c-4b81-bce4-8129e146c331',
    label: 'Saved first simulator — Draft',
};
const secondOption = {
    id: 'staff-release:48d1d49b-284c-4b81-bce4-8129e146c333',
    label: 'Saved second simulator — Published v2',
};
const options = [firstOption, secondOption];
const timestamp = '2026-11-15T12:00:00Z';

type Snapshot = Awaited<ReturnType<LessonSimulatorLibrary['load']>>;

function snapshot(name: string, home = false, published = false): Snapshot {
    return createLessonSimulatorSnapshot(
        {
            entry_point: home
                ? { app: 'home', screen: 'home' }
                : {
                      app: 'messages',
                      screen: 'thread_detail',
                      target: { kind: 'conversation', id: 'saved-thread' },
                  },
        },
        {
            simulator_conversations: [
                {
                    id: 'saved-thread',
                    contact_name: `${name} contact`,
                    contact_number: '+12025550198',
                    last_at: timestamp,
                    messages: [{ from: 'them', text: `${name} message`, timestamp }],
                },
            ],
            simulator_home: {
                vault: {
                    folders: [`${name} folder`],
                    items: [],
                },
            },
        },
        published
            ? {
                  kind: 'staff-release',
                  release_id: '48d1d49b-284c-4b81-bce4-8129e146c333',
                  template_id: '48d1d49b-284c-4b81-bce4-8129e146c332',
                  version: 2,
                  digest: 'a'.repeat(64),
                  name,
              }
            : {
                  kind: 'staff-draft',
                  draft_id: '48d1d49b-284c-4b81-bce4-8129e146c331',
                  template_id: '48d1d49b-284c-4b81-bce4-8129e146c332',
                  updated_at: timestamp,
                  name,
              },
    );
}

function deferred<Value>() {
    let complete: (value: Value) => void = () => {
        throw new Error('Deferred promise has not initialized');
    };
    const promise = new Promise<Value>((resolve) => {
        complete = resolve;
    });
    return { promise, resolve: (value: Value) => complete(value) };
}

function initialDocument() {
    const document = createSlideDocument('Keep this callout', 'First slide', [
        { name: 'First slide', description: 'Keep first paragraph' },
        { name: 'Second slide', description: 'Keep second paragraph' },
    ]);
    document.narration.enabled = false;
    for (const slide of document.lesson.slides) {
        requiredFixture(document.content[slide.id], 'document.content[slide.id]').root = {
            props: {
                title: slide.title,
                simulator: { visible: true, size: 'medium', position: 'right' },
            },
        };
        slide.events = [
            {
                id: `conversation-${slide.id}`,
                atMs: 2000,
                command: 'navigate',
                destination: {
                    app: 'messages',
                    screen: 'thread_detail',
                    target: { kind: 'conversation', id: 'saved-thread' },
                },
            },
        ];
    }
    return document;
}

function componentSnapshot(
    document: LessonSlideDocumentInput,
    slideId = document.lesson.slides[0]?.id,
) {
    if (!slideId) throw new Error('Missing snapshot slide');
    return document.content[slideId]?.root.props.simulator?.snapshot;
}

function withComponentSnapshot(
    document: LessonSlideDocumentInput,
    slideId: string,
    value: unknown,
) {
    const content = document.content[slideId];
    if (!content) throw new Error('Missing snapshot slide content');
    return {
        ...document,
        content: {
            ...document.content,
            [slideId]: {
                ...content,
                root: {
                    props: {
                        ...content.root.props,
                        simulator: { ...content.root.props.simulator, snapshot: value },
                    },
                },
            },
        },
    };
}

function library() {
    return {
        list: vi.fn<LessonSimulatorLibrary['list']>().mockResolvedValue({ options }),
        load: vi.fn<LessonSimulatorLibrary['load']>().mockResolvedValue(snapshot('First saved')),
    };
}

function editor(simulatorLibrary?: LessonSimulatorLibrary, initial = initialDocument()) {
    const initialText = JSON.stringify(initial);
    let raw = initialText;
    function Editor() {
        const history = useContentHistory(initialText);
        raw = history.value;
        return (
            <>
                <button onClick={history.undo}>Undo selection</button>
                <button onClick={history.redo}>Redo selection</button>
                <button
                    onClick={() => {
                        const next = slideDocumentStructureSchema.parse(JSON.parse(history.value));
                        const first = next.lesson.slides[0];
                        if (!first) throw new Error('Missing first slide');
                        first.note = 'Edited while loading';
                        history.change(JSON.stringify(next), 'Lesson note changed');
                    }}
                >
                    Edit unrelated note
                </button>
                <LessonDocumentEditor
                    text={history.value}
                    onChange={history.change}
                    properties={<p>Lesson properties</p>}
                    {...(simulatorLibrary === undefined ? {} : { simulatorLibrary })}
                />
            </>
        );
    }
    const view = render(<Editor />);
    return {
        ...view,
        raw: () => raw,
        document: (): LessonSlideDocumentInput =>
            slideDocumentStructureSchema.parse(JSON.parse(raw)),
        snapshot: (slideId?: string) =>
            componentSnapshot(slideDocumentStructureSchema.parse(JSON.parse(raw)), slideId),
        device: () => {
            const device = view.container.querySelector('.lesson-slide-device');
            if (!(device instanceof HTMLElement)) throw new Error('Missing lesson device shell');
            return device;
        },
        phone: () => {
            const phone = view.container.querySelector('.simulator-runtime');
            if (!(phone instanceof HTMLElement)) throw new Error('Missing package phone');
            return phone;
        },
    };
}

async function choose(id: string) {
    fireEvent.click(slideButton(/^\d+\. Simulator$/));
    const selector = await slideInspector().findByRole('combobox', { name: 'Saved simulator' });
    await within(selector).findByRole('option', { name: firstOption.label });
    await act(async () => {
        fireEvent.change(selector, { target: { value: id } });
    });
    return selector;
}

it('copies a saved simulator into the actual phone with atomic undo, redo and JSON reopen', async () => {
    const errors = vi.spyOn(console, 'error');
    const sources = library();
    const initial = initialDocument();
    const state = editor(sources, initial);
    expect(within(state.device()).getByText('Home', { selector: 'h2' })).toBeInTheDocument();
    const selector = await choose(firstOption.id);
    const panel = selector.closest('details');
    const size = slideInspector().getByRole('combobox', { name: 'Simulator size' });
    const position = slideInspector().getByRole('combobox', { name: 'Simulator position' });
    expect(panel?.querySelector('summary')).toHaveTextContent('Simulator');
    expect(panel).toContainElement(size);
    expect(panel).toContainElement(position);
    expect(selector.compareDocumentPosition(size) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(selector.compareDocumentPosition(position) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(
        0,
    );
    await waitFor(() =>
        expect(within(state.phone()).getByText('First saved message')).toBeInTheDocument(),
    );
    expect(state.phone()).toHaveAttribute('data-simulator-app', SimulatorApp.Messages);
    expect(screen.getByText(/Applies only to this simulator/)).toBeInTheDocument();
    const selected = state.document();
    expect(componentSnapshot(selected)?.simulator_source).toMatchObject({
        kind: 'staff-draft',
        name: 'First saved',
    });
    expect(componentSnapshot(selected)?.simulator_content).toEqual(
        snapshot('First saved').simulator_content,
    );
    expect(selected.lesson).toEqual(initial.lesson);
    const firstId = initial.lesson.slides[0]?.id;
    const secondId = initial.lesson.slides[1]?.id;
    if (!firstId || !secondId) throw new Error('Missing fixture slides');
    expect(requiredFixture(selected.content[firstId], 'selected.content[firstId]').content).toEqual(
        requiredFixture(initial.content[firstId], 'initial.content[firstId]').content,
    );
    expect(
        requiredFixture(selected.content[firstId], 'selected.content[firstId]').root.props
            .simulator,
    ).toMatchObject(
        requiredFixture(initial.content[firstId], 'initial.content[firstId]').root.props
            .simulator ?? {},
    );
    expect(selected.content[secondId]).toEqual(initial.content[secondId]);
    expect(selected.simulator).toEqual(initial.simulator);
    expect(selected.simulator_content).toEqual(initial.simulator_content);
    expect(selected.simulator_source).toEqual(initial.simulator_source);
    expect(selected.narration).toEqual(initial.narration);
    fireEvent.click(screen.getByRole('button', { name: 'Undo selection' }));
    await waitFor(() =>
        expect(within(state.device()).getByText('Home', { selector: 'h2' })).toBeInTheDocument(),
    );
    expect(state.document()).toEqual(initial);
    fireEvent.click(screen.getByRole('button', { name: 'Redo selection' }));
    await waitFor(() =>
        expect(within(state.phone()).getByText('First saved message')).toBeInTheDocument(),
    );
    expect(state.document()).toEqual(selected);
    const serialized = state.raw();
    state.unmount();
    const reopened = editor(undefined, slideDocumentStructureSchema.parse(JSON.parse(serialized)));
    await waitFor(() =>
        expect(within(reopened.phone()).getByText('First saved message')).toBeInTheDocument(),
    );
    expect(reopened.document()).toEqual(selected);
    expect(sources.load).toHaveBeenCalledTimes(1);
    expect(errors).not.toHaveBeenCalled();
});

it('retains authored Home app content and existing timeline commands after selection', async () => {
    const sources = library();
    const saved = snapshot('Home saved', true);
    sources.load.mockResolvedValue(saved);
    const state = editor(sources);
    await choose(firstOption.id);
    await waitFor(() => expect(state.snapshot()?.simulator_source?.name).toBe('Home saved'));
    const authored = state.raw();
    fireEvent.click(slideTool('Preview'));
    fireEvent.click(within(state.device()).getByRole('button', { name: 'Vault' }));
    expect(await within(state.device()).findByText('Home saved folder')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
        target: { value: '2000' },
    });
    await waitFor(() =>
        expect(within(state.phone()).getByText('Home saved message')).toBeInTheDocument(),
    );
    expect(state.phone()).toHaveAttribute('data-simulator-app', SimulatorApp.Messages);
    expect(state.raw()).toBe(authored);
    const currentSnapshot = state.snapshot();
    expect(currentSnapshot?.simulator_source).toEqual(saved.simulator_source);
    expect(currentSnapshot?.simulator_content).toEqual(saved.simulator_content);
    expect(currentSnapshot?.simulator.entry_point).toEqual(saved.simulator.entry_point);
});

it('preserves the current phone and snapshot when a source is deleted or incompatible', async () => {
    const sources = library();
    const state = editor(sources);
    await choose(firstOption.id);
    await waitFor(() =>
        expect(within(state.phone()).getByText('First saved message')).toBeInTheDocument(),
    );
    const before = state.raw();
    sources.load.mockRejectedValue(new Error('The selected simulator is no longer available.'));
    await choose(secondOption.id);
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not/i);
    expect(state.raw()).toBe(before);
    expect(within(state.phone()).getByText('First saved message')).toBeInTheDocument();
});

it('keeps newer source selection when an older asynchronous request finishes last', async () => {
    const sources = library();
    const first = deferred<Snapshot>();
    const second = deferred<Snapshot>();
    const signals: AbortSignal[] = [];
    sources.load.mockImplementation((option, signal) => {
        signals.push(signal);
        return option.id === firstOption.id ? first.promise : second.promise;
    });
    const state = editor(sources);
    const selector = await choose(firstOption.id);
    fireEvent.change(selector, { target: { value: secondOption.id } });
    await waitFor(() => expect(sources.load).toHaveBeenCalledTimes(2));
    expect(signals[0]?.aborted).toBe(true);
    await act(async () => second.resolve(snapshot('Second saved', false, true)));
    await waitFor(() =>
        expect(within(state.phone()).getByText('Second saved message')).toBeInTheDocument(),
    );
    await act(async () => first.resolve(snapshot('First stale')));
    expect(state.snapshot()?.simulator_source?.name).toBe('Second saved');
    expect(within(state.phone()).queryByText('First stale message')).not.toBeInTheDocument();
});

it('cancels pending selection without changing embedded data even when the request resolves', async () => {
    const sources = library();
    const pending = deferred<Snapshot>();
    let signal: AbortSignal | undefined;
    sources.load.mockImplementation((_option, requestSignal) => {
        signal = requestSignal;
        return pending.promise;
    });
    const state = editor(sources);
    const before = state.raw();
    await choose(firstOption.id);
    expect(
        await within(screen.getByRole('region', { name: 'Simulator source' })).findByRole('status'),
    ).toHaveTextContent('Loading simulator');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel simulator selection' }));
    expect(signal?.aborted).toBe(true);
    await act(async () => pending.resolve(snapshot('Cancelled saved')));
    expect(state.raw()).toBe(before);
    expect(within(state.device()).getByText('Home', { selector: 'h2' })).toBeInTheDocument();
});

it('preserves unrelated edits made while a saved simulator is loading', async () => {
    const sources = library();
    const pending = deferred<Snapshot>();
    sources.load.mockReturnValue(pending.promise);
    const state = editor(sources);
    await choose(firstOption.id);
    fireEvent.click(screen.getByRole('button', { name: 'Edit unrelated note' }));
    await act(async () => pending.resolve(snapshot('Saved after edit')));
    await waitFor(() =>
        expect(within(state.phone()).getByText('Saved after edit message')).toBeInTheDocument(),
    );
    expect(state.document().lesson.slides[0]?.note).toBe('Edited while loading');
});

it('invalidates a pending source change when undo restores the previous embedded simulator', async () => {
    const sources = library();
    const initial = initialDocument();
    const state = editor(sources, initial);
    await choose(firstOption.id);
    await waitFor(() =>
        expect(within(state.phone()).getByText('First saved message')).toBeInTheDocument(),
    );
    const pending = deferred<Snapshot>();
    let signal: AbortSignal | undefined;
    sources.load.mockImplementation((_option, requestSignal) => {
        signal = requestSignal;
        return pending.promise;
    });
    await choose(secondOption.id);
    fireEvent.click(screen.getByRole('button', { name: 'Undo selection' }));
    await waitFor(() => expect(signal?.aborted).toBe(true));
    await act(async () => pending.resolve(snapshot('Late saved', false, true)));
    expect(state.document()).toEqual(initial);
    expect(within(state.device()).getByText('Home', { selector: 'h2' })).toBeInTheDocument();
});

it('aborts source loading when the lesson editor unmounts', async () => {
    const sources = library();
    const pending = deferred<Snapshot>();
    let signal: AbortSignal | undefined;
    sources.load.mockImplementation((_option, requestSignal) => {
        signal = requestSignal;
        return pending.promise;
    });
    const state = editor(sources);
    const before = state.raw();
    await choose(firstOption.id);
    state.unmount();
    expect(signal?.aborted).toBe(true);
    await act(async () => pending.resolve(snapshot('Unmounted saved')));
    expect(state.raw()).toBe(before);
});

it('keeps a legacy embedded lesson usable when the saved simulator library is empty', async () => {
    const sources = library();
    sources.list.mockResolvedValue({ options: [] });
    const state = editor(sources);
    const before = state.raw();
    fireEvent.click(slideButton(/^\d+\. Simulator$/));
    expect(
        await slideInspector().findByRole('option', { name: 'Embedded simulator' }),
    ).toBeInTheDocument();
    await waitFor(() => expect(sources.list).toHaveBeenCalledTimes(1));
    expect(
        slideInspector().queryByRole('option', { name: firstOption.label }),
    ).not.toBeInTheDocument();
    expect(state.raw()).toBe(before);
    expect(within(state.device()).getByText('Home', { selector: 'h2' })).toBeInTheDocument();
    expect(sources.load).not.toHaveBeenCalled();
});

it('retries a failed library list without changing the embedded simulator', async () => {
    const sources = library();
    sources.list.mockRejectedValueOnce(new Error('Temporarily unavailable'));
    const state = editor(sources);
    const before = state.raw();
    fireEvent.click(slideButton(/^\d+\. Simulator$/));
    expect(await screen.findByText('Saved simulators could not be loaded.')).toHaveAttribute(
        'role',
        'alert',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry saved simulators' }));
    expect(
        await slideInspector().findByRole('option', { name: firstOption.label }),
    ).toBeInTheDocument();
    expect(sources.list).toHaveBeenCalledTimes(2);
    expect(state.raw()).toBe(before);
    expect(sources.load).not.toHaveBeenCalled();
});

it('loads additional saved sources without duplicating options or changing the phone', async () => {
    const sources = library();
    sources.list
        .mockResolvedValueOnce({ options: [firstOption], nextPage: 1 })
        .mockResolvedValueOnce({ options });
    const state = editor(sources);
    const before = state.raw();
    fireEvent.click(slideButton(/^\d+\. Simulator$/));
    fireEvent.click(await screen.findByRole('button', { name: 'Load more simulators' }));
    await slideInspector().findByRole('option', { name: secondOption.label });
    expect(slideInspector().getAllByRole('option', { name: firstOption.label })).toHaveLength(1);
    expect(sources.list.mock.calls.map(([page]) => page)).toEqual([0, 1]);
    expect(state.raw()).toBe(before);
});

it('retains a saved snapshot even when its original library record is no longer listed', async () => {
    const sources = library();
    sources.list.mockResolvedValue({ options: [] });
    const initial = { ...initialDocument(), ...snapshot('Removed source') };
    const state = editor(sources, initial);
    fireEvent.click(slideButton(/^\d+\. Simulator$/));
    await slideInspector().findByRole('option', { name: /Removed source.*saved snapshot/ });
    await waitFor(() =>
        expect(within(state.phone()).getByText('Removed source message')).toBeInTheDocument(),
    );
    expect(state.document()).toEqual(initial);
    expect(sources.load).not.toHaveBeenCalled();
});

it('keeps the phone content when detaching source provenance and restores the link with undo', async () => {
    const sources = library();
    const state = editor(sources);
    const selector = await choose(firstOption.id);
    await waitFor(() =>
        expect(within(state.phone()).getByText('First saved message')).toBeInTheDocument(),
    );
    const saved = state.document();
    fireEvent.change(selector, { target: { value: '' } });
    const detached = state.document();
    expect(componentSnapshot(detached)?.simulator_source).toBeUndefined();
    expect(componentSnapshot(detached)?.simulator).toEqual(componentSnapshot(saved)?.simulator);
    expect(componentSnapshot(detached)?.simulator_content).toEqual(
        componentSnapshot(saved)?.simulator_content,
    );
    expect(within(state.phone()).getByText('First saved message')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Undo selection' }));
    expect(state.document()).toEqual(saved);
});

const releaseSource = {
    kind: 'staff-release',
    release_id: '48d1d49b-284c-4b81-bce4-8129e146c333',
    template_id: '48d1d49b-284c-4b81-bce4-8129e146c332',
    version: 2,
    digest: 'a'.repeat(64),
    name: 'Published saved simulator',
};
const draftSource = {
    kind: 'staff-draft',
    draft_id: '48d1d49b-284c-4b81-bce4-8129e146c331',
    template_id: '48d1d49b-284c-4b81-bce4-8129e146c332',
    updated_at: timestamp,
    name: 'Private saved simulator',
};
const workspaceSource = {
    kind: 'workspace-template',
    tenant_id: '48d1d49b-284c-4b81-bce4-8129e146c334',
    template_id: '9223372036854775807',
    key: 'saved-simulator',
    updated_on: '2026-11-15T05:00:00.123456-07:00',
    name: 'Workspace saved simulator',
};

it.each([
    ['published release', releaseSource],
    ['private draft', draftSource],
    ['workspace template', workspaceSource],
])('round-trips exact %s provenance through the generated lesson contract', (_label, source) => {
    const saved = createLessonSimulatorSnapshot(
        { entry_point: { app: 'home', screen: 'home' } },
        { custom_authoring_extension: { retained: true } },
        source,
    );
    const document = { ...initialDocument(), ...saved };
    const reopened = slideDocumentStructureSchema.parse(JSON.parse(JSON.stringify(document)));
    expect(reopened.simulator_source).toEqual(source);
    expect(reopened.simulator_content).toEqual(saved.simulator_content);
    expect(reopened.simulator).toEqual(saved.simulator);
    const initial = initialDocument();
    const firstId = initial.lesson.slides[0]?.id;
    if (!firstId) throw new Error('Missing first slide');
    const local = slideDocumentStructureSchema.parse(
        withComponentSnapshot(initial, firstId, saved),
    );
    const localReopened = slideDocumentStructureSchema.parse(JSON.parse(JSON.stringify(local)));
    expect(componentSnapshot(localReopened, firstId)).toEqual(saved);
    expect(resolveSlideSimulator(localReopened, firstId)).toEqual(saved);
    expect(localReopened.simulator).toEqual(initial.simulator);
    expect(localReopened.simulator_source).toBeUndefined();
    expect(localReopened.simulator_content).toBeUndefined();
});

it.each([
    ['unknown discriminant', { ...releaseSource, kind: 'template' }],
    ['non-string identity', { ...releaseSource, release_id: 42 }],
    ['invalid UUID', { ...releaseSource, template_id: 'not-a-uuid' }],
    ['coerced revision', { ...releaseSource, version: '2' }],
    ['zero revision', { ...releaseSource, version: 0 }],
    ['fractional revision', { ...releaseSource, version: 1.5 }],
    ['revision beyond int32', { ...releaseSource, version: 2147483648 }],
    ['short digest', { ...releaseSource, digest: 'a'.repeat(63) }],
    ['uppercase digest', { ...releaseSource, digest: 'A'.repeat(64) }],
    ['oversized name', { ...releaseSource, name: 'x'.repeat(201) }],
    ['unknown source field', { ...releaseSource, live_link: true }],
    ['non-string draft revision', { ...draftSource, updated_at: 42 }],
    ['non-UTC staff revision', { ...draftSource, updated_at: '2026-11-15T05:00:00-07:00' }],
    ['numeric workspace identity', { ...workspaceSource, template_id: 42 }],
    ['zero workspace identity', { ...workspaceSource, template_id: '0' }],
    ['workspace identity overflow', { ...workspaceSource, template_id: '9223372036854775808' }],
    ['invalid workspace tenant', { ...workspaceSource, tenant_id: 'not-a-uuid' }],
    ['oversized workspace key', { ...workspaceSource, key: 'x'.repeat(65) }],
    [
        'workspace revision without timezone',
        { ...workspaceSource, updated_on: '2026-11-15T12:00:00' },
    ],
])('rejects %s before applying a saved simulator', (_label, source) => {
    const payload = { entry_point: { app: 'home', screen: 'home' } };
    expect(zLessonSimulatorSource.safeParse(source).success).toBe(false);
    expect(() => createLessonSimulatorSnapshot(payload, {}, source)).toThrow();
    const initial = initialDocument();
    const firstId = initial.lesson.slides[0]?.id;
    if (!firstId) throw new Error('Missing first slide');
    expect(
        slideDocumentStructureSchema.safeParse({
            ...initial,
            simulator_source: source,
        }).success,
    ).toBe(false);
    expect(
        slideDocumentStructureSchema.safeParse(
            withComponentSnapshot(initial, firstId, {
                simulator: payload,
                simulator_content: {},
                simulator_source: source,
            }),
        ).success,
    ).toBe(false);
});

it.each([
    ['Home collection', { simulator_home: { vault: 'invalid' } }],
    ['conversation collection', { simulator_conversations: 'invalid' }],
    [
        'conversation message list',
        { simulator_conversations: [{ id: 'thread', messages: 'invalid' }] },
    ],
    ['contact detail map', { simulator_contact_details: [] }],
    ['contact detail entry', { simulator_contact_details: { contact: 'invalid' } }],
])('rejects malformed saved %s metadata before mounting the canvas', (_label, metadata) => {
    const initial = initialDocument();
    expect(() => createLessonSimulatorSnapshot(initial.simulator, metadata, draftSource)).toThrow();
    expect(
        slideDocumentStructureSchema.safeParse({
            ...initial,
            simulator_content: metadata,
        }).success,
    ).toBe(false);
    const firstId = initial.lesson.slides[0]?.id;
    if (!firstId) throw new Error('Missing first slide');
    expect(
        slideDocumentStructureSchema.safeParse(
            withComponentSnapshot(initial, firstId, {
                simulator: initial.simulator,
                simulator_content: metadata,
            }),
        ).success,
    ).toBe(false);
});

it('does not add snapshot fields to legacy embedded lesson JSON', () => {
    const initial = initialDocument();
    const reopened = slideDocumentStructureSchema.parse(JSON.parse(JSON.stringify(initial)));
    expect(reopened).toEqual(initial);
    expect(reopened).not.toHaveProperty('simulator_source');
    expect(reopened).not.toHaveProperty('simulator_content');
    for (const slide of reopened.lesson.slides) {
        expect(
            requiredFixture(reopened.content[slide.id], 'reopened.content[slide.id]').root.props
                .simulator,
        ).not.toHaveProperty('snapshot');
        expect(resolveSlideSimulator(reopened, slide.id).simulator).toEqual(initial.simulator);
    }
});

it('replays the selected saved email body after reopening JSON and seeking backwards', async () => {
    const initial = initialDocument();
    const slide = initial.lesson.slides[0];
    if (!slide) throw new Error('Missing first slide');
    slide.events = [
        {
            id: 'open-saved-email',
            atMs: 3000,
            command: 'navigate',
            destination: {
                app: 'email',
                screen: 'detail',
                target: { kind: 'email', id: 'selected-email' },
            },
        },
    ];
    const body = 'Exact selected saved email body. Keep the complete message after reopening.';
    const firstMessage = {
        id: 'selected-email',
        folder_id: 'inbox',
        subject: 'Selected saved email',
        from: 'selected@example.test',
        body,
        snippet: 'Only a short preview',
    };
    const saved = createLessonSimulatorSnapshot(
        {
            entry_point: { app: 'home', screen: 'home' },
            email: {
                messages: [
                    firstMessage,
                    {
                        id: 'other-email',
                        folder_id: 'inbox',
                        subject: 'Another saved email',
                        from: 'other@example.test',
                        body: 'Other email body must not be selected by this event.',
                    },
                ],
                detail: firstMessage,
            },
        },
        {},
        draftSource,
    );
    const sources = library();
    sources.load.mockResolvedValue(saved);
    const state = editor(sources, initial);
    await choose(firstOption.id);
    await waitFor(() => expect(state.snapshot()?.simulator_source).toEqual(draftSource));
    const serialized = state.raw();
    state.unmount();
    const reopened = editor(undefined, slideDocumentStructureSchema.parse(JSON.parse(serialized)));
    const reopenedAuthored = reopened.raw();
    fireEvent.click(slideTool('Preview'));
    for (const time of ['3000', '0', '3000']) {
        fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
            target: { value: time },
        });
        if (time === '0') {
            expect(reopened.device().querySelector('.prototype-message-body')).toBeNull();
            expect(within(reopened.device()).queryByText(body)).not.toBeInTheDocument();
        } else {
            await waitFor(() =>
                expect(
                    reopened.device().querySelector('.prototype-message-body'),
                ).toHaveTextContent(body),
            );
            expect(
                within(reopened.device()).queryByText(
                    'Other email body must not be selected by this event.',
                ),
            ).not.toBeInTheDocument();
        }
    }
    expect(sources.load).toHaveBeenCalledTimes(1);
    expect(reopened.raw()).toBe(reopenedAuthored);
    const currentSnapshot = reopened.snapshot();
    expect(currentSnapshot?.simulator_source).toEqual(saved.simulator_source);
    expect(currentSnapshot?.simulator_content).toEqual(saved.simulator_content);
    expect(currentSnapshot?.simulator.entry_point).toEqual(saved.simulator.entry_point);
});

it.each([
    ['Vault folder', { kind: 'vault-folder', folder: 'Training folder' }],
    ['Photo', { kind: 'photo', id: 'saved-photo' }],
])('lets a Home timeline event supersede the saved %s starting target', async (page, target) => {
    const initial = initialDocument();
    const slide = initial.lesson.slides[0];
    if (!slide) throw new Error('Missing first slide');
    slide.events = [
        {
            id: 'return-to-home',
            atMs: 3000,
            command: 'navigate',
            destination: { app: 'home', screen: 'home' },
        },
    ];
    const photoMetadata = {
        capturedAt: '2026-11-15T12:00:00',
        timeZone: 'UTC',
        latitude: null,
        longitude: null,
    };
    const saved = createLessonSimulatorSnapshot(
        { entry_point: { app: 'home', screen: 'home', target } },
        {
            simulator_home: {
                vault: { folders: ['Training folder'], items: [] },
                photos: {
                    items: [
                        {
                            id: 'saved-photo',
                            title: 'Saved timeline photo',
                            caption: 'Saved timeline photo',
                            asset: {
                                name: 'saved-photo.png',
                                mime: 'image/png',
                                data: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2ioAAAAASUVORK5CYII=',
                            },
                            original: photoMetadata,
                            metadata: photoMetadata,
                            createdAt: timestamp,
                            updatedAt: timestamp,
                        },
                    ],
                },
            },
        },
        draftSource,
    );
    const sources = library();
    sources.load.mockResolvedValue(saved);
    const state = editor(sources, initial);
    await choose(firstOption.id);
    await waitFor(() => expect(state.snapshot()?.simulator_source).toEqual(draftSource));
    const authored = state.raw();
    fireEvent.click(slideTool('Preview'));
    const expectStartingPage = async () => {
        await waitFor(() => {
            const device = within(state.device());
            if (page === 'Vault folder') {
                expect(device.getByDisplayValue('Training folder')).toBeInTheDocument();
            } else {
                expect(device.getByRole('heading', { name: 'Photos' })).toBeInTheDocument();
                expect(device.getByAltText('Saved timeline photo')).toBeInTheDocument();
            }
            expect(device.queryByRole('heading', { name: 'Home' })).not.toBeInTheDocument();
        });
    };
    await expectStartingPage();
    for (const time of ['3000', '0', '3000']) {
        fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
            target: { value: time },
        });
        if (time === '0') {
            await expectStartingPage();
        } else {
            expect(
                await within(state.device()).findByRole('heading', { name: 'Home' }),
            ).toBeInTheDocument();
            for (const name of ['Settings', 'Vault', 'Photos']) {
                expect(within(state.device()).getByRole('button', { name })).toBeEnabled();
            }
            expect(
                within(state.device()).queryByDisplayValue('Training folder'),
            ).not.toBeInTheDocument();
            expect(
                within(state.device()).queryByAltText('Saved timeline photo'),
            ).not.toBeInTheDocument();
        }
    }
    expect(state.raw()).toBe(authored);
    const currentSnapshot = state.snapshot();
    expect(currentSnapshot?.simulator_source).toEqual(saved.simulator_source);
    expect(currentSnapshot?.simulator_content).toEqual(saved.simulator_content);
    expect(currentSnapshot?.simulator.entry_point).toEqual(saved.simulator.entry_point);
});

it('keeps two full saved simulators independent through undo, JSON reopen and learner playback', async () => {
    const initial = initialDocument();
    const [first, second] = initial.lesson.slides;
    if (!first || !second) throw new Error('Missing isolation slides');
    const firstSaved = snapshot('First isolated');
    const secondSaved = snapshot('Second isolated', true, true);
    const sources = library();
    sources.load.mockImplementation(async (option) =>
        option.id === firstOption.id ? firstSaved : secondSaved,
    );
    const state = editor(sources, initial);
    await choose(firstOption.id);
    await waitFor(() => expect(state.snapshot(first.id)).toEqual(firstSaved));
    const firstContent = state.document().content[first.id];
    fireEvent.click(slideButton('02 Second slide'));
    await choose(secondOption.id);
    await waitFor(() => expect(state.snapshot(second.id)).toEqual(secondSaved));
    const both = state.document();
    const firstSnapshot = componentSnapshot(both, first.id);
    const secondSnapshot = componentSnapshot(both, second.id);
    expect(firstSnapshot).toEqual(firstSaved);
    expect(both.content[first.id]).toEqual(firstContent);
    expect(firstSnapshot?.simulator.entry_point).toMatchObject({
        app: 'messages',
        target: { kind: 'conversation', id: 'saved-thread' },
    });
    expect(secondSnapshot?.simulator.entry_point).toEqual({
        app: 'home',
        screen: 'home',
    });
    expect(firstSnapshot?.simulator_source?.name).toBe('First isolated');
    expect(secondSnapshot?.simulator_source?.name).toBe('Second isolated');
    expect(both.simulator).toEqual(initial.simulator);
    expect(both.simulator_source).toEqual(initial.simulator_source);
    expect(both.simulator_content).toEqual(initial.simulator_content);
    fireEvent.click(screen.getByRole('button', { name: 'Undo selection' }));
    expect(state.snapshot(first.id)).toEqual(firstSaved);
    expect(state.snapshot(second.id)).toBeUndefined();
    fireEvent.click(screen.getByRole('button', { name: 'Redo selection' }));
    expect(state.snapshot(second.id)).toEqual(secondSaved);
    const serialized = state.raw();
    state.unmount();
    const reopened = slideDocumentStructureSchema.parse(JSON.parse(serialized));
    const beforeRuntime = JSON.stringify(reopened);
    const view = render(<LessonSlides document={reopened} readOnly />);
    const device = () => {
        const element = view.container.querySelector('.lesson-slide-device');
        if (!(element instanceof HTMLElement)) throw new Error('Missing learner device');
        return element;
    };
    expect(await within(device()).findByText('First isolated message')).toBeInTheDocument();
    fireEvent.click(slideButton('02 Second slide'));
    expect(await within(device()).findByRole('heading', { name: 'Home' })).toBeInTheDocument();
    fireEvent.click(within(device()).getByRole('button', { name: 'Vault' }));
    expect(await within(device()).findByText('Second isolated folder')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
        target: { value: '2000' },
    });
    expect(await within(device()).findByText('Second isolated message')).toBeInTheDocument();
    expect(within(device()).queryByText('First isolated message')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Saved simulator' })).not.toBeInTheDocument();
    expect(JSON.stringify(reopened)).toBe(beforeRuntime);
    expect(componentSnapshot(reopened, first.id)).toEqual(firstSaved);
    expect(componentSnapshot(reopened, second.id)).toEqual(secondSaved);
});

it('overrides a legacy lesson-level saved simulator only for the selected phone', async () => {
    const legacy = snapshot('Legacy shared');
    const initial = { ...initialDocument(), ...legacy };
    const [first, second] = initial.lesson.slides;
    if (!first || !second) throw new Error('Missing legacy isolation slides');
    const override = snapshot('Selected override', true, true);
    const sources = library();
    sources.load.mockResolvedValue(override);
    const state = editor(sources, initial);
    await choose(secondOption.id);
    await waitFor(() => expect(state.snapshot(first.id)).toEqual(override));
    const current = state.document();
    expect(componentSnapshot(current, second.id)).toBeUndefined();
    expect(resolveSlideSimulator(current, second.id)).toEqual(legacy);
    expect(current.simulator).toEqual(legacy.simulator);
    expect(current.simulator_source).toEqual(legacy.simulator_source);
    expect(current.simulator_content).toEqual(legacy.simulator_content);
    expect(current.content[second.id]).toEqual(initial.content[second.id]);
    fireEvent.click(slideButton('02 Second slide'));
    await waitFor(() =>
        expect(within(state.phone()).getByText('Legacy shared message')).toBeInTheDocument(),
    );
    expect(state.snapshot(first.id)).toEqual(override);
});

it('detaches legacy source provenance by copying its fallback into only the selected component', async () => {
    const legacy = snapshot('Legacy detached', true);
    const initial = { ...initialDocument(), ...legacy };
    const [first, second] = initial.lesson.slides;
    if (!first || !second) throw new Error('Missing legacy detach slides');
    const sources = library();
    const state = editor(sources, initial);
    await choose('');
    const current = state.document();
    const local = componentSnapshot(current, first.id);
    expect(local?.simulator).toEqual(legacy.simulator);
    expect(local?.simulator_content).toEqual(legacy.simulator_content);
    expect(local?.simulator_source).toBeUndefined();
    expect(resolveSlideSimulator(current, first.id).simulator_source).toBeUndefined();
    expect(componentSnapshot(current, second.id)).toBeUndefined();
    expect(resolveSlideSimulator(current, second.id)).toEqual(legacy);
    expect(current.simulator_source).toEqual(legacy.simulator_source);
    expect(current.simulator_content).toEqual(legacy.simulator_content);
    expect(current.simulator).toEqual(legacy.simulator);
    expect(sources.load).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Undo selection' }));
    expect(state.document()).toEqual(initial);
});

it('cancels loading for the original slide when selection moves and never retargets a late result', async () => {
    const initial = initialDocument();
    const [first, second] = initial.lesson.slides;
    if (!first || !second) throw new Error('Missing asynchronous isolation slides');
    const pending = deferred<Snapshot>();
    const secondSaved = snapshot('Second current', true, true);
    const sources = library();
    let firstSignal: AbortSignal | undefined;
    sources.load.mockImplementation((option, signal) => {
        if (option.id === firstOption.id) {
            firstSignal = signal;
            return pending.promise;
        }
        return Promise.resolve(secondSaved);
    });
    const state = editor(sources, initial);
    await choose(firstOption.id);
    fireEvent.click(slideButton('02 Second slide'));
    await waitFor(() => expect(firstSignal?.aborted).toBe(true));
    await choose(secondOption.id);
    await waitFor(() => expect(state.snapshot(second.id)).toEqual(secondSaved));
    await act(async () => pending.resolve(snapshot('First late')));
    const current = state.document();
    expect(componentSnapshot(current, first.id)).toBeUndefined();
    expect(componentSnapshot(current, second.id)).toEqual(secondSaved);
    expect(current.content[first.id]).toEqual(initial.content[first.id]);
    expect(current.simulator).toEqual(initial.simulator);
    expect(current.simulator_source).toEqual(initial.simulator_source);
    expect(current.simulator_content).toEqual(initial.simulator_content);
});

it('discards a pending source result when its original slide is deleted', async () => {
    const initial = initialDocument();
    const [first, second] = initial.lesson.slides;
    if (!first || !second) throw new Error('Missing deletion isolation slides');
    const pending = deferred<Snapshot>();
    const sources = library();
    let signal: AbortSignal | undefined;
    sources.load.mockImplementation((_option, requestSignal) => {
        signal = requestSignal;
        return pending.promise;
    });
    const state = editor(sources, initial);
    await choose(firstOption.id);
    fireEvent.click(slideButton('Remove slide'));
    await waitFor(() => expect(signal?.aborted).toBe(true));
    await act(async () => pending.resolve(snapshot('Deleted late')));
    const current = state.document();
    expect(current.lesson.slides.map((slide) => slide.id)).toEqual([second.id]);
    expect(current.content[first.id]).toBeUndefined();
    expect(componentSnapshot(current, second.id)).toBeUndefined();
    expect(current.content[second.id]).toEqual(initial.content[second.id]);
    expect(current.simulator).toEqual(initial.simulator);
});

it('duplicates a slide snapshot and lets its copy change source without altering the original', async () => {
    const initial = initialDocument();
    const [first, second] = initial.lesson.slides;
    if (!first || !second) throw new Error('Missing duplicate isolation slides');
    const firstSaved = snapshot('Original saved');
    const copySaved = snapshot('Duplicate saved', true, true);
    const sources = library();
    sources.load.mockImplementation(async (option) =>
        option.id === firstOption.id ? firstSaved : copySaved,
    );
    const state = editor(sources, initial);
    await choose(firstOption.id);
    await waitFor(() => expect(state.snapshot(first.id)).toEqual(firstSaved));
    await act(async () => {
        fireEvent.click(slideButton('Duplicate slide'));
    });
    const copy = state.document().lesson.slides[1];
    if (!copy || copy.id === second.id) throw new Error('Missing duplicated slide');
    expect(copy.id).not.toBe(first.id);
    expect(state.snapshot(copy.id)).toEqual(firstSaved);
    await choose(secondOption.id);
    await waitFor(() => expect(state.snapshot(copy.id)).toEqual(copySaved));
    expect(state.snapshot(first.id)).toEqual(firstSaved);
    expect(state.snapshot(second.id)).toBeUndefined();
    await act(async () => {
        fireEvent.click(slideButton('Remove slide'));
    });
    expect(state.document().content[copy.id]).toBeUndefined();
    expect(state.snapshot(first.id)).toEqual(firstSaved);
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Undo selection' }));
    });
    expect(state.snapshot(copy.id)).toEqual(copySaved);
    expect(state.document().simulator).toEqual(initial.simulator);
});

it('removes only the selected phone and restores its exact snapshot with undo', async () => {
    const initial = initialDocument();
    const [first, second] = initial.lesson.slides;
    if (!first || !second) throw new Error('Missing phone removal slides');
    const sources = library();
    const state = editor(sources, initial);
    await choose(firstOption.id);
    await waitFor(() => expect(state.snapshot(first.id)).toEqual(snapshot('First saved')));
    const beforeRemoval = state.document();
    fireEvent.click(screen.getByRole('button', { name: 'Delete block' }));
    expect(state.container.querySelector('.lesson-slide-device')).toBeNull();
    expect(state.document().content[second.id]).toEqual(initial.content[second.id]);
    expect(state.document().simulator).toEqual(initial.simulator);
    fireEvent.click(screen.getByRole('button', { name: 'Undo selection' }));
    expect(state.document()).toEqual(beforeRemoval);
    await waitFor(() =>
        expect(within(state.phone()).getByText('First saved message')).toBeInTheDocument(),
    );
});

it('inserts a template without inheriting the selected component snapshot', async () => {
    const legacy = snapshot('Legacy template fallback', true);
    const base = { ...initialDocument(), ...legacy };
    const firstId = base.lesson.slides[0]?.id;
    if (!firstId) throw new Error('Missing template isolation slide');
    const selected = snapshot('Selected before template');
    const initial = slideDocumentStructureSchema.parse(
        withComponentSnapshot(base, firstId, selected),
    );
    const state = editor(library(), initial);
    fireEvent.click(slideTool('Templates'));
    const template = await screen.findByRole('menuitem', { name: 'Title slide' });
    await act(async () => {
        fireEvent.click(template);
    });
    const current = state.document();
    const inserted = current.lesson.slides.at(-1);
    if (!inserted || initial.content[inserted.id])
        throw new Error('Missing inserted template slide');
    expect(componentSnapshot(current, inserted.id)).toBeUndefined();
    expect(
        requiredFixture(current.content[inserted.id], 'current.content[inserted.id]').root.props
            .simulator?.visible,
    ).toBe(false);
    expect(resolveSlideSimulator(current, inserted.id)).toEqual(legacy);
    expect(current.content[firstId]).toEqual(initial.content[firstId]);
    expect(current.simulator).toEqual(legacy.simulator);
    expect(current.simulator_source).toEqual(legacy.simulator_source);
    expect(current.simulator_content).toEqual(legacy.simulator_content);
});

it.each([
    ['non-object snapshot', 42],
    ['missing simulator payload', { simulator_content: {} }],
    [
        'invalid portable payload',
        { simulator: { entry_point: { app: 'not-an-app', screen: 'home' } } },
    ],
    [
        'non-object metadata',
        {
            simulator: { entry_point: { app: 'home', screen: 'home' } },
            simulator_content: 'invalid',
        },
    ],
    [
        'unknown snapshot field',
        { simulator: { entry_point: { app: 'home', screen: 'home' } }, live_source: true },
    ],
])('rejects a %s in component-owned saved data', (_label, value) => {
    const initial = initialDocument();
    const firstId = initial.lesson.slides[0]?.id;
    if (!firstId) throw new Error('Missing snapshot validation slide');
    expect(
        slideDocumentStructureSchema.safeParse(withComponentSnapshot(initial, firstId, value))
            .success,
    ).toBe(false);
});

it('distinguishes an imported workspace snapshot from a current-tenant source with the same numeric id', async () => {
    const tenantA = '48d1d49b-284c-4b81-bce4-8129e146c334';
    const tenantB = '48d1d49b-284c-4b81-bce4-8129e146c335';
    const imported = snapshot('Imported tenant A');
    const current = snapshot('Current tenant B');
    const sourceA = createLessonSimulatorSnapshot(imported.simulator, imported.simulator_content, {
        ...workspaceSource,
        tenant_id: tenantA,
        template_id: '7',
        name: 'Imported tenant A',
    });
    const sourceB = createLessonSimulatorSnapshot(current.simulator, current.simulator_content, {
        ...workspaceSource,
        tenant_id: tenantB,
        template_id: '7',
        name: 'Current tenant B',
    });
    const currentOption = {
        id: `workspace-template:${tenantB}:7`,
        label: 'Current tenant B saved simulator',
    };
    const base = initialDocument();
    const firstId = base.lesson.slides[0]?.id;
    if (!firstId) throw new Error('Missing tenant isolation slide');
    const initial = slideDocumentStructureSchema.parse(
        withComponentSnapshot(base, firstId, sourceA),
    );
    const sources = library();
    sources.list.mockResolvedValue({ options: [currentOption] });
    sources.load.mockResolvedValue(sourceB);
    const state = editor(sources, initial);
    fireEvent.click(slideButton(/^\d+\. Simulator$/));
    const selector = await slideInspector().findByRole('combobox', { name: 'Saved simulator' });
    await within(selector).findByRole('option', { name: currentOption.label });
    expect(selector).toHaveValue(`workspace-template:${tenantA}:7`);
    expect(
        within(selector).getByRole('option', { name: /Imported tenant A.*saved snapshot/ }),
    ).toHaveValue(`workspace-template:${tenantA}:7`);
    expect(state.snapshot(firstId)).toEqual(sourceA);
    expect(sources.load).not.toHaveBeenCalled();
    fireEvent.change(selector, { target: { value: currentOption.id } });
    await waitFor(() => expect(state.snapshot(firstId)).toEqual(sourceB));
    await waitFor(() =>
        expect(within(state.phone()).getByText('Current tenant B message')).toBeInTheDocument(),
    );
    expect(sources.load).toHaveBeenCalledTimes(1);
    expect(sources.load.mock.calls[0]?.[0]).toEqual(currentOption);
    expect(state.document().simulator).toEqual(initial.simulator);
    expect(componentSnapshot(initial, firstId)).toEqual(sourceA);
});

it('treats a payload-only component snapshot as a complete override of legacy metadata and provenance', async () => {
    const legacy = snapshot('Global fallback', true);
    const base = { ...initialDocument(), ...legacy };
    const [first, second] = base.lesson.slides;
    if (!first || !second) throw new Error('Missing payload-only isolation slides');
    const minimal = { simulator: snapshot('Payload only').simulator };
    const initial = slideDocumentStructureSchema.parse(
        withComponentSnapshot(base, first.id, minimal),
    );
    expect(resolveSlideSimulator(initial, first.id)).toEqual(minimal);
    expect(resolveSlideSimulator(initial, first.id).simulator_content).toBeUndefined();
    expect(resolveSlideSimulator(initial, first.id).simulator_source).toBeUndefined();
    expect(resolveSlideSimulator(initial, second.id)).toEqual(legacy);
    const before = JSON.stringify(initial);
    render(<LessonSlides document={initial} readOnly />);
    expect(await screen.findByText('Payload only message')).toBeInTheDocument();
    expect(screen.queryByText('Global fallback message')).not.toBeInTheDocument();
    expect(JSON.stringify(initial)).toBe(before);
});
