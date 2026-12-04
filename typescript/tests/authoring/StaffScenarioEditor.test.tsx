import { renderAuthoring as render } from './authoringRenderFixture.js';
vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({
    MarkdownEditor: ({
        label,
        markdown,
        disabled,
        onChange,
    }: {
        label: string;
        markdown: string;
        disabled?: boolean;
        onChange: (value: string) => void;
    }) => (
        <textarea
            aria-label={label}
            value={markdown}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
        />
    ),
}));
vi.mock('../../src/authoring/CategoriesSelect.js', () => ({
    CategoriesSelect: ({
        value,
        onChange,
    }: {
        value: readonly string[];
        onChange: (value: string[]) => void;
    }) => (
        <select
            aria-label="Categories"
            multiple
            value={value}
            onChange={(event) =>
                onChange(Array.from(event.target.selectedOptions, (option) => option.value))
            }
        >
            <option value="">Select a category</option>
            <option value="security">Security</option>
            <option value="verification">Verification</option>
        </select>
    ),
}));
import { advanceEditorWizard } from './editorWizardTest.js';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ScenarioEditor } from '../../src/scenarios/ScenarioEditor.js';
import { ContentFixtureClient as StaffClient } from './ContentFixtureClient.js';
import { withAuthoring } from './staffAuthoringServer.js';
import { json } from './staffCourseFixture.js';
import { scenarioBody, scenarioReceipt } from './staffScenarioFixture.js';
import { zStaffScenarioPublishInput } from '@signalsafe/learning-core/contracts/authoring/zod';

