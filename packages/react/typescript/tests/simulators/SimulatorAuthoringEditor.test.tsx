import type { ComponentProps } from 'react';
import { act, fireEvent, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SimulatorAuthoringEditor } from '../../src/simulators/SimulatorAuthoringEditor.js';
import type { SimulatorContentEditor } from '../../src/simulators/SimulatorContentEditor.js';
import type { SimulatorDevicePreview } from '../../src/simulators/SimulatorDevicePreview.js';
import {
    newTemplateDraft,
    prepareTemplatePublication,
} from '../../src/simulators/templateDraft.js';
import {
    StaffContentNavigationContext,
    type ContentNavigation,
} from '../../src/authoring/StaffContentNavigation.js';
import { ContentFixtureClient } from '../authoring/ContentFixtureClient.js';
import { withAuthoring } from '../authoring/staffAuthoringServer.js';
import { json } from '../authoring/staffLessonFixture.js';
import {
    templateBody,
    templatePreview,
    templateReceipt,
} from '../authoring/staffTemplateFixture.js';
import { renderAuthoring } from '../authoring/authoringRenderFixture.js';
import { zStaffSimulatorPublishInput } from '@signalsafe/learning-core/contracts/authoring/zod';
import type { StaffDraftRecord } from '@signalsafe/learning-core/contracts/authoring/types';
import { deferred } from '../scenarios/asyncFixture.js';
vi.mock('../../src/simulators/SimulatorContentEditor.js', () => ({
    SimulatorContentEditor: (props: ComponentProps<typeof SimulatorContentEditor>) => (
        <section aria-label="Content editor contract" data-view={props.view}>
            {props.propertyHeader}
            {props.pageLibrary && <output>Page library available</output>}
            <textarea
                aria-label="Controlled template JSON"
                value={props.text}
                disabled={props.disabled}
                onChange={(event) => props.onChange(event.target.value)}
            />
            <button
                onClick={() => {
                    props.onValidityChange?.(false);
                    props.onJsonValidityChange?.(false);
                }}
            >
                Report invalid content
            </button>
            <button
                onClick={() => {
                    props.onValidityChange?.(true);
                    props.onJsonValidityChange?.(true);
                }}
            >
                Report valid content
            </button>
            {(['properties', 'json', 'simulator'] as const).map((view) => (
                <button key={view} onClick={() => props.onViewChange?.(view)}>
                    Select {view} view
                </button>
            ))}
        </section>
    ),
}));
vi.mock('../../src/simulators/SimulatorDevicePreview.js', () => ({
    SimulatorDevicePreview: ({ content }: ComponentProps<typeof SimulatorDevicePreview>) => (
        <p>Reviewed payload {JSON.stringify(content.simulator_json)}</p>
    ),
}));
async function setup() {
    const native = vi.fn<typeof fetch>(async (_path, options) =>
            json(
                templateReceipt(
                    zStaffSimulatorPublishInput.parse(JSON.parse(String(options?.body))),
                ),
            ),
        ),
        api = new ContentFixtureClient(withAuthoring(native));
    const document = {
        ...newTemplateDraft(templateBody().device_contract),
        name: 'Reviewed simulation',
        content_json_text: JSON.stringify(templateBody()),
    };
    const record = await api.saveAuthoringDraft(crypto.randomUUID(), { document });
    const props = {
        api,
        deviceContract: templateBody().device_contract,
        recovery: record,
        onBack: vi.fn(),
        onFailure: vi.fn(),
    };
    return { props, native };
}
function review() {
    const form = document.getElementById('staff-template-authoring');
    if (!form) throw new Error('Missing authoring form');
    fireEvent.submit(form);
}
it('keeps editable view choice, cancels a review, and publishes its immutable retained command', async () => {
    const { props, native } = await setup();
    renderAuthoring(<SimulatorAuthoringEditor {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Select json view' }));
    expect(screen.getByRole('region', { name: 'Content editor contract' })).toHaveAttribute(
        'data-view',
        'json',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Select simulator view' }));
    fireEvent.click(screen.getByRole('button', { name: 'Select properties view' }));
    review();
    expect(
        await screen.findByRole('heading', { name: 'Reviewed simulation · Version 1' }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Edit template draft' }));
    expect(screen.getByLabelText('Simulator name')).toHaveValue('Reviewed simulation');
    review();
    fireEvent.click(screen.getByRole('button', { name: 'Publish reviewed template' }));
    expect(await screen.findByText('Simulator publication recorded.')).toBeVisible();
    expect(native).toHaveBeenCalledOnce();
    expect(props.onFailure).not.toHaveBeenCalled();
});
it('retains a failed private save and lets a successful retry leave through host navigation', async () => {
    const { props } = await setup();
    const save = vi
        .spyOn(props.api, 'saveAuthoringDraft')
        .mockRejectedValueOnce(new Error('Unavailable draft store'));
    const host: ContentNavigation = {
        route: { type: 'list', kind: 'template' },
        setTitle: vi.fn(),
        changePage: vi.fn(),
        editRelease: vi.fn(),
        previewRelease: vi.fn(),
        savedDraft: vi.fn(),
        allowDeparture: vi.fn(),
        departureAllowed: () => true,
    };
    renderAuthoring(
        <StaffContentNavigationContext.Provider value={host}>
            <SimulatorAuthoringEditor {...props} />
        </StaffContentNavigationContext.Provider>,
    );
    fireEvent.change(screen.getByLabelText('Simulator name'), {
        target: { value: 'Retained name' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save template draft' }));
    expect(await screen.findByText(/draft could not be saved/)).toBeVisible();
    expect(props.onFailure).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Save template draft' }));
    await screen.findByText('Draft saved. You can reopen it from Simulations.');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(save).toHaveBeenCalledTimes(2);
    expect(host.allowDeparture).toHaveBeenCalledOnce();
    expect(props.onBack).toHaveBeenCalledOnce();
});
it('preserves dirty invalid JSON and explicit departure confirmation', async () => {
    const { props } = await setup();
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    renderAuthoring(<SimulatorAuthoringEditor {...props} original={templatePreview()} />);
    fireEvent.change(screen.getByLabelText('Controlled template JSON'), {
        target: { value: '{unfinished' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Report invalid content' }));
    review();
    expect(
        screen.queryByRole('button', { name: 'Publish reviewed template' }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save template draft' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(confirm).toHaveBeenCalledOnce();
    expect(props.onBack).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(props.onBack).toHaveBeenCalledOnce();
    confirm.mockRestore();
});
it.each(['json', 'dates', 'contract'] as const)(
    'explains %s review errors without freezing an invalid command',
    async (kind) => {
        const { props } = await setup();
        renderAuthoring(
            <SimulatorAuthoringEditor
                {...props}
                deviceContract={kind === 'contract' ? 'obsolete-contract' : props.deviceContract}
            />,
        );
        const body = {
            ...templateBody(),
            simulator_json: {
                entry_point: { app: 'phone', screen: 'history' },
                phone: {
                    calls: [
                        {
                            id: 'call',
                            type: 'received',
                            ...(kind === 'contract' ? { timestamp: '2026-01-01T00:00:00Z' } : {}),
                        },
                    ],
                },
            },
        };
        fireEvent.change(screen.getByLabelText('Controlled template JSON'), {
            target: { value: kind === 'json' ? '{invalid' : JSON.stringify(body) },
        });
        review();
        expect(await screen.findByRole('alert')).toHaveTextContent(
            kind === 'dates'
                ? 'date and time'
                : kind === 'contract'
                  ? 'simulator update'
                  : 'Check the name',
        );
        expect(
            screen.queryByRole('button', { name: 'Publish reviewed template' }),
        ).not.toBeInTheDocument();
    },
);
it('does not save over an already retained withdrawal command', async () => {
    const { props } = await setup();
    const frozen = await props.api.freezeAuthoringDraft(props.recovery.draft_id, {
        command: { kind: 'template_withdraw', release_id: templatePreview().release_id, body: {} },
    });
    const saved = vi.spyOn(props.api, 'saveAuthoringDraft');
    renderAuthoring(<SimulatorAuthoringEditor {...props} recovery={frozen} />);
    fireEvent.click(screen.getByRole('button', { name: 'Save template draft' }));
    expect(saved).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Controlled template JSON')).toBeDisabled();
});
it('serializes same-tick template saves before the busy state renders', async () => {
    const { props } = await setup(),
        pending = deferred<StaffDraftRecord>(),
        save = vi.spyOn(props.api, 'saveAuthoringDraft').mockReturnValue(pending.promise);
    const view = renderAuthoring(<SimulatorAuthoringEditor {...props} />);
    const button = screen.getByRole('button', { name: 'Save template draft' });
    act(() => {
        fireEvent.click(button);
        fireEvent.click(button);
    });
    expect(save).toHaveBeenCalledOnce();
    await act(async () => pending.resolve(props.recovery));
    view.unmount();
});

it('serializes same-tick retained publication retries before busy state renders', async () => {
    const { props } = await setup(),
        document = props.recovery.document;
    if (document.kind !== 'template') throw new Error('Wrong draft fixture');
    const frozen = await props.api.freezeAuthoringDraft(props.recovery.draft_id, {
        command: {
            kind: 'template_publish',
            body: prepareTemplatePublication(document, props.deviceContract),
        },
    });
    vi.spyOn(props.api, 'authoringDraft').mockResolvedValue(frozen);
    const pending = deferred<StaffDraftRecord>(),
        execute = vi.spyOn(props.api, 'executeAuthoringDraft').mockReturnValue(pending.promise);
    const view = renderAuthoring(<SimulatorAuthoringEditor {...props} recovery={frozen} />),
        button = screen.getByRole('button', { name: 'Retry saved simulator publication' });
    await act(async () => {
        fireEvent.click(button);
        fireEvent.click(button);
    });
    expect(execute).toHaveBeenCalledOnce();
    view.unmount();
});

it('passes the host Page library into the existing authoring editor', async () => {
    const { props } = await setup();
    const api = Object.assign(props.api, {
        pageLibrary: {
            pages: vi.fn().mockResolvedValue({ items: [], total: 0 }),
            pinPage: vi.fn(),
        },
    });
    renderAuthoring(<SimulatorAuthoringEditor {...props} api={api} />);
    expect(screen.getByText('Page library available')).toBeInTheDocument();
});
