import type { ComponentProps } from 'react';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { zStaffScenarioPreview } from '@signalsafe/learning-core/contracts/authoring/zod';
import { ScenarioRelease } from '../../src/scenarios/ScenarioRelease.js';
import { SimulatorRelease } from '../../src/simulators/SimulatorRelease.js';
import type { ScenarioEditor } from '../../src/scenarios/ScenarioEditor.js';
import type { SimulatorAuthor } from '../../src/simulators/SimulatorAuthor.js';
import { ContentFixtureClient } from '../authoring/ContentFixtureClient.js';
import { withAuthoring } from '../authoring/staffAuthoringServer.js';
import { json } from '../authoring/staffLessonFixture.js';
import { scenarioBody, scenarioReceipt } from '../authoring/staffScenarioFixture.js';
import {
    templateBody,
    templatePreview,
    templateReceipt,
} from '../authoring/staffTemplateFixture.js';
import { renderAuthoring } from '../authoring/authoringRenderFixture.js';
import { deferred } from './asyncFixture.js';
vi.mock('../../src/scenarios/PortableScenarioGraph.js', () => ({
    PortableScenarioGraph: () => <div>Immutable graph preview</div>,
}));
vi.mock('../../src/simulators/SimulatorDevicePreview.js', () => ({
    SimulatorDevicePreview: () => <div>Immutable device preview</div>,
}));
vi.mock('../../src/scenarios/ScenarioEditor.js', () => ({
    ScenarioEditor: ({ source }: ComponentProps<typeof ScenarioEditor>) => (
        <section aria-label="Scenario revision editor">{source?.release_id}</section>
    ),
}));
vi.mock('../../src/simulators/SimulatorAuthor.js', () => ({
    SimulatorAuthor: ({ releaseId }: ComponentProps<typeof SimulatorAuthor>) => (
        <section aria-label="Simulator revision editor">{releaseId}</section>
    ),
}));
function fixture(kind: 'scenario' | 'template') {
    const firstScenario = zStaffScenarioPreview.parse({
            ...scenarioBody,
            digest: 'a'.repeat(64),
            withdrawn_at: null,
        }),
        firstTemplate = templatePreview();
    const first = kind === 'scenario' ? firstScenario : firstTemplate,
        secondId = '00000000-0000-4000-8000-000000000816',
        second =
            kind === 'scenario'
                ? {
                      ...firstScenario,
                      release_id: secondId,
                      title: 'Replacement scenario',
                      version: 2,
                      digest: 'b'.repeat(64),
                  }
                : {
                      ...firstTemplate,
                      release_id: secondId,
                      name: 'Replacement template',
                      version: 2,
                      digest: 'b'.repeat(64),
                  };
    const pending = deferred<Response>();
    let holdFirst = false,
        withdrawnSecond = false;
    const native = vi.fn<typeof fetch>(async (url, options) => {
        const path = String(url),
            isFirst = path.includes(`/${first.release_id}/`);
        if (options?.method === 'GET')
            return json(
                isFirst
                    ? first
                    : { ...second, withdrawn_at: withdrawnSecond ? '2026-03-01T00:00:00Z' : null },
            );
        if (!path.endsWith('/withdraw/')) throw new Error(`Unexpected native operation ${path}`);
        if (isFirst && holdFirst) return pending.promise;
        if (!isFirst) withdrawnSecond = true;
        return json(receipt(isFirst ? first.release_id : secondId));
    });
    function receipt(id: string) {
        return kind === 'scenario'
            ? {
                  ...scenarioReceipt({
                      ...scenarioBody,
                      release_id: id,
                      version: id === first.release_id ? 1 : 2,
                  }),
                  action: 'withdraw',
              }
            : {
                  ...templateReceipt({
                      ...templateBody(),
                      release_id: id,
                      version: id === first.release_id ? 1 : 2,
                  }),
                  action: 'withdraw',
              };
    }
    const api = new ContentFixtureClient(withAuthoring(native)),
        save = vi.spyOn(api, 'saveAuthoringDraft'),
        freeze = vi.spyOn(api, 'freezeAuthoringDraft'),
        firstFailure = vi.fn(),
        secondFailure = vi.fn(),
        back = vi.fn();
    function content(id: string, onFailure = firstFailure) {
        return kind === 'scenario' ? (
            <ScenarioRelease api={api} releaseId={id} onBack={back} onFailure={onFailure} />
        ) : (
            <SimulatorRelease api={api} releaseId={id} onBack={back} onFailure={onFailure} />
        );
    }
    const view = renderAuthoring(content(first.release_id));
    const review = () =>
        screen.findByRole('button', {
            name: kind === 'scenario' ? 'Review scenario withdrawal' : 'Withdraw simulator release',
        });
    const confirm = () =>
        screen.getByRole('button', {
            name:
                kind === 'scenario' ? 'Confirm scenario withdrawal' : 'Confirm template withdrawal',
        });
    return {
        ...view,
        first,
        secondId,
        pending,
        native,
        api,
        save,
        freeze,
        firstFailure,
        secondFailure,
        receipt,
        content,
        review,
        confirm,
        hold: () => {
            holdFirst = true;
        },
        replace: () => view.rerender(content(secondId, secondFailure)),
        secondHeading:
            kind === 'scenario'
                ? 'Replacement scenario · Version 2'
                : 'Replacement template · Version 2',
    };
}
for (const kind of ['scenario', 'template'] as const) {
    it.each(['resolve', 'reject'] as const)(
        `${kind}: isolates a retained first-release withdrawal %s from its replacement release`,
        async (outcome) => {
            const view = fixture(kind);
            view.hold();
            fireEvent.click(await view.review());
            fireEvent.click(view.confirm());
            await waitFor(() =>
                expect(
                    view.native.mock.calls.some(
                        ([url, options]) =>
                            options?.method === 'POST' &&
                            String(url).endsWith(`/${view.first.release_id}/withdraw/`),
                    ),
                ).toBe(true),
            );
            const identity = view.save.mock.calls[0]?.[0];
            if (!identity) throw new Error('Missing retained first draft');
            expect((await view.api.authoringDraft(identity)).state).toBe('pending');
            view.replace();
            await screen.findByRole('heading', { name: view.secondHeading });
            expect(await view.review()).toBeEnabled();
            expect(
                screen.queryByRole('button', {
                    name:
                        kind === 'scenario'
                            ? 'Retry saved scenario withdrawal'
                            : 'Confirm template withdrawal',
                }),
            ).not.toBeInTheDocument();
            await act(async () =>
                outcome === 'resolve'
                    ? view.pending.resolve(json(view.receipt(view.first.release_id)))
                    : view.pending.reject(new Error('First release write failed')),
            );
            await waitFor(async () =>
                expect((await view.api.authoringDraft(identity)).state).toBe(
                    outcome === 'resolve' ? 'resolved' : 'pending',
                ),
            );
            expect(view.firstFailure).not.toHaveBeenCalled();
            expect(view.secondFailure).not.toHaveBeenCalled();
            expect(screen.getByRole('heading', { name: view.secondHeading })).toBeVisible();
            expect(screen.getByText('Published')).toBeVisible();
            expect(
                screen.queryByText(
                    /withdrawn\.|Withdrawal is unconfirmed|Withdrawal could not be confirmed/,
                ),
            ).not.toBeInTheDocument();
            expect(
                view.native.mock.calls.filter(
                    ([url, options]) =>
                        options?.method === 'GET' && String(url).endsWith(`/${view.secondId}/`),
                ),
            ).toHaveLength(1);
            fireEvent.click(await view.review());
            fireEvent.click(view.confirm());
            await screen.findByText('Withdrawn');
            expect(view.freeze).toHaveBeenCalledTimes(2);
            const next = view.save.mock.calls[1]?.[0];
            if (!next) throw new Error('Missing replacement draft');
            expect(next).not.toBe(identity);
            expect((await view.api.authoringDraft(next)).state).toBe('resolved');
            expect(view.freeze.mock.calls[1]?.[1].command).toMatchObject({
                kind: kind === 'scenario' ? 'scenario_withdraw' : 'template_withdraw',
                release_id: view.secondId,
            });
        },
    );
    it(`${kind}: resets an unconfirmed withdrawal when the exported release identity changes`, async () => {
        const view = fixture(kind);
        fireEvent.click(await view.review());
        expect(view.confirm()).toBeEnabled();
        view.replace();
        await screen.findByRole('heading', { name: view.secondHeading });
        expect(
            screen.queryByRole('button', {
                name:
                    kind === 'scenario'
                        ? 'Confirm scenario withdrawal'
                        : 'Confirm template withdrawal',
            }),
        ).not.toBeInTheDocument();
        expect(await view.review()).toBeEnabled();
        expect(view.save).not.toHaveBeenCalled();
        fireEvent.click(await view.review());
        fireEvent.click(view.confirm());
        await screen.findByText('Withdrawn');
        expect(view.freeze).toHaveBeenCalledOnce();
        expect(view.freeze.mock.calls[0]?.[1].command).toMatchObject({ release_id: view.secondId });
    });
    it(`${kind}: resets a locally opened revision editor when the release identity changes`, async () => {
        const view = fixture(kind);
        fireEvent.click(
            await screen.findByRole('button', {
                name:
                    kind === 'scenario'
                        ? 'Create next scenario version'
                        : 'Create new template version',
            }),
        );
        expect(
            screen.getByRole('region', {
                name:
                    kind === 'scenario' ? 'Scenario revision editor' : 'Simulator revision editor',
            }),
        ).toHaveTextContent(view.first.release_id);
        view.replace();
        await screen.findByRole('heading', { name: view.secondHeading });
        expect(
            screen.queryByRole('region', {
                name:
                    kind === 'scenario' ? 'Scenario revision editor' : 'Simulator revision editor',
            }),
        ).not.toBeInTheDocument();
        expect(
            view.native.mock.calls.filter(([, options]) => options?.method === 'POST'),
        ).toHaveLength(0);
    });
}