vi.mock('@signalsafe/tree-spec-editor', async (original) => ({
    ...(await original<typeof import('@signalsafe/tree-spec-editor')>()),
    default: () => <div aria-label="Package graph canvas" />,
    EdgesPanel: () => null,
}));
it('reopens an unfinished private scenario draft without browser storage', async () => {
    const api = new StaffClient(
        withAuthoring(async () => {
            throw new Error('Unexpected publication');
        }),
    );
    const record = await api.saveAuthoringDraft(crypto.randomUUID(), {
        document: {
            kind: 'scenario',
            source_release_id: null,
            scenario_id: scenarioBody.scenario_id,
            slug: '',
            title: 'Unfinished scenario',
            category: 'security',
            difficulty: '',
            version: '',
            tree_spec_json_text: '{ unfinished',
        },
    });
    const failure = vi.fn();
    render(<ScenarioEditor api={api} recovery={record} onBack={vi.fn()} onFailure={failure} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit graph' }));
    fireEvent.click(await screen.findByRole('tab', { name: 'Source' }));
    expect(screen.getByLabelText('TreeSpec JSON')).toHaveValue('{ unfinished');
    const save = screen.getByRole('button', { name: 'Save scenario draft' });
    expect(save.parentElement).toBe(screen.getByRole('button', { name: 'Cancel' }).parentElement);
    expect(screen.queryByRole('button', { name: 'Back to scenarios' })).not.toBeInTheDocument();
    fireEvent.click(save);
    expect(await screen.findByText('Private scenario draft saved.')).toBeInTheDocument();
    expect(failure).not.toHaveBeenCalled();
});
it('retries the exact frozen scenario after an uncertain publication response', async () => {
    const calls: string[] = [];
    const commits = new Map<string, ReturnType<typeof scenarioReceipt>>();
    let lost = true;
    const fetcher = withAuthoring(async (_url, options) => {
        const body = zStaffScenarioPublishInput.parse(JSON.parse(String(options?.body)));
        calls.push(JSON.stringify(body));
        const receipt =
            commits.get('00000000-0000-0000-0000-000000000099') ?? scenarioReceipt(body);
        commits.set('00000000-0000-0000-0000-000000000099', receipt);
        if (lost) {
            lost = false;
            throw new TypeError('Lost response');
        }
        return json(receipt);
    });
    const api = new StaffClient(fetcher),
        failure = vi.fn();
    render(<ScenarioEditor api={api} onBack={vi.fn()} onFailure={failure} />);
    fireEvent.change(await screen.findByLabelText('Categories'), { target: { value: 'security' } });
    fireEvent.change(await screen.findByLabelText('slug'), { target: { value: 'verify-sender' } });
    fireEvent.change(await screen.findByLabelText('title'), { target: { value: 'Verify sender' } });
    advanceEditorWizard();
    fireEvent.click(screen.getByRole('button', { name: 'Review scenario publication' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Confirm scenario publication' }));
    expect(await screen.findByText(/Publication is unconfirmed/)).toBeInTheDocument();
    expect(screen.getByLabelText('title')).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry saved scenario publication' }));
    expect(await screen.findByText(/Scenario published/)).toBeInTheDocument();
    expect(commits.size).toBe(1);
    expect(calls).toHaveLength(2);
    expect(calls[0]).toBe(calls[1]);
});

it('saves graph-authored changes in the existing private draft', async () => {
    const api = new StaffClient(
        withAuthoring(async () => {
            throw new Error('Unexpected publication');
        }),
    );
    const save = vi.spyOn(api, 'saveAuthoringDraft');
    render(<ScenarioEditor api={api} onBack={vi.fn()} onFailure={vi.fn()} />);
    fireEvent.change(await screen.findByLabelText('title'), {
        target: { value: 'Shared draft title' },
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Edit graph' }));
    expect(await screen.findByRole('tab', { name: 'Canvas' })).toHaveAttribute(
        'aria-selected',
        'true',
    );
    expect(
        within(screen.getByRole('tablist', { name: 'Scenario content views' }))
            .getAllByRole('tab')
            .map((tab) => tab.textContent),
    ).toEqual(['Canvas', 'Settings', 'Source']);
    fireEvent.click(await screen.findByTitle('start'));
    fireEvent.change(screen.getByRole('textbox', { name: 'Display' }), {
        target: { value: 'Graph-authored prompt' },
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    expect(screen.queryByLabelText('title')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save scenario draft' }));
    await screen.findByText('Private scenario draft saved.');
    const document = save.mock.calls[0]?.[1].document;
    expect(document?.kind).toBe('scenario');
    if (document?.kind !== 'scenario') throw new Error('Missing saved scenario');
    expect(document.title).toBe('Shared draft title');
    expect(JSON.parse(document.tree_spec_json_text).nodes.start.prompt).toBe(
        'Graph-authored prompt',
    );
});

it('does not treat graph initialization as an edit but protects property changes', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const back = vi.fn();
    const api = new StaffClient(
        withAuthoring(async () => {
            throw new Error('Unexpected request');
        }),
    );
    const view = await act(async () =>
        render(<ScenarioEditor api={api} onBack={back} onFailure={vi.fn()} />),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit graph' }));
    await screen.findByRole('region', { name: 'Scenario graph editor' });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(back).toHaveBeenCalledOnce();
    expect(confirm).not.toHaveBeenCalled();
    view.unmount();
    await act(async () => render(<ScenarioEditor api={api} onBack={back} onFailure={vi.fn()} />));
    fireEvent.change(screen.getByLabelText('title'), { target: { value: 'Changed title' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(confirm).toHaveBeenCalledWith('Leave without saving your scenario changes?');
    expect(back).toHaveBeenCalledOnce();
    confirm.mockRestore();
});

it('saves and reopens multiple scenario categories', async () => {
    const api = new StaffClient(
        withAuthoring(async () => {
            throw new Error('Unexpected publication');
        }),
    );
    const saved = vi.spyOn(api, 'saveAuthoringDraft');
    const view = render(<ScenarioEditor api={api} onBack={vi.fn()} onFailure={vi.fn()} />);
    const select = await screen.findByLabelText('Categories');
    if (!(select instanceof HTMLSelectElement)) throw new Error('Expected categories select');
    for (const option of select.options)
        option.selected = ['security', 'verification'].includes(option.value);
    fireEvent.change(select);
    fireEvent.change(screen.getByLabelText('Description'), {
        target: { value: '## Scenario\n\nPractice **verification**.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save scenario draft' }));
    await screen.findByText('Private scenario draft saved.');
    expect(saved.mock.calls[0]?.[1].document).toMatchObject({
        categories: ['security', 'verification'],
        category: '',
        description: '## Scenario\n\nPractice **verification**.',
    });
    const record = await saved.mock.results[0]?.value;
    view.unmount();
    render(<ScenarioEditor api={api} recovery={record} onBack={vi.fn()} onFailure={vi.fn()} />);
    expect(await screen.findByLabelText('Categories')).toHaveValue(['security', 'verification']);
    expect(screen.getByLabelText('Description')).toHaveValue(
        '## Scenario\n\nPractice **verification**.',
    );
});
