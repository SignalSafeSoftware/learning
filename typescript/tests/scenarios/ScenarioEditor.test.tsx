import type { ComponentProps } from 'react';
import { act, fireEvent, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { MarkdownEditor } from '@signalsafe/content-editor-react/MarkdownEditor';
import { ScenarioEditor } from '../../src/scenarios/ScenarioEditor.js';
import type { PortableScenarioGraph } from '../../src/scenarios/PortableScenarioGraph.js';
import type { ScenarioStimulus } from '../../src/scenarios/ScenarioStimulus.js';
import type { CategoriesSelect } from '../../src/authoring/CategoriesSelect.js';
import { scenarioDraft } from '@signalsafe/learning-core/content/scenarioDraft';
import { parseScenarioDraftGraph } from '@signalsafe/learning-core/content/scenarioGraph';
import {
    StaffContentNavigationContext,
    type ContentNavigation,
} from '../../src/authoring/StaffContentNavigation.js';
import { ContentFixtureClient } from '../authoring/ContentFixtureClient.js';
import { withAuthoring } from '../authoring/staffAuthoringServer.js';
import { json } from '../authoring/staffLessonFixture.js';
import { scenarioBody, scenarioReceipt } from '../authoring/staffScenarioFixture.js';
import { renderAuthoring } from '../authoring/authoringRenderFixture.js';
import {
    zStaffScenarioPublishInput,
    zStaffScenarioPreview,
} from '@signalsafe/learning-core/contracts/authoring/zod';
import type { StaffDraftRecord } from '@signalsafe/learning-core/contracts/authoring/types';
import { deferred } from './asyncFixture.js';
vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({
    MarkdownEditor: (props: ComponentProps<typeof MarkdownEditor>) => (
        <textarea
            aria-label={props.label}
            value={props.markdown}
            disabled={props.disabled}
            onChange={(event) => props.onChange(event.target.value)}
        />
    ),
}));
vi.mock('../../src/authoring/CategoriesSelect.js', () => ({
    CategoriesSelect: (props: ComponentProps<typeof CategoriesSelect>) => (
        <input
            aria-label="Categories"
            disabled={props.disabled}
            value={props.value.join(',')}
            onChange={(event) => props.onChange(event.target.value.split(','))}
        />
    ),
}));
vi.mock('../../src/scenarios/PortableScenarioGraph.js', () => ({
    PortableScenarioGraph: (props: ComponentProps<typeof PortableScenarioGraph>) => (
        <section aria-label="Scenario graph contract" data-view={props.view}>
            {props.properties}
            {props.recoveryJson}
            <button
                onClick={() => {
                    const graph = parseScenarioDraftGraph(scenarioBody.tree_spec);
                    if (!graph) throw new Error('Invalid fixture');
                    props.onChange?.({
                        ...graph,
                        nodes: {
                            ...graph.nodes,
                            start: {
                                prompt: 'Port graph update',
                                choices: [{ id: 'verify', label: 'Verify' }],
                            },
                        },
                    });
                }}
            >
                Emit graph edit
            </button>
            <button disabled={props.readOnly} onClick={() => void props.onSaveDraft?.()}>
                Save from graph port
            </button>
            {(['properties', 'canvas', 'markup'] as const).map((view) => (
                <button key={view} onClick={() => props.onViewChange?.(view)}>
                    Open {view} contract
                </button>
            ))}
        </section>
    ),
}));
vi.mock('../../src/scenarios/ScenarioStimulus.js', () => ({
    ScenarioStimulus: (props: ComponentProps<typeof ScenarioStimulus>) => (
        <button
            disabled={props.disabled}
            onClick={() => props.onChange(JSON.stringify(scenarioBody.tree_spec))}
        >
            Attach exact stimulus contract
        </button>
    ),
}));
async function setup() {
    const native = vi.fn<typeof fetch>(async (_path, options) =>
            json(
                scenarioReceipt(
                    zStaffScenarioPublishInput.parse(JSON.parse(String(options?.body))),
                ),
            ),
        ),
        api = new ContentFixtureClient(withAuthoring(native)),
        record = await api.saveAuthoringDraft(crypto.randomUUID(), {
            document: {
                ...scenarioDraft(),
                slug: 'verify-sender',
                title: 'Reviewed scenario',
                categories: ['security'],
            },
        });
    return { native, props: { api, recovery: record, onBack: vi.fn(), onFailure: vi.fn() } };
}
it('retains graph and stimulus edits through host-controlled views and reviewed publication', async () => {
    const { props, native } = await setup();
    renderAuthoring(<ScenarioEditor {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Emit graph edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Attach exact stimulus contract' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open markup contract' }));
    expect(screen.getByRole('region', { name: 'Scenario graph contract' })).toHaveAttribute(
        'data-view',
        'markup',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Open canvas contract' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open properties contract' }));
    fireEvent.click(screen.getByRole('button', { name: 'Review scenario publication' }));
    await screen.findByText('Review this exact version before publishing.');
    fireEvent.click(screen.getByRole('button', { name: 'Continue editing scenario' }));
    expect(screen.getByLabelText('title')).toHaveValue('Reviewed scenario');
    fireEvent.click(screen.getByRole('button', { name: 'Review scenario publication' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm scenario publication' }));
    expect(await screen.findByText(/Scenario published/)).toBeVisible();
    expect(native).toHaveBeenCalledOnce();
});
it('reports a failed save without discarding editable data and then recovers through the graph save port', async () => {
    const { props } = await setup();
    const save = vi
        .spyOn(props.api, 'saveAuthoringDraft')
        .mockRejectedValueOnce(new Error('Draft unavailable'));
    renderAuthoring(<ScenarioEditor {...props} />);
    fireEvent.change(screen.getByLabelText('title'), { target: { value: 'Retained title' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save scenario draft' }));
    await screen.findByRole('button', { name: 'Save scenario draft' });
    await act(async () => {});
    expect(props.onFailure).toHaveBeenCalledOnce();
    expect(screen.getByLabelText('title')).toHaveValue('Retained title');
    fireEvent.click(screen.getByRole('button', { name: 'Save from graph port' }));
    await screen.findByText('Private scenario draft saved.');
    expect(save).toHaveBeenCalledTimes(2);
});
it.each(['version', 'difficulty', 'graph'] as const)(
    'rejects invalid %s without creating a publication command',
    async (field) => {
        const { props } = await setup();
        const recovery =
            field === 'graph'
                ? {
                      ...props.recovery,
                      document: {
                          ...scenarioDraft(),
                          slug: 'verify-sender',
                          title: 'Retained scenario',
                          tree_spec_json_text: '{unfinished',
                      },
                  }
                : props.recovery;
        renderAuthoring(<ScenarioEditor {...props} recovery={recovery} />);
        if (field === 'graph')
            fireEvent.change(screen.getByLabelText('TreeSpec JSON'), {
                target: { value: '{"nodes":[],"start_node":"start"}' },
            });
        else fireEvent.change(screen.getByLabelText(field), { target: { value: '01' } });
        fireEvent.click(screen.getByRole('button', { name: 'Review scenario publication' }));
        expect(
            await screen.findByText('Complete the publication fields and valid TreeSpec JSON.'),
        ).toBeVisible();
        expect(props.onFailure).toHaveBeenCalledOnce();
        expect(
            screen.queryByRole('button', { name: 'Confirm scenario publication' }),
        ).not.toBeInTheDocument();
    },
);
it('leaves through the host only after dirty changes are explicitly confirmed', async () => {
    const { props } = await setup(),
        host: ContentNavigation = {
            route: { type: 'list', kind: 'scenario' },
            setTitle: vi.fn(),
            changePage: vi.fn(),
            editRelease: vi.fn(),
            previewRelease: vi.fn(),
            savedDraft: vi.fn(),
            allowDeparture: vi.fn(),
            departureAllowed: () => true,
        },
        confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    renderAuthoring(
        <StaffContentNavigationContext.Provider value={host}>
            <ScenarioEditor {...props} />
        </StaffContentNavigationContext.Provider>,
    );
    fireEvent.change(screen.getByLabelText('title'), { target: { value: 'Changed title' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(confirm).toHaveBeenCalledOnce();
    expect(host.allowDeparture).toHaveBeenCalledOnce();
    expect(props.onBack).toHaveBeenCalledOnce();
    confirm.mockRestore();
});
it('serializes same-tick scenario saves before the busy state renders', async () => {
    const { props } = await setup(),
        pending = deferred<StaffDraftRecord>(),
        save = vi.spyOn(props.api, 'saveAuthoringDraft').mockReturnValue(pending.promise);
    const view = renderAuthoring(<ScenarioEditor {...props} />),
        button = screen.getByRole('button', { name: 'Save scenario draft' });
    act(() => {
        fireEvent.click(button);
        fireEvent.click(button);
    });
    expect(save).toHaveBeenCalledOnce();
    await act(async () => pending.resolve(props.recovery));
    view.unmount();
});
it('serializes same-tick scenario reviews so only one draft write and immutable command survive', async () => {
    const { props } = await setup(),
        pending = deferred<StaffDraftRecord>(),
        save = vi.spyOn(props.api, 'saveAuthoringDraft').mockReturnValue(pending.promise);
    const view = renderAuthoring(<ScenarioEditor {...props} />),
        button = screen.getByRole('button', { name: 'Review scenario publication' });
    act(() => {
        fireEvent.click(button);
        fireEvent.click(button);
    });
    expect(save).toHaveBeenCalledOnce();
    await act(async () => pending.resolve(props.recovery));
    view.unmount();
});

it('recovers an unfinished revision title and omitted optional description without inventing a value', async () => {
    const { props } = await setup(),
        document = props.recovery.document;
    if (document.kind !== 'scenario') throw new Error('Wrong draft fixture');
    const { description, ...withoutDescription } = document;
    expect(description).toBe('');
    renderAuthoring(
        <ScenarioEditor
            {...props}
            source={zStaffScenarioPreview.parse({
                ...scenarioBody,
                digest: 'a'.repeat(64),
                withdrawn_at: null,
            })}
            recovery={{ ...props.recovery, document: { ...withoutDescription, title: '' } }}
        />,
    );
    expect(screen.getByRole('heading', { name: 'Next scenario version' })).toBeVisible();
    fireEvent.change(screen.getByLabelText('title'), { target: { value: 'Recovered title' } });
    fireEvent.click(screen.getByRole('button', { name: 'Review scenario publication' }));
    expect(await screen.findByText('Review this exact version before publishing.')).toBeVisible();
});
it('serializes same-tick retained scenario publication retries', async () => {
    const { props } = await setup(),
        document = props.recovery.document;
    if (document.kind !== 'scenario') throw new Error('Wrong draft fixture');
    const body = zStaffScenarioPublishInput.parse({
        ...scenarioBody,
        scenario_id: document.scenario_id,
        slug: document.slug,
        title: document.title,
        release_id: crypto.randomUUID(),
    });
    const frozen = await props.api.freezeAuthoringDraft(props.recovery.draft_id, {
        command: { kind: 'scenario_publish', body },
    });
    vi.spyOn(props.api, 'authoringDraft').mockResolvedValue(frozen);
    const pending = deferred<StaffDraftRecord>(),
        execute = vi.spyOn(props.api, 'executeAuthoringDraft').mockReturnValue(pending.promise);
    const view = renderAuthoring(<ScenarioEditor {...props} recovery={frozen} />),
        button = screen.getByRole('button', { name: 'Retry saved scenario publication' });
    await act(async () => {
        fireEvent.click(button);
        fireEvent.click(button);
    });
    expect(execute).toHaveBeenCalledOnce();
    view.unmount();
});
