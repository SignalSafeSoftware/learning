import type { ComponentProps } from 'react';
import type { MarkdownEditor } from '@signalsafe/content-editor-react/MarkdownEditor';
import { act, fireEvent, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { StaffDraftRecord } from '@signalsafe/learning-core/contracts/authoring/types';
import { ScenarioEditor } from '../../src/scenarios/ScenarioEditor.js';
import type { PortableScenarioGraph } from '../../src/scenarios/PortableScenarioGraph.js';
import { ContentFixtureClient } from '../authoring/ContentFixtureClient.js';
import { withAuthoring } from '../authoring/staffAuthoringServer.js';
import { renderAuthoring } from '../authoring/authoringRenderFixture.js';
import { scenarioBody } from '../authoring/staffScenarioFixture.js';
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
        <>
            {props.toolbarActions}
            {props.properties}
        </>
    ),
}));
it.each(['save-first', 'review-first'] as const)(
    'serializes %s against its sibling command before React commits disabled state',
    async (order) => {
        const api = new ContentFixtureClient(withAuthoring(vi.fn<typeof fetch>())),
            record = await api.saveAuthoringDraft(crypto.randomUUID(), {
                document: {
                    ...scenarioDraft(),
                    title: 'Verify sender',
                    slug: 'verify-sender',
                    category: 'security',
                    version: '1',
                    difficulty: '1',
                    tree_spec_json_text: JSON.stringify(scenarioBody.tree_spec),
                },
            }),
            saving = deferred<StaffDraftRecord>(),
            save = vi.spyOn(api, 'saveAuthoringDraft').mockReturnValue(saving.promise);
        const view = renderAuthoring(
            <ScenarioEditor api={api} recovery={record} onBack={vi.fn()} onFailure={vi.fn()} />,
        );
        const saveButton = screen.getByRole('button', { name: 'Save scenario draft' }),
            attachButton = screen.getByRole('button', { name: 'Review scenario publication' });
        act(() => {
            fireEvent.click(order === 'save-first' ? saveButton : attachButton);
            fireEvent.click(order === 'save-first' ? attachButton : saveButton);
        });
        expect(save).toHaveBeenCalledTimes(1);
        expect(screen.queryByText('Exact device stimulus')).not.toBeInTheDocument();
        view.unmount();
    },
);
