import type { ComponentProps } from 'react';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DetailBreadcrumbContext } from '@signalsafe/platform-react/detailBreadcrumbs';
import { zStaffScenarioPreview } from '@signalsafe/learning-core/contracts/authoring/zod';
import type { StaffScenarioPreview } from '@signalsafe/learning-core/contracts/authoring/types';
import { ScenarioRelease } from '../../src/scenarios/ScenarioRelease.js';
import type { ScenarioEditor } from '../../src/scenarios/ScenarioEditor.js';
import type { PortableScenarioGraph } from '../../src/scenarios/PortableScenarioGraph.js';
import { ContentAuthoringCapability } from '../../src/authoring/ContentAuthoringCapability.js';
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
import { scenarioBody, scenarioReceipt } from '../authoring/staffScenarioFixture.js';
import { deferred } from './asyncFixture.js';
vi.mock('../../src/scenarios/ScenarioEditor.js', () => ({
    ScenarioEditor: ({ source, onBack }: ComponentProps<typeof ScenarioEditor>) => (
        <section aria-label="Next scenario editor">
            <span>{source?.release_id}</span>
            <button onClick={onBack}>Leave next scenario editor</button>
        </section>
    ),
}));
vi.mock('../../src/scenarios/PortableScenarioGraph.js', () => ({
    PortableScenarioGraph: ({ value, readOnly }: ComponentProps<typeof PortableScenarioGraph>) => (
        <div aria-label="Published scenario graph" data-readonly={readOnly}>
            {JSON.stringify(value)}
        </div>
    ),
}));
const preview = zStaffScenarioPreview.parse({
    ...scenarioBody,
    description: 'Exact scenario description',
    digest: 'a'.repeat(64),
    withdrawn_at: null,
});
function setup(value: StaffScenarioPreview = preview) {
    const read = vi.fn<ContentClient['scenarios']['preview']>().mockResolvedValue(value);
    return {
        read,
        props: {
            api: contentClientFixture({ scenarios: { preview: read } }),
            releaseId: value.release_id,
            onBack: vi.fn(),
            onFailure: vi.fn(),
        },
    };
}
function navigation(): ContentNavigation {
    return {
        route: { type: 'list', kind: 'scenario' },
        setTitle: vi.fn(),
        changePage: vi.fn(),
        editRelease: vi.fn(),
        previewRelease: vi.fn(),
        savedDraft: vi.fn(),
        allowDeparture: vi.fn(),
        departureAllowed: () => true,
    };
}
describe('exact scenario release lifecycle', () => {
    it('loads immutable publication metadata and graph then returns through the host', async () => {
        const { props, read } = setup();
        renderAuthoring(<ScenarioRelease {...props} />);
        await screen.findByRole('heading', { name: 'Verify sender · Version 1' });
        expect(screen.getByText('Exact scenario description')).toBeVisible();
        expect(screen.getByLabelText('Published scenario graph')).toHaveAttribute(
            'data-readonly',
            'true',
        );
        expect(read).toHaveBeenCalledExactlyOnceWith(preview.release_id, expect.any(AbortSignal));
        fireEvent.click(screen.getByRole('button', { name: 'Back to scenarios' }));
        expect(props.onBack).toHaveBeenCalledOnce();
    });
    it('keeps read access when authoring is unavailable', async () => {
        const { props } = setup();
        renderAuthoring(
            <ContentAuthoringCapability.Provider value={false}>
                <ScenarioRelease {...props} />
            </ContentAuthoringCapability.Provider>,
        );
        await screen.findByRole('heading', { name: 'Verify sender · Version 1' });
        expect(
            screen.queryByRole('button', { name: 'Create next scenario version' }),
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: 'Review scenario withdrawal' }),
        ).not.toBeInTheDocument();
        expect(screen.getByLabelText('Published scenario graph')).toBeVisible();
    });
    it('shows withdrawn status and omits empty descriptions and withdrawal commands', async () => {
        const { props } = setup({
            ...preview,
            description: '',
            withdrawn_at: preview.published_at,
        });
        renderAuthoring(<ScenarioRelease {...props} />);
        await screen.findByText('Withdrawn');
        expect(
            screen.queryByRole('button', { name: 'Review scenario withdrawal' }),
        ).not.toBeInTheDocument();
        expect(screen.queryByText('Exact scenario description')).not.toBeInTheDocument();
    });
    it('reviews and cancels without publishing any command', async () => {
        const { props } = setup();
        renderAuthoring(<ScenarioRelease {...props} />);
        fireEvent.click(await screen.findByRole('button', { name: 'Review scenario withdrawal' }));
        expect(screen.getByRole('button', { name: 'Create next scenario version' })).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: 'Cancel scenario withdrawal' }));
        expect(
            screen.queryByRole('button', { name: 'Confirm scenario withdrawal' }),
        ).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Review scenario withdrawal' })).toBeEnabled();
    });
    it('opens the local next-version editor and returns to the same publication', async () => {
        const { props } = setup();
        renderAuthoring(<ScenarioRelease {...props} />);
        fireEvent.click(
            await screen.findByRole('button', { name: 'Create next scenario version' }),
        );
        expect(screen.getByRole('region', { name: 'Next scenario editor' })).toHaveTextContent(
            preview.release_id,
        );
        fireEvent.click(screen.getByRole('button', { name: 'Leave next scenario editor' }));
        await screen.findByRole('heading', { name: 'Verify sender · Version 1' });
        expect(props.onBack).not.toHaveBeenCalled();
    });
    it('uses an explicitly requested edit view and its host return action', async () => {
        const { props } = setup();
        renderAuthoring(<ScenarioRelease {...props} editing />);
        await screen.findByRole('region', { name: 'Next scenario editor' });
        fireEvent.click(screen.getByRole('button', { name: 'Leave next scenario editor' }));
        expect(props.onBack).toHaveBeenCalledOnce();
    });
    it('routes next-version creation and publication title through the navigation port', async () => {
        const { props } = setup(),
            host = navigation();
        renderAuthoring(
            <StaffContentNavigationContext.Provider value={host}>
                <ScenarioRelease {...props} />
            </StaffContentNavigationContext.Provider>,
        );
        fireEvent.click(
            await screen.findByRole('button', { name: 'Create next scenario version' }),
        );
        expect(host.editRelease).toHaveBeenCalledWith(preview.release_id);
        await waitFor(() => expect(host.setTitle).toHaveBeenCalledWith(preview.title));
        expect(
            screen.queryByRole('region', { name: 'Next scenario editor' }),
        ).not.toBeInTheDocument();
    });
    it('retries a failed exact preview read without substituting another version', async () => {
        const { props, read } = setup();
        const error = new Error('offline');
        read.mockRejectedValueOnce(error);
        renderAuthoring(<ScenarioRelease {...props} />);
        await screen.findByText('The exact scenario release could not be loaded.');
        expect(props.onFailure).toHaveBeenCalledExactlyOnceWith(error);
        fireEvent.click(screen.getByRole('button', { name: 'Retry exact scenario release' }));
        await screen.findByRole('heading', { name: 'Verify sender · Version 1' });
        expect(read.mock.calls.every(([id]) => id === preview.release_id)).toBe(true);
    });
    it.each(['resolve', 'reject'] as const)(
        'ignores a late preview %s after leaving',
        async (outcome) => {
            const { props, read } = setup(),
                pending = deferred<StaffScenarioPreview>();
            read.mockReturnValue(pending.promise);
            const view = renderAuthoring(<ScenarioRelease {...props} />);
            const signal = read.mock.calls[0]?.[1];
            view.unmount();
            await act(async () =>
                outcome === 'resolve'
                    ? pending.resolve(preview)
                    : pending.reject(new Error('aborted')),
            );
            expect(signal?.aborted).toBe(true);
            expect(props.onFailure).not.toHaveBeenCalled();
        },
    );
    it('discards the previous exact version while a new release loads', async () => {
        const first = setup(),
            second = setup({
                ...preview,
                release_id: '00000000-0000-4000-8000-000000000887',
                title: 'Replacement release',
            }),
            pending = deferred<StaffScenarioPreview>();
        const view = renderAuthoring(<ScenarioRelease {...first.props} />);
        await screen.findByRole('heading', { name: 'Verify sender · Version 1' });
        second.read.mockReturnValue(pending.promise);
        view.rerender(<ScenarioRelease {...second.props} />);
        expect(
            screen.queryByRole('heading', { name: 'Verify sender · Version 1' }),
        ).not.toBeInTheDocument();
        await act(async () =>
            pending.resolve({
                ...preview,
                release_id: second.props.releaseId,
                title: 'Replacement release',
            }),
        );
        await screen.findByRole('heading', { name: 'Replacement release · Version 1' });
    });
    it('registers a detail breadcrumb and prevents leaving while an exact withdrawal is pending', async () => {
        const pending = deferred<Response>();
        const native = vi
            .fn<typeof fetch>()
            .mockImplementation(async (url) =>
                String(url).endsWith('/withdraw/') ? pending.promise : json(preview),
            );
        const api = new ContentFixtureClient(withAuthoring(native)),
            onBack = vi.fn();
        type Registry = NonNullable<
            ComponentProps<typeof DetailBreadcrumbContext.Provider>['value']
        >;
        const register = vi.fn<Registry['register']>();
        renderAuthoring(
            <DetailBreadcrumbContext.Provider value={{ path: '/scenarios', register }}>
                <ScenarioRelease
                    api={api}
                    releaseId={preview.release_id}
                    onBack={onBack}
                    onFailure={vi.fn()}
                />
            </DetailBreadcrumbContext.Provider>,
        );
        fireEvent.click(await screen.findByRole('button', { name: 'Review scenario withdrawal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Confirm scenario withdrawal' }));
        await waitFor(() =>
            expect(native.mock.calls.some(([url]) => String(url).endsWith('/withdraw/'))).toBe(
                true,
            ),
        );
        const crumb = register.mock.calls.at(-1)?.[1];
        if (!crumb) throw new Error('Missing active scenario breadcrumb');
        act(() => crumb.onBack());
        expect(onBack).not.toHaveBeenCalled();
        await act(async () =>
            pending.resolve(json({ ...scenarioReceipt(scenarioBody), action: 'withdraw' })),
        );
        await screen.findByText(/Scenario withdrawn/);
        const current = register.mock.calls.at(-1)?.[1];
        if (!current) throw new Error('Missing restored scenario breadcrumb');
        act(() => current.onBack());
        expect(onBack).toHaveBeenCalledOnce();
    });
    it('withdraws only the reviewed release and reloads its immutable status', async () => {
        let withdrawn = false;
        const native = vi.fn<typeof fetch>().mockImplementation(async (url) => {
            if (String(url).endsWith('/withdraw/')) {
                withdrawn = true;
                return json({ ...scenarioReceipt(scenarioBody), action: 'withdraw' });
            }
            return json({ ...preview, withdrawn_at: withdrawn ? preview.published_at : null });
        });
        const onFailure = vi.fn();
        renderAuthoring(
            <ScenarioRelease
                api={new ContentFixtureClient(withAuthoring(native))}
                releaseId={preview.release_id}
                onBack={vi.fn()}
                onFailure={onFailure}
            />,
        );
        fireEvent.click(await screen.findByRole('button', { name: 'Review scenario withdrawal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Confirm scenario withdrawal' }));
        await screen.findByText('Withdrawn');
        expect(screen.getByText(/Scenario withdrawn/)).toBeVisible();
        expect(
            native.mock.calls.filter(([url]) => String(url).endsWith('/withdraw/')),
        ).toHaveLength(1);
        expect(
            native.mock.calls.some(
                ([url]) => String(url) === `/api/scenarios/${preview.release_id}/withdraw/`,
            ),
        ).toBe(true);
        expect(onFailure).not.toHaveBeenCalled();
    });
    it('recovers a lost withdrawal reply without saving a replacement command', async () => {
        let lost = true;
        const native = vi.fn<typeof fetch>().mockImplementation(async (url) => {
            if (String(url).endsWith('/withdraw/')) {
                if (lost) {
                    lost = false;
                    throw new Error('lost reply');
                }
                return json({ ...scenarioReceipt(scenarioBody), action: 'withdraw' });
            }
            return json(preview);
        });
        const failure = vi.fn();
        renderAuthoring(
            <ScenarioRelease
                api={new ContentFixtureClient(withAuthoring(native))}
                releaseId={preview.release_id}
                onBack={vi.fn()}
                onFailure={failure}
            />,
        );
        fireEvent.click(await screen.findByRole('button', { name: 'Review scenario withdrawal' }));
        fireEvent.click(screen.getByRole('button', { name: 'Confirm scenario withdrawal' }));
        await screen.findByText(/Withdrawal is unconfirmed/);
        expect(failure).toHaveBeenCalledOnce();
        expect(
            screen.queryByRole('button', { name: 'Cancel scenario withdrawal' }),
        ).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Retry saved scenario withdrawal' }));
        await screen.findByText(/Scenario withdrawn/);
        expect(
            native.mock.calls.filter(([url]) => String(url).endsWith('/withdraw/')),
        ).toHaveLength(2);
    });
});
