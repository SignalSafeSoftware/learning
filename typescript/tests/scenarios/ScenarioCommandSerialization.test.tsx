import type { ComponentProps } from 'react';
import type { MarkdownEditor } from '@signalsafe/content-editor-react/MarkdownEditor';
import { act, fireEvent, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type {
    StaffDraftRecord,
    StaffSimulatorPreview,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { ScenarioEditor } from '../../src/scenarios/ScenarioEditor.js';
import type { PortableScenarioGraph } from '../../src/scenarios/PortableScenarioGraph.js';
import { ContentFixtureClient } from '../authoring/ContentFixtureClient.js';
import { withAuthoring } from '../authoring/staffAuthoringServer.js';
import { renderAuthoring } from '../authoring/authoringRenderFixture.js';
import { templatePreview } from '../authoring/staffTemplateFixture.js';
import { scenarioDraft } from '@signalsafe/learning-core/content/scenarioDraft';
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
        <>{props.properties}</>
    ),
}));
it.each(['save-first', 'attachment-first'] as const)(
    'serializes %s against its sibling command before React commits disabled state',
    async (order) => {
        const api = new ContentFixtureClient(withAuthoring(vi.fn<typeof fetch>())),
            record = await api.saveAuthoringDraft(crypto.randomUUID(), {
                document: scenarioDraft(),
            }),
            saving = deferred<StaffDraftRecord>(),
            attaching = deferred<StaffSimulatorPreview>(),
            save = vi.spyOn(api, 'saveAuthoringDraft').mockReturnValue(saving.promise),
            preview = vi.spyOn(api.simulators, 'preview').mockReturnValue(attaching.promise);
        const view = renderAuthoring(
            <ScenarioEditor api={api} recovery={record} onBack={vi.fn()} onFailure={vi.fn()} />,
        );
        fireEvent.change(screen.getByLabelText('Stimulus node ID'), { target: { value: 'start' } });
        fireEvent.change(screen.getByLabelText('Published simulator release ID'), {
            target: { value: templatePreview().release_id },
        });
        const saveButton = screen.getByRole('button', { name: 'Save scenario draft' }),
            attachButton = screen.getByRole('button', { name: 'Attach exact device snapshot' });
        act(() => {
            fireEvent.click(order === 'save-first' ? saveButton : attachButton);
            fireEvent.click(order === 'save-first' ? attachButton : saveButton);
        });
        expect(save).toHaveBeenCalledTimes(order === 'save-first' ? 1 : 0);
        expect(preview).toHaveBeenCalledTimes(order === 'attachment-first' ? 1 : 0);
        view.unmount();
    },
);
