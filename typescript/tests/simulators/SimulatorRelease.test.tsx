import type { ComponentProps } from 'react';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type {
    StaffSimulatorPreview,
    StaffDraftRecord,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { SimulatorRelease } from '../../src/simulators/SimulatorRelease.js';
import type { SimulatorAuthor } from '../../src/simulators/SimulatorAuthor.js';
import type { SimulatorDevicePreview } from '../../src/simulators/SimulatorDevicePreview.js';
import { ContentAuthoringCapability } from '../../src/authoring/ContentAuthoringCapability.js';
import { StaffDetailBreadcrumbContext } from '../../src/authoring/StaffDetailBreadcrumb.js';
import {
    StaffContentNavigationContext,
    type ContentNavigation,
} from '../../src/authoring/StaffContentNavigation.js';
import type { ContentClient } from '../../src/authoring/client.js';
import { contentClientFixture } from '../authoring/contentClientFixture.js';
import { renderAuthoring } from '../authoring/authoringRenderFixture.js';
import { ContentFixtureClient } from '../authoring/ContentFixtureClient.js';
import { withAuthoring } from '../authoring/staffAuthoringServer.js';
import { json } from '../authoring/staffLessonFixture.js';
import {
    templatePreview,
    templateBody,
    templateReceipt,
} from '../authoring/staffTemplateFixture.js';
import { deferred } from '../scenarios/asyncFixture.js';
vi.mock('../../src/simulators/SimulatorAuthor.js', () => ({
    SimulatorAuthor: ({ releaseId, onBack }: ComponentProps<typeof SimulatorAuthor>) => (
        <section aria-label="Next template editor">
            <span>{releaseId}</span>
            <button onClick={onBack}>Return from next template</button>
        </section>
    ),
}));
vi.mock('../../src/simulators/SimulatorDevicePreview.js', () => ({
    SimulatorDevicePreview: ({ content }: ComponentProps<typeof SimulatorDevicePreview>) => (
        <div aria-label="Immutable template preview">{JSON.stringify(content.simulator_json)}</div>
    ),
}));
function setup(value = templatePreview()) {
    const preview = vi.fn<ContentClient['simulators']['preview']>().mockResolvedValue(value),
        api = contentClientFixture();
    return {
        preview,
        props: {
            api: { ...api, simulators: { ...api.simulators, preview } },
            releaseId: value.release_id,
            onBack: vi.fn(),
            onFailure: vi.fn(),
        },
    };
}
function navigation(): ContentNavigation {
    return {
        route: { type: 'list', kind: 'template' },
        setTitle: vi.fn(),
        changePage: vi.fn(),
        editRelease: vi.fn(),
        previewRelease: vi.fn(),
        savedDraft: vi.fn(),
        allowDeparture: vi.fn(),
        departureAllowed: () => true,
    };
}
describe('immutable simulator release management', () => {
    it('loads the selected release and displays immutable metadata and preview', async () => {
        const { props, preview } = setup();
        renderAuthoring(<SimulatorRelease {...props} />);
        await screen.findByRole('heading', { name: 'Verify requests · Version 1' });
        expect(screen.getByText('Published')).toBeVisible();
        expect(screen.getByText('verify-template')).toBeVisible();
        expect(screen.getByLabelText('Immutable template preview')).toHaveTextContent(
            'schema_version',
        );
        expect(preview).toHaveBeenCalledExactlyOnceWith(props.releaseId, expect.any(AbortSignal));
    });
    it('retains preview access without authoring actions', async () => {
        const { props } = setup();
        renderAuthoring(
            <ContentAuthoringCapability.Provider value={false}>
                <SimulatorRelease {...props} />
            </ContentAuthoringCapability.Provider>,
        );
        await screen.findByLabelText('Immutable template preview');
        expect(
            screen.queryByRole('button', { name: 'Create new template version' }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: 'Withdraw simulator release' }),
        ).not.toBeInTheDocument();
    });
    it('keeps withdrawn publications readable without another withdrawal action', async () => {
        const { props } = setup({ ...templatePreview(), withdrawn_at: '2026-02-01T00:00:00Z' });
        renderAuthoring(<SimulatorRelease {...props} />);
        await screen.findByText('Withdrawn');
        expect(
            screen.queryByRole('button', { name: 'Withdraw simulator release' }),
        ).not.toBeInTheDocument();
    });
    it('prevents authoring past the native version maximum', async () => {
        const { props } = setup({ ...templatePreview(), version: 2 ** 31 - 1 });
        renderAuthoring(<SimulatorRelease {...props} />);
        expect(
            await screen.findByRole('button', { name: 'Create new template version' }),
        ).toBeDisabled();
    });
    it('opens a new version from this exact source and reloads the publication on return', async () => {
        const { props, preview } = setup();
        renderAuthoring(<SimulatorRelease {...props} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Create new template version' }));
        expect(screen.getByRole('region', { name: 'Next template editor' })).toHaveTextContent(
            props.releaseId,
        );
        fireEvent.click(screen.getByRole('button', { name: 'Return from next template' }));
        await screen.findByRole('heading', { name: 'Verify requests · Version 1' });
        expect(preview).toHaveBeenCalledTimes(2);
        expect(props.onBack).not.toHaveBeenCalled();
    });
    it('delegates edit navigation and title to the host route instead of mounting a second editor', async () => {
        const { props } = setup(),
            host = navigation(),
            breadcrumb = vi.fn();
        renderAuthoring(
            <StaffContentNavigationContext.Provider value={host}>
                <StaffDetailBreadcrumbContext.Provider value={breadcrumb}>
                    <SimulatorRelease {...props} />
                </StaffDetailBreadcrumbContext.Provider>
            </StaffContentNavigationContext.Provider>,
        );
        fireEvent.click(await screen.findByRole('button', { name: 'Create new template version' }));
        expect(host.editRelease).toHaveBeenCalledWith(props.releaseId);
        await waitFor(() => expect(host.setTitle).toHaveBeenCalledWith('Verify requests'));
        expect(breadcrumb).not.toHaveBeenCalled();
        expect(
            screen.queryByRole('region', { name: 'Next template editor' }),
        ).not.toBeInTheDocument();
    });
    it('registers and removes the legacy detail breadcrumb without a second back button', async () => {
        const { props } = setup();
        type Register = NonNullable<
            ComponentProps<typeof StaffDetailBreadcrumbContext.Provider>['value']
        >;
        const register = vi.fn<Register>();
        const view = renderAuthoring(
            <StaffDetailBreadcrumbContext.Provider value={register}>
                <SimulatorRelease {...props} />
            </StaffDetailBreadcrumbContext.Provider>,
        );
        await waitFor(() =>
            expect(register).toHaveBeenCalledWith(
                expect.objectContaining({
                    label: 'Verify requests · Version 1',
                    path: '/simulators',
                    onBack: props.onBack,
                }),
            ),
        );
        const crumb = register.mock.calls.at(-1)?.[0];
        if (!crumb) throw new Error('Missing template breadcrumb');
        act(() => crumb.onBack());
        expect(props.onBack).toHaveBeenCalledOnce();
        view.unmount();
        expect(register).toHaveBeenLastCalledWith(undefined);
    });
    it('reports an unavailable exact publication without falling back to a different version', async () => {
        const { props, preview } = setup(),
            error = new Error('Unavailable source');
        preview.mockRejectedValue(error);
        renderAuthoring(<SimulatorRelease {...props} />);
        await screen.findByText('The exact simulator release could not be loaded.');
        expect(props.onFailure).toHaveBeenCalledExactlyOnceWith(error);
        expect(screen.queryByLabelText('Immutable template preview')).not.toBeInTheDocument();
    });
    it('does not present an abort as an authoring failure', async () => {
        const { props, preview } = setup();
        preview.mockRejectedValue(new DOMException('Cancelled', 'AbortError'));
        renderAuthoring(<SimulatorRelease {...props} />);
        await act(async () => {});
        expect(props.onFailure).not.toHaveBeenCalled();
        expect(
            screen.queryByText('The exact simulator release could not be loaded.'),
        ).not.toBeInTheDocument();
    });
    it.each(['resolve', 'reject'] as const)(
        'ignores a publication %s after unmount',
        async (outcome) => {
            const { props, preview } = setup(),
                pending = deferred<StaffSimulatorPreview>();
            preview.mockReturnValue(pending.promise);
            const view = renderAuthoring(<SimulatorRelease {...props} />);
            const signal = preview.mock.calls[0]?.[1];
            view.unmount();
            await act(async () =>
                outcome === 'resolve'
                    ? pending.resolve(templatePreview())
                    : pending.reject(new Error('aborted')),
            );
            expect(signal?.aborted).toBe(true);
            expect(props.onFailure).not.toHaveBeenCalled();
        },
    );
    it('removes the previous source while an exact new release is loading', async () => {
        const first = setup(),
            next = {
                ...templatePreview(),
                release_id: '00000000-0000-4000-8000-000000000816',
                name: 'Changed exact release',
            },
            second = setup(next),
            pending = deferred<StaffSimulatorPreview>();
        const view = renderAuthoring(<SimulatorRelease {...first.props} />);
        await screen.findByRole('heading', { name: 'Verify requests · Version 1' });
        second.preview.mockReturnValue(pending.promise);
        view.rerender(<SimulatorRelease {...second.props} />);
        expect(
            screen.queryByRole('heading', { name: 'Verify requests · Version 1' }),
        ).not.toBeInTheDocument();
        await act(async () => pending.resolve(next));
        await screen.findByRole('heading', { name: 'Changed exact release · Version 1' });
    });
    it('disables duplicate and conflicting actions while the retained withdrawal is pending', async () => {
        const { props } = setup(),
            pending = deferred<StaffDraftRecord>();
        const save = vi.fn<ContentClient['saveAuthoringDraft']>().mockReturnValue(pending.promise);
        const api = { ...props.api, saveAuthoringDraft: save };
        const view = renderAuthoring(<SimulatorRelease {...props} api={api} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Withdraw simulator release' }));
        expect(screen.getByRole('button', { name: 'Create new template version' })).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: 'Confirm template withdrawal' }));
        expect(screen.getByRole('button', { name: 'Confirm template withdrawal' })).toBeDisabled();
        expect(save).toHaveBeenCalledOnce();
        view.unmount();
    });
    it('withdraws the exact immutable version and reloads its retained status', async () => {
        const original = templatePreview();
        let withdrawn = false;
        const native = vi.fn<typeof fetch>().mockImplementation(async (url) => {
            if (String(url).endsWith('/withdraw/')) {
                withdrawn = true;
                return json({ ...templateReceipt(templateBody()), action: 'withdraw' });
            }
            return json({ ...original, withdrawn_at: withdrawn ? '2026-02-01T00:00:00Z' : null });
        });
        const api = new ContentFixtureClient(withAuthoring(native)),
            failure = vi.fn(),
            save = vi.spyOn(api, 'saveAuthoringDraft');
        renderAuthoring(
            <SimulatorRelease
                api={api}
                releaseId={original.release_id}
                onBack={vi.fn()}
                onFailure={failure}
            />,
        );
        fireEvent.click(await screen.findByRole('button', { name: 'Withdraw simulator release' }));
        fireEvent.click(screen.getByRole('button', { name: 'Confirm template withdrawal' }));
        await screen.findByText('Withdrawn');
        expect(screen.getByText(/Template withdrawn/)).toBeVisible();
        expect(save).toHaveBeenCalledWith(
            expect.any(String),
            {
                document: {
                    kind: 'template',
                    source_release_id: original.release_id,
                    template_id: original.template_id,
                    name: original.name,
                    content_json_text: JSON.stringify({ version: 1 }),
                },
            },
            undefined,
        );
        expect(
            native.mock.calls.filter(
                ([url]) => String(url) === `/api/simulators/${original.release_id}/withdraw/`,
            ),
        ).toHaveLength(1);
        expect(failure).not.toHaveBeenCalled();
    });
    it('retries the same retained withdrawal after losing an execute response', async () => {
        const original = templatePreview();
        let lost = true;
        const native = vi.fn<typeof fetch>().mockImplementation(async (url) => {
            if (String(url).endsWith('/withdraw/')) {
                if (lost) {
                    lost = false;
                    throw new Error('lost reply');
                }
                return json({ ...templateReceipt(templateBody()), action: 'withdraw' });
            }
            return json(original);
        });
        const api = new ContentFixtureClient(withAuthoring(native)),
            failure = vi.fn(),
            save = vi.spyOn(api, 'saveAuthoringDraft'),
            freeze = vi.spyOn(api, 'freezeAuthoringDraft');
        renderAuthoring(
            <SimulatorRelease
                api={api}
                releaseId={original.release_id}
                onBack={vi.fn()}
                onFailure={failure}
            />,
        );
        fireEvent.click(await screen.findByRole('button', { name: 'Withdraw simulator release' }));
        fireEvent.click(screen.getByRole('button', { name: 'Confirm template withdrawal' }));
        await screen.findByText(/Withdrawal could not be confirmed/);
        expect(failure).toHaveBeenCalledOnce();
        fireEvent.click(screen.getByRole('button', { name: 'Confirm template withdrawal' }));
        await screen.findByText(/Template withdrawn/);
        expect(save).toHaveBeenCalledOnce();
        expect(freeze).toHaveBeenCalledOnce();
        expect(
            native.mock.calls.filter(([url]) => String(url).endsWith('/withdraw/')),
        ).toHaveLength(2);
    });
});
