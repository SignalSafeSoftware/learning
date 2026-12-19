import { runInNewContext } from 'node:vm';
import * as lessonModels from '../../src/lessons/lessonDraft.js';
import { type ComponentProps } from 'react';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { renderAuthoring as render } from './authoringRenderFixture.js';
import { LessonPublicationForm } from '../../src/lessons/LessonPublicationForm.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import { ContentFixtureClient } from './ContentFixtureClient.js';
import { withAuthoring } from './staffAuthoringServer.js';
import { preview, OP, json } from './staffLessonFixture.js';
import { topic } from './staffLessonTopicFixture.js';
import {
    zStaffLessonPreview,
    zStaffLessonPublishWithCategoriesInput,
} from '@signalsafe/learning-core/contracts/authoring/zod';
import {
    StaffContentNavigationContext,
    type ContentNavigation,
} from '../../src/authoring/StaffContentNavigation.js';
import { ContentHttpError } from '../../src/authoring/client.js';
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
vi.mock('../../src/authoring/CategoriesSelect.js', () => ({
    CategoriesSelect: (
        props: ComponentProps<
            typeof import('../../src/authoring/CategoriesSelect.js').CategoriesSelect
        >,
    ) => (
        <select
            aria-label="Categories"
            multiple
            value={[...props.value]}
            onChange={(event) =>
                props.onChange(Array.from(event.target.selectedOptions, (value) => value.value))
            }
        >
            <option value="security">Security</option>
            <option value="verification">Verification</option>
        </select>
    ),
}));
vi.mock('../../src/lessons/editor/LessonEditor.js', () => ({
    LessonEditor: (
        props: ComponentProps<
            typeof import('../../src/lessons/editor/LessonEditor.js').LessonEditor
        >,
    ) => {
        if (!props.workflow || !props.draftState) throw new Error('Missing lesson workflow state');
        return (
            <>
                <h2>Lesson editor fixture</h2>
                {props.properties}
                <textarea
                    aria-label="Authored slide JSON"
                    value={props.text}
                    onChange={(event) =>
                        props.onChange(event.target.value, 'Slide JSON edited', 'document')
                    }
                />
                <output aria-label="Draft failure">{props.draftState.failureMessage}</output>
                <button type="button" onClick={props.workflow.saveDraft}>
                    Save lesson draft
                </button>
                <button type="button" onClick={props.workflow.cancel}>
                    Cancel lesson draft
                </button>
                <button type="submit">Review lesson</button>
            </>
        );
    },
}));
vi.mock('../../src/lessons/LessonContent.js', () => ({
    LessonContent: () => <p>Reviewed lesson content</p>,
}));
function fixture() {
    const native = vi.fn<typeof fetch>().mockImplementation(async (_path, options) => {
        const raw: unknown = JSON.parse(String(options?.body));
        if (typeof raw !== 'object' || raw === null) throw new Error('Expected publication object');
        const body = zStaffLessonPublishWithCategoriesInput.parse({
            category_snapshots: [],
            ...raw,
        });
        return json({
            operation_id: OP,
            actor_id: '43001',
            release_id: body.release_id,
            lesson_id: body.lesson_id,
            version: body.version,
            digest: 'a'.repeat(64),
            action: 'publish',
            created_at: body.published_at,
        });
    });
    const api = new ContentFixtureClient(withAuthoring(native));
    const originalSave = api.saveAuthoringDraft.bind(api);
    const originalFreeze = api.freezeAuthoringDraft.bind(api);
    const originalExecute = api.executeAuthoringDraft.bind(api);
    const save = vi.spyOn(api, 'saveAuthoringDraft'),
        freeze = vi.spyOn(api, 'freezeAuthoringDraft'),
        execute = vi.spyOn(api, 'executeAuthoringDraft'),
        read = vi.spyOn(api, 'authoringDraft');
    const props = {
        api,
        source: preview,
        onBack: vi.fn(),
        onPublished: vi.fn(),
        onFailure: vi.fn(),
    };
    return {
        api,
        native,
        save,
        freeze,
        execute,
        read,
        props,
        originalSave,
        originalFreeze,
        originalExecute,
    };
}
async function review() {
    fireEvent.submit(screen.getByRole('form', { name: 'Lesson draft' }));
    await screen.findByRole('form', { name: 'Confirm lesson publication' });
}
it('starts only one publication mutation for same-tick confirmation submissions', async () => {
    const p = fixture();
    p.freeze.mockImplementation(() => new Promise(() => {}));
    render(<LessonPublicationForm {...p.props} />);
    await review();
    const confirm = screen.getByRole('form', { name: 'Confirm lesson publication' });
    act(() => {
        fireEvent.submit(confirm);
        fireEvent.submit(confirm);
    });
    const refresh = p.read.mock.results[0];
    if (refresh?.type === 'return')
        await act(async () => {
            await refresh.value;
        });
    expect(p.freeze).toHaveBeenCalledOnce();
    expect(p.read).not.toHaveBeenCalled();
});
it('reviews and publishes an uncategorized lesson when retention omits empty categories', async () => {
    const p = fixture();
    p.save.mockImplementation(async (...args) => {
        const saved = await p.originalSave(...args);
        if (saved.document.kind !== 'lesson') throw new Error('Expected lesson');
        const { categories, ...document } = saved.document;
        expect(categories).toEqual([]);
        return { ...saved, document };
    });
    p.freeze.mockImplementation(async (...args) => {
        const frozen = await p.originalFreeze(...args);
        if (frozen.command?.kind !== 'lesson_publish')
            throw new Error('Expected lesson publication');
        const { categories, ...body } = frozen.command.body;
        expect(categories).toEqual([]);
        return { ...frozen, command: { ...frozen.command, body } };
    });
    render(<LessonPublicationForm {...p.props} source={{ ...preview, category: '' }} />);
    await review();
    fireEvent.submit(screen.getByRole('form', { name: 'Confirm lesson publication' }));
    await waitFor(() => expect(p.props.onPublished).toHaveBeenCalledOnce());
    expect(p.save).toHaveBeenCalledOnce();
    expect(p.freeze).toHaveBeenCalledOnce();
    expect(p.execute).toHaveBeenCalledOnce();
});
it('publishes current metadata and authored slide content through the retained exact command', async () => {
    const p = fixture();
    render(<LessonPublicationForm {...p.props} />);
    fireEvent.change(screen.getByLabelText('Lesson title'), { target: { value: 'Edited lesson' } });
    fireEvent.change(screen.getByLabelText('Lesson key'), { target: { value: 'edited' } });
    fireEvent.change(screen.getByLabelText('Short takeaway'), {
        target: { value: 'Check carefully' },
    });
    fireEvent.change(screen.getByLabelText('Description'), {
        target: { value: '# Exact teaching material' },
    });
    fireEvent.change(screen.getByLabelText('Version'), { target: { value: '3' } });
    fireEvent.change(screen.getByLabelText('Estimated minutes'), { target: { value: '15' } });
    fireEvent.change(screen.getByLabelText('Categories'), { target: { value: 'verification' } });
    fireEvent.change(screen.getByLabelText('Authored slide JSON'), {
        target: {
            value: JSON.stringify(createSlideDocument('Authored slide content', 'Current slide')),
        },
    });
    await review();
    fireEvent.submit(screen.getByRole('form', { name: 'Confirm lesson publication' }));
    await waitFor(() => expect(p.props.onPublished).toHaveBeenCalledOnce());
    expect(p.freeze.mock.calls[0]?.[1].command).toMatchObject({
        kind: 'lesson_publish',
        body: {
            key: 'edited',
            title: 'Edited lesson',
            short_takeaway: 'Check carefully',
            description: '# Exact teaching material',
            version: 3,
            estimated_minutes: 15,
            categories: ['verification'],
        },
    });
    expect(p.props.onFailure).not.toHaveBeenCalled();
});
it('retains editable draft fields when malformed slide JSON prevents review', async () => {
    const p = fixture();
    render(<LessonPublicationForm {...p.props} />);
    fireEvent.change(screen.getByLabelText('Authored slide JSON'), {
        target: { value: '{unfinished' },
    });
    fireEvent.submit(screen.getByRole('form', { name: 'Lesson draft' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
        'Check the required text, whole numbers and field lengths before reviewing.',
    );
    expect(screen.getByLabelText('Authored slide JSON')).toHaveValue('{unfinished');
    expect(p.freeze).not.toHaveBeenCalled();
});
it('preserves the editor when a reviewed save fails and does not freeze an unsaved command', async () => {
    const p = fixture();
    p.save.mockRejectedValueOnce(new ContentHttpError(422, 'invalid_request', 'Rejected draft'));
    render(<LessonPublicationForm {...p.props} />);
    fireEvent.submit(screen.getByRole('form', { name: 'Lesson draft' }));
    await waitFor(() =>
        expect(screen.getByLabelText('Draft failure')).toHaveTextContent('Draft was rejected.'),
    );
    expect(
        screen.queryByRole('form', { name: 'Confirm lesson publication' }),
    ).not.toBeInTheDocument();
    expect(p.freeze).not.toHaveBeenCalled();
    fireEvent.submit(screen.getByRole('form', { name: 'Lesson draft' }));
    expect(p.save).toHaveBeenCalledOnce();
});

function navigation(): ContentNavigation {
    return {
        route: { type: 'new', kind: 'lesson', page: 'properties' },
        setTitle: vi.fn(),
        changePage: vi.fn(),
        editRelease: vi.fn(),
        previewRelease: vi.fn(),
        savedDraft: vi.fn(),
        allowDeparture: vi.fn(),
        departureAllowed: () => false,
    };
}
it('returns from editing and review through its host-owned cancellation actions', async () => {
    const p = fixture(),
        nav = navigation();
    const first = render(
        <StaffContentNavigationContext.Provider value={nav}>
            <LessonPublicationForm {...p.props} />
        </StaffContentNavigationContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cancel lesson draft' }));
    expect(nav.allowDeparture).toHaveBeenCalledOnce();
    expect(p.props.onBack).toHaveBeenCalledOnce();
    first.unmount();
    render(
        <StaffContentNavigationContext.Provider value={nav}>
            <LessonPublicationForm {...p.props} />
        </StaffContentNavigationContext.Provider>,
    );
    await review();
    fireEvent.click(screen.getByRole('button', { name: 'Edit lesson draft' }));
    expect(screen.getByRole('form', { name: 'Lesson draft' })).toBeVisible();
    await review();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(p.props.onBack).toHaveBeenCalledTimes(2);
});
it('navigates to the exact published receipt using the current authoring provider', async () => {
    const p = fixture(),
        nav = navigation();
    render(
        <StaffContentNavigationContext.Provider value={nav}>
            <LessonPublicationForm {...p.props} />
        </StaffContentNavigationContext.Provider>,
    );
    await review();
    fireEvent.submit(screen.getByRole('form', { name: 'Confirm lesson publication' }));
    await waitFor(() => expect(nav.previewRelease).toHaveBeenCalledOnce());
    expect(nav.allowDeparture).toHaveBeenCalledOnce();
    expect(p.props.onPublished).not.toHaveBeenCalled();
});
it('keeps the previous valid slide snapshot when draft JSON is unfinished and shows narration warnings', async () => {
    const p = fixture();
    const document = createSlideDocument('Long callout words '.repeat(120), 'Narrated lesson');
    const source = zStaffLessonPreview.parse({
        ...preview,
        content_json: document,
        estimated_minutes: null,
    });
    render(<LessonPublicationForm {...p.props} source={source} />);
    fireEvent.change(screen.getByLabelText('Authored slide JSON'), {
        target: { value: '{unfinished' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save lesson draft' }));
    await waitFor(() => expect(p.save).toHaveBeenCalledOnce());
    expect(p.save.mock.calls[0]?.[1].document).toMatchObject({
        content_json: source.content_json,
        content_json_text: '{unfinished',
    });
    fireEvent.change(screen.getByLabelText('Authored slide JSON'), {
        target: { value: JSON.stringify(document) },
    });
    await review();
    expect(screen.getByText(/Estimated minutes: Not specified/)).toBeVisible();
    expect(screen.getByText(/advisory narration warnings/)).toBeInTheDocument();
});
it('blocks reviewing a server snapshot that differs from the current editable document', async () => {
    const p = fixture();
    const original = p.originalSave;
    if (!original) throw new Error('Expected save adapter');
    p.save.mockImplementationOnce(async (...args) => {
        const record = await original(...args);
        if (record.document.kind !== 'lesson') throw new Error('Expected lesson document');
        return { ...record, document: { ...record.document, title: 'A concurrent saved draft' } };
    });
    render(<LessonPublicationForm {...p.props} />);
    fireEvent.submit(screen.getByRole('form', { name: 'Lesson draft' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
        'The saved draft differs from this review.',
    );
    expect(p.freeze).not.toHaveBeenCalled();
});
it('retains topic identity and the reviewed command across a lost publication reply and remount', async () => {
    const p = fixture();
    p.native.mockRejectedValueOnce(new TypeError('lost reply'));
    const first = render(<LessonPublicationForm {...p.props} sourceCategorySnapshots={[topic]} />);
    await review();
    fireEvent.submit(screen.getByRole('form', { name: 'Confirm lesson publication' }));
    await screen.findByRole('alert');
    const result = p.freeze.mock.results[0];
    if (result?.type !== 'return') throw new Error('Missing retained review');
    const retained = await result.value;
    first.unmount();
    render(<LessonPublicationForm {...p.props} recovery={retained} />);
    fireEvent.submit(screen.getByRole('form', { name: 'Confirm lesson publication' }));
    await waitFor(() => expect(p.props.onPublished).toHaveBeenCalledOnce());
    expect(p.freeze).toHaveBeenCalledOnce();
    expect(p.props.onFailure).toHaveBeenCalledOnce();
});
it('keeps a conflicted publication blocked and ignores later confirmation attempts', async () => {
    const p = fixture();
    p.native.mockResolvedValueOnce(
        json({ code: 'conflict', message: 'Existing retained release' }, 409),
    );
    render(<LessonPublicationForm {...p.props} />);
    await review();
    const form = screen.getByRole('form', { name: 'Confirm lesson publication' });
    fireEvent.submit(form);
    expect(await screen.findByRole('alert')).toHaveTextContent(
        'Publication conflicts with retained content.',
    );
    expect(screen.getByRole('button', { name: 'Retry same publication' })).toBeDisabled();
    fireEvent.submit(form);
    expect(p.freeze).toHaveBeenCalledOnce();
    expect(p.native).toHaveBeenCalledOnce();
});
it('does not report publication success when the service returns a still-pending canonical draft', async () => {
    const p = fixture();
    p.execute.mockImplementationOnce(async () => {
        const record = p.freeze.mock.results[0];
        if (record?.type !== 'return') throw new Error('Expected retained command');
        return record.value;
    });
    render(<LessonPublicationForm {...p.props} />);
    await review();
    fireEvent.submit(screen.getByRole('form', { name: 'Confirm lesson publication' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
        'Publication could not be confirmed.',
    );
    expect(p.props.onPublished).not.toHaveBeenCalled();
    expect(p.props.onFailure).toHaveBeenCalledWith(
        expect.objectContaining({ message: 'Missing lesson publication receipt.' }),
    );
});
it.each(['success', 'failure'] as const)(
    'cancels publication notification after unmount with a late %s',
    async (outcome) => {
        const p = fixture(),
            original = p.originalExecute;
        if (!original) throw new Error('Expected execute adapter');
        let resume: () => void = () => {
            throw new Error('Missing pause');
        };
        const pause = new Promise<void>((done) => {
            resume = done;
        });
        p.execute.mockImplementationOnce(async (...args) => {
            await pause;
            if (outcome === 'failure') throw new Error('late failure');
            return original(...args);
        });
        const view = render(<LessonPublicationForm {...p.props} />);
        await review();
        fireEvent.submit(screen.getByRole('form', { name: 'Confirm lesson publication' }));
        await waitFor(() => expect(p.execute).toHaveBeenCalledOnce());
        const signal = p.execute.mock.calls[0]?.[2];
        view.unmount();
        expect(signal?.aborted).toBe(true);
        await act(async () => resume());
        expect(p.props.onPublished).not.toHaveBeenCalled();
        expect(p.props.onFailure).not.toHaveBeenCalled();
    },
);
it('uses canonical issue paths and stable fallback guidance for cross-realm model exceptions', async () => {
    const p = fixture();
    render(<LessonPublicationForm {...p.props} />);
    fireEvent.change(screen.getByLabelText('Version'), { target: { value: '0' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Lesson draft' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Check the required text');
    expect(screen.getByText(/version:/)).toBeVisible();
    fireEvent.change(screen.getByLabelText('Version'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Authored slide JSON'), {
        target: { value: '{"unknown":true}' },
    });
    fireEvent.submit(screen.getByRole('form', { name: 'Lesson draft' }));
    expect(screen.getByText(/Lesson:/)).toBeVisible();
    fireEvent.change(screen.getByLabelText('Authored slide JSON'), {
        target: { value: JSON.stringify(createSlideDocument()) },
    });
    const foreign: unknown = runInNewContext('new Error("foreign model failure")');
    const spy = vi.spyOn(lessonModels, 'lessonCommand').mockImplementationOnce(() => {
        throw foreign;
    });
    try {
        fireEvent.submit(screen.getByRole('form', { name: 'Lesson draft' }));
        expect(screen.getByText('Check the lesson fields.')).toBeVisible();
    } finally {
        spy.mockRestore();
    }
});

it('creates a standalone lesson draft without a prior source or title before authoring', async () => {
    const p = fixture();
    render(
        <LessonPublicationForm
            api={p.api}
            onPublished={p.props.onPublished}
            onBack={p.props.onBack}
            onFailure={p.props.onFailure}
        />,
    );
    expect(screen.getByRole('heading', { name: 'Create a lesson' })).toBeInTheDocument();
    expect(screen.getByLabelText('Version')).toHaveAttribute('readonly');
    fireEvent.change(screen.getByLabelText('Lesson key'), { target: { value: 'new-lesson' } });
    fireEvent.change(screen.getByLabelText('Lesson title'), { target: { value: 'New lesson' } });
    await review();
    expect(p.save.mock.calls[0]?.[1].document.source_release_id).toBeNull();
    expect(screen.getByText('New lesson · Version 1')).toBeVisible();
});
