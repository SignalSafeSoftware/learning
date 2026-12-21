import { renderAuthoring as render } from './authoringRenderFixture.js';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SimulatorAuthoringEditor } from '../../src/simulators/SimulatorAuthoringEditor.js';
import { ContentFixtureClient as StaffClient } from './ContentFixtureClient.js';
import { withAuthoring } from './staffAuthoringServer.js';
import { json } from './staffLessonFixture.js';
import { templateBody, templateReceipt } from './staffTemplateFixture.js';
import { zStaffSimulatorPublishInput } from '@signalsafe/learning-core/contracts/authoring/zod';
import type { StaffDraftRecord } from '@signalsafe/learning-core/contracts/authoring/types';

vi.mock('../../src/simulators/preview/SimulatorPreviewDevice.js', () => ({
    SimulatorPreviewDevice: () => <div aria-label="Shared simulator preview" />,
}));
function document() {
    return {
        kind: 'template',
        source_release_id: null,
        template_id: templateBody().template_id,
        name: 'Saved template',
        content_json_text: '{unfinished',
    } satisfies StaffDraftRecord['document'];
}
it('saves unfinished text and reopens it without browser storage', async () => {
    const fetcher = withAuthoring(async () => {
        throw new Error('Unexpected native request');
    });
    const api = new StaffClient(fetcher);
    const record = await api.saveAuthoringDraft(crypto.randomUUID(), {
        document: document(),
    });
    render(
        <SimulatorAuthoringEditor
            api={api}
            deviceContract={templateBody().device_contract}
            recovery={record}
            onBack={vi.fn()}
            onFailure={vi.fn()}
        />,
    );
    expect(screen.getByRole('button', { name: 'Save template draft' }).parentElement).toBe(
        screen.getByRole('button', { name: 'Cancel' }).parentElement,
    );
    expect(screen.getByLabelText('Template content JSON')).toHaveValue('{unfinished');
    fireEvent.change(screen.getByLabelText('Template content JSON'), {
        target: { value: '{still unfinished' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save template draft' }));
    await screen.findByText('Draft saved. You can reopen it from Simulations.');
    expect((await api.authoringDraft(record.draft_id)).document).toMatchObject({
        content_json_text: '{still unfinished',
    });
});
it('retains original command identities after an uncertain publication response', async () => {
    const commands: ReturnType<typeof templateBody>[] = [];
    let lose = true;
    const native = vi.fn<typeof fetch>(async (_path, options) => {
        const body = zStaffSimulatorPublishInput.parse(JSON.parse(String(options?.body)));
        commands.push(body);
        if (lose) {
            lose = false;
            throw new Error('Synthetic response loss');
        }
        return json(templateReceipt(body));
    });
    const body = templateBody();
    const record: StaffDraftRecord = {
        draft_id: crypto.randomUUID(),
        actor_id: '43001',

        state: 'pending',
        document: document(),
        command: { kind: 'template_publish', body },
        receipt: null,
        created_at: body.published_at,
        updated_at: body.published_at,
    };
    const api = new StaffClient(withAuthoring(native));
    // Seed the synthetic recovery store through its real transport flow.
    await api.saveAuthoringDraft(record.draft_id, { document: document() });
    const frozen = await api.freezeAuthoringDraft(record.draft_id, {
        command: { kind: 'template_publish', body },
    });
    const onFailure = vi.fn();
    render(
        <SimulatorAuthoringEditor
            api={api}
            deviceContract={body.device_contract}
            recovery={frozen}
            onBack={vi.fn()}
            onFailure={onFailure}
        />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry saved simulator publication' }));
    await waitFor(() => expect(onFailure).toHaveBeenCalledOnce());
    fireEvent.click(screen.getByRole('button', { name: 'Retry saved simulator publication' }));
    await screen.findByText('Simulator publication recorded.');
    expect(commands).toHaveLength(2);
    expect(commands[0]).toEqual(commands[1]);
    expect(screen.queryByRole('button', { name: 'Edit template draft' })).not.toBeInTheDocument();
});

it('keeps structured edits, JSON and preview on the same simulator draft', async () => {
    const api = new StaffClient(
        withAuthoring(async () => {
            throw new Error('Unexpected publication');
        }),
    );
    render(
        <SimulatorAuthoringEditor
            api={api}
            deviceContract={templateBody().device_contract}
            onBack={vi.fn()}
            onFailure={vi.fn()}
        />,
    );
    fireEvent.change(screen.getByLabelText('Simulator name'), {
        target: { value: 'Authored simulator' },
    });
    fireEvent.change(screen.getByLabelText('Key'), { target: { value: 'authored-simulator' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Preview' }));
    expect(screen.getByLabelText('Shared simulator preview')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Email' }));
    fireEvent.click(screen.getByRole('tab', { name: 'JSON' }));
    fireEvent.change(screen.getByLabelText('Simulator content JSON'), {
        target: {
            value: '{"messages":[{"id":"mail","subject":"Initial subject","from":"sender@example.test","folder_id":"inbox","date_at":"2026-11-08T15:00:00Z"}]}',
        },
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Preview' }));
    expect(screen.queryByLabelText('New field')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Subject value type')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('treeitem', { name: 'Initial subject' }));
    fireEvent.change(screen.getByLabelText('Subject'), { target: { value: 'Retained subject' } });
    fireEvent.click(screen.getByRole('tab', { name: 'JSON' }));
    const text = screen.getByLabelText('Simulator content JSON');
    if (!(text instanceof HTMLTextAreaElement)) throw new Error('Missing JSON editor');
    expect(JSON.parse(text.value).messages[0].subject).toBe('Retained subject');
    fireEvent.click(screen.getByRole('tab', { name: 'Properties' }));
    expect(screen.getByLabelText('Key')).toHaveValue('authored-simulator');
    fireEvent.click(screen.getByRole('button', { name: 'Save template draft' }));
    await screen.findByText('Draft saved. You can reopen it from Simulations.');
});

it('requires the current backend contract before freezing new unified Calls', async () => {
    const { prepareTemplatePublication, newTemplateDraft } =
        await import('../../src/simulators/templateDraft.js');
    const source = templateBody();
    const draft = {
        ...newTemplateDraft(source.device_contract),
        name: 'Call draft',
        content_json_text: JSON.stringify({
            ...source,
            simulator_json: {
                entry_point: { app: 'phone', screen: 'history' },
                phone: {
                    calls: [{ id: 'call', type: 'received', timestamp: '2026-11-09T12:00:00Z' }],
                },
            },
        }),
    };
    expect(() =>
        prepareTemplatePublication(
            draft,
            '9d0550020cf0318f4f098cdf56ae655436d573a622bda4ceeeb596afdd4d0bda',
        ),
    ).toThrow(/simulator update/);
    expect(prepareTemplatePublication(draft, source.device_contract).simulator_json).toMatchObject({
        phone: { calls: [{ type: 'received' }] },
    });
});

it('canonicalizes legacy calls in the main device and variants without mutating the draft', async () => {
    const { prepareTemplatePublication, newTemplateDraft } =
        await import('../../src/simulators/templateDraft.js');
    const source = templateBody();
    const device = {
        schema_version: 1,
        entry_point: { app: 'phone', screen: 'history' },
        phone: {
            history: [
                {
                    id: 'legacy',
                    name: 'Caller',
                    direction: 'in',
                    timestamp: '2026-11-09T12:00:00Z',
                },
            ],
        },
    };
    const content = {
        ...source,
        simulator_json: device,
        variants: [
            {
                variant_id: crypto.randomUUID(),
                key: 'phone-variant',
                difficulty: 'easy',
                weight: 1,
                content_json: {},
                simulator_json: device,
            },
        ],
    };
    const draft = {
        ...newTemplateDraft(source.device_contract),
        name: 'Migrated calls',
        content_json_text: JSON.stringify(content),
    };
    const publication = prepareTemplatePublication(draft, source.device_contract);
    expect(publication.simulator_json).toMatchObject({
        phone: { calls: [{ id: 'legacy', type: 'received' }] },
    });
    expect(publication.variants[0]?.simulator_json).toMatchObject({
        phone: { calls: [{ id: 'legacy', type: 'received' }] },
    });
    expect(publication.simulator_json).not.toHaveProperty('phone.calls.0.duration_seconds');
    expect(publication.simulator_json).not.toHaveProperty('phone.history');
    expect(publication.variants[0]?.simulator_json).not.toHaveProperty('phone.history');
    expect(JSON.parse(draft.content_json_text)).toEqual(content);
});

it('rejects undated calls and variant calls before preparing a new publication', async () => {
    const { prepareTemplatePublication, newTemplateDraft } =
        await import('../../src/simulators/templateDraft.js');
    const source = templateBody();
    const device = {
        schema_version: 1,
        entry_point: { app: 'phone', screen: 'history' },
        phone: { calls: [{ id: 'call', type: 'received' }] },
    };
    const draft = (content: unknown) => ({
        ...newTemplateDraft(source.device_contract),
        name: 'Required dates',
        content_json_text: JSON.stringify(content),
    });
    expect(() => prepareTemplatePublication(draft({ ...source, simulator_json: device }))).toThrow(
        /date and time/,
    );
    expect(() =>
        prepareTemplatePublication(
            draft({
                ...source,
                variants: [
                    {
                        variant_id: crypto.randomUUID(),
                        key: 'undated',
                        difficulty: 'easy',
                        weight: 1,
                        content_json: {},
                        simulator_json: device,
                    },
                ],
            }),
        ),
    ).toThrow(/date and time/);
});
