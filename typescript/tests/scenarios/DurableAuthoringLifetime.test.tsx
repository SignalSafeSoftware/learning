import { StrictMode, type ComponentProps } from 'react';
import type { MarkdownEditor } from '@signalsafe/content-editor-react/MarkdownEditor';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
    zStaffScenarioPublishInput,
    zStaffSimulatorPublishInput,
} from '@signalsafe/learning-core/contracts/authoring/zod';
import { ScenarioEditor } from '../../src/scenarios/ScenarioEditor.js';
import { ScenarioRelease } from '../../src/scenarios/ScenarioRelease.js';
import { SimulatorAuthoringEditor } from '../../src/simulators/SimulatorAuthoringEditor.js';
import { SimulatorRelease } from '../../src/simulators/SimulatorRelease.js';
import type { SimulatorContentEditor } from '../../src/simulators/SimulatorContentEditor.js';
import type { PortableScenarioGraph } from '../../src/scenarios/PortableScenarioGraph.js';
import { ContentFixtureClient } from '../authoring/ContentFixtureClient.js';
import { withAuthoring } from '../authoring/staffAuthoringServer.js';
import { json } from '../authoring/staffLessonFixture.js';
import { renderAuthoring } from '../authoring/authoringRenderFixture.js';
import { scenarioBody, scenarioReceipt } from '../authoring/staffScenarioFixture.js';
import {
    templateBody,
    templatePreview,
    templateReceipt,
} from '../authoring/staffTemplateFixture.js';
import { scenarioDraft } from '@signalsafe/learning-core/content/scenarioDraft';
import {
    newTemplateDraft,
    prepareTemplatePublication,
} from '../../src/simulators/templateDraft.js';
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
vi.mock('../../src/scenarios/PortableScenarioGraph.js', () => ({
    PortableScenarioGraph: (props: ComponentProps<typeof PortableScenarioGraph>) => (
        <>
            {props.toolbarActions}
            {props.properties}
        </>
    ),
}));
vi.mock('../../src/simulators/SimulatorContentEditor.js', () => ({
    SimulatorContentEditor: (props: ComponentProps<typeof SimulatorContentEditor>) => (
        <>{props.propertyHeader}</>
    ),
}));
vi.mock('../../src/simulators/SimulatorDevicePreview.js', () => ({
    SimulatorDevicePreview: () => null,
}));
const cases = [
    'scenario-save',
    'scenario-review',
    'scenario-publish',
    'template-save',
    'template-publish',
    'scenario-withdraw',
    'template-withdraw',
] as const;
for (const kind of cases)
    it.each(['resolve', 'reject'] as const)(
        `preserves a durable ${kind} %s after StrictMode departure without notifying the departed host`,
        async (outcome) => {
            const native = vi.fn<typeof fetch>(async (url, options) => {
                const path = String(url),
                    scenario = path.includes('/scenarios/');
                if (options?.method === 'GET')
                    return json(
                        scenario
                            ? { ...scenarioBody, digest: 'a'.repeat(64), withdrawn_at: null }
                            : templatePreview(),
                    );
                if (path.endsWith('/withdraw/'))
                    return json(
                        scenario
                            ? { ...scenarioReceipt(scenarioBody), action: 'withdraw' }
                            : { ...templateReceipt(templateBody()), action: 'withdraw' },
                    );
                return json(
                    scenario
                        ? scenarioReceipt(
                              zStaffScenarioPublishInput.parse(JSON.parse(String(options?.body))),
                          )
                        : templateReceipt(
                              zStaffSimulatorPublishInput.parse(JSON.parse(String(options?.body))),
                          ),
                );
            });
            const api = new ContentFixtureClient(withAuthoring(native)),
                isScenario = kind.startsWith('scenario'),
                document = isScenario
                    ? {
                          ...scenarioDraft(),
                          scenario_id: scenarioBody.scenario_id,
                          slug: scenarioBody.slug,
                          title: scenarioBody.title,
                          version: '1',
                          category: 'security',
                          tree_spec_json_text: JSON.stringify(scenarioBody.tree_spec),
                      }
                    : {
                          ...newTemplateDraft(templateBody().device_contract),
                          template_id: templateBody().template_id,
                          name: templateBody().name,
                          content_json_text: JSON.stringify(templateBody()),
                      };
            let recovery = await api.saveAuthoringDraft(crypto.randomUUID(), { document });
            if (kind === 'scenario-publish')
                recovery = await api.freezeAuthoringDraft(recovery.draft_id, {
                    command: { kind: 'scenario_publish', body: scenarioBody },
                });
            if (kind === 'template-publish') {
                if (document.kind !== 'template') throw new Error('Wrong fixture');
                recovery = await api.freezeAuthoringDraft(recovery.draft_id, {
                    command: {
                        kind: 'template_publish',
                        body: prepareTemplatePublication(document, templateBody().device_contract),
                    },
                });
            }
            const barrier = deferred<void>(),
                failure = vi.fn();
            const originalSave = api.saveAuthoringDraft.bind(api),
                originalExecute = api.executeAuthoringDraft.bind(api);
            const save = vi.spyOn(api, 'saveAuthoringDraft').mockImplementation(async (...args) => {
                await barrier.promise;
                return originalSave(...args);
            });
            const execute = vi
                .spyOn(api, 'executeAuthoringDraft')
                .mockImplementation(async (...args) => {
                    if (kind.endsWith('publish')) await barrier.promise;
                    return originalExecute(...args);
                });
            const content =
                kind === 'scenario-withdraw' ? (
                    <ScenarioRelease
                        api={api}
                        releaseId={scenarioBody.release_id}
                        onBack={vi.fn()}
                        onFailure={failure}
                    />
                ) : kind === 'template-withdraw' ? (
                    <SimulatorRelease
                        api={api}
                        releaseId={templatePreview().release_id}
                        onBack={vi.fn()}
                        onFailure={failure}
                    />
                ) : isScenario ? (
                    <ScenarioEditor
                        api={api}
                        recovery={recovery}
                        onBack={vi.fn()}
                        onFailure={failure}
                    />
                ) : (
                    <SimulatorAuthoringEditor
                        api={api}
                        recovery={recovery}
                        deviceContract={templatePreview().device_contract}
                        onBack={vi.fn()}
                        onFailure={failure}
                    />
                );
            const view = renderAuthoring(<StrictMode>{content}</StrictMode>);
            if (kind === 'scenario-save')
                fireEvent.click(screen.getByRole('button', { name: 'Save scenario draft' }));
            else if (kind === 'scenario-review')
                fireEvent.click(
                    screen.getByRole('button', { name: 'Review scenario publication' }),
                );
            else if (kind === 'scenario-publish')
                fireEvent.click(
                    screen.getByRole('button', { name: 'Retry saved scenario publication' }),
                );
            else if (kind === 'template-save')
                fireEvent.click(screen.getByRole('button', { name: 'Save template draft' }));
            else if (kind === 'template-publish')
                fireEvent.click(
                    screen.getByRole('button', { name: 'Retry saved simulator publication' }),
                );
            else if (kind === 'scenario-withdraw') {
                fireEvent.click(
                    await screen.findByRole('button', { name: 'Review scenario withdrawal' }),
                );
                fireEvent.click(
                    screen.getByRole('button', { name: 'Confirm scenario withdrawal' }),
                );
            } else {
                fireEvent.click(
                    await screen.findByRole('button', { name: 'Withdraw simulator release' }),
                );
                fireEvent.click(
                    screen.getByRole('button', { name: 'Confirm template withdrawal' }),
                );
            }
            const command = kind.endsWith('publish') ? execute : save;
            expect(command).toHaveBeenCalledOnce();
            view.unmount();
            await act(async () =>
                outcome === 'resolve'
                    ? barrier.resolve(undefined)
                    : barrier.reject(new Error('Late durable write failure')),
            );
            if (outcome === 'resolve') {
                const identity = save.mock.calls[0]?.[0] ?? recovery.draft_id;
                await waitFor(async () =>
                    expect((await api.authoringDraft(identity)).state).toBe(
                        kind.endsWith('withdraw') || kind.endsWith('publish')
                            ? 'resolved'
                            : 'editing',
                    ),
                );
                if (kind.endsWith('withdraw') || kind.endsWith('publish'))
                    expect(
                        native.mock.calls.filter(([, options]) => options?.method !== 'GET'),
                    ).toHaveLength(1);
            }
            expect(failure).not.toHaveBeenCalled();
        },
    );
