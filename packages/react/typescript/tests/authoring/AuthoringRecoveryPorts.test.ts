// @vitest-environment node
import { expect, it, vi } from 'vitest';
import type {
    StaffDraftRecord,
    StaffDraftSave,
} from '@signalsafe/learning-core/contracts/authoring/types';
import type { ContentClient } from '../../src/authoring/client.js';
import { ContentHttpError } from '../../src/authoring/client.js';
import { sameDraftValue } from '../../src/authoring/sameDraftValue.js';
import { StaffDraftRecovery } from '../../src/authoring/authoringRecovery.js';
import { contentClientFixture } from './contentClientFixture.js';
import { publication, receipt } from './staffCourseFixture.js';
import { templateBody } from './staffTemplateFixture.js';
import { scenarioBody, scenarioReceipt } from './staffScenarioFixture.js';
import { newTemplateDraft } from '../../src/simulators/templateDraft.js';
import { scenarioDraft } from '@signalsafe/learning-core/content/scenarioDraft';
const ID = '00000000-0000-0000-0000-000000000099';
const document: StaffDraftSave['document'] = {
    kind: 'course',
    source_release_id: null,
    course_id: publication.course_id,
    version: '1',
    name: publication.name,
    steps: publication.steps,
};
const editing: StaffDraftRecord = {
    draft_id: ID,
    actor_id: receipt.actor_id,
    state: 'editing',
    document,
    command: null,
    receipt: null,
    created_at: publication.published_at,
    updated_at: publication.published_at,
};
const command = { kind: 'course_publish', body: publication } as const;
const pending: StaffDraftRecord = { ...editing, state: 'pending', command };
const resolved: StaffDraftRecord = { ...pending, state: 'resolved', receipt };
function ports() {
    const read = vi.fn<ContentClient['authoringDraft']>().mockResolvedValue(pending);
    const save = vi.fn<ContentClient['saveAuthoringDraft']>().mockResolvedValue(editing);
    const freeze = vi.fn<ContentClient['freezeAuthoringDraft']>().mockResolvedValue(pending);
    const execute = vi.fn<ContentClient['executeAuthoringDraft']>().mockResolvedValue(resolved);
    return {
        read,
        save,
        freeze,
        execute,
        api: contentClientFixture({
            authoringDraft: read,
            saveAuthoringDraft: save,
            freezeAuthoringDraft: freeze,
            executeAuthoringDraft: execute,
        }),
    };
}
it('preserves one draft identity, validates recoverable UI documents and classifies explicit rejections', () => {
    const api = contentClientFixture();
    const newDraft = new StaffDraftRecovery(api);
    expect(newDraft.identity).toMatch(/^[a-f0-9-]{36}$/);
    expect(newDraft.record).toBeUndefined();
    expect(newDraft.validate(document)).toBe(true);
    expect(newDraft.validate({ ...document, course_id: 'not-a-uuid' })).toBe(false);
    for (const status of [400, 413, 415, 422])
        expect(
            newDraft.isRejected(new ContentHttpError(status, 'invalid_request', 'Rejected')),
        ).toBe(true);
    expect(newDraft.isRejected(new ContentHttpError(403, 'invalid_request', 'Rejected'))).toBe(
        true,
    );
    expect(newDraft.isRejected(new ContentHttpError(400, 'invalid_response', 'Uncertain'))).toBe(
        false,
    );
    expect(newDraft.isRejected(new ContentHttpError(500, 'unavailable', 'Uncertain'))).toBe(false);
    expect(newDraft.isRejected(new TypeError('network'))).toBe(false);
});
it('saves a new draft once and sends the exact reviewed command with the request signal', async () => {
    const p = ports(),
        recovery = new StaffDraftRecovery(p.api),
        signal = new AbortController().signal;
    await expect(recovery.publish(document, command, signal)).resolves.toEqual(resolved);
    expect(p.save).toHaveBeenCalledWith(recovery.identity, { document }, signal);
    expect(p.freeze).toHaveBeenCalledWith(recovery.identity, { command }, signal);
    expect(p.execute).toHaveBeenCalledWith(recovery.identity, {}, signal);
    expect(p.read).not.toHaveBeenCalled();
});
it('recovers a retained pending command without resaving or freezing', async () => {
    const p = ports(),
        recovery = new StaffDraftRecovery(p.api, pending);
    await expect(recovery.publish(document, command)).resolves.toEqual(resolved);
    expect(p.save).not.toHaveBeenCalled();
    expect(p.freeze).not.toHaveBeenCalled();
    expect(p.execute).toHaveBeenCalledOnce();
});
it('reloads after a lost freeze response before deciding whether to execute', async () => {
    const p = ports(),
        recovery = new StaffDraftRecovery(p.api, editing);
    p.freeze.mockRejectedValueOnce(new TypeError('lost freeze'));
    await expect(recovery.publish(document, command)).rejects.toThrow('lost freeze');
    await expect(recovery.publish(document, command)).resolves.toEqual(resolved);
    expect(p.freeze).toHaveBeenCalledOnce();
    expect(p.read).toHaveBeenCalledWith(ID, undefined);
    expect(p.execute).toHaveBeenCalledOnce();
});
it('reads the resolved receipt after a lost execute response without executing again', async () => {
    const p = ports(),
        recovery = new StaffDraftRecovery(p.api, editing);
    p.execute.mockRejectedValueOnce(new TypeError('lost execution'));
    p.read.mockResolvedValue(resolved);
    await expect(recovery.publish(document, command)).rejects.toThrow('lost execution');
    await expect(recovery.publish(document, command)).resolves.toEqual(resolved);
    expect(p.execute).toHaveBeenCalledOnce();
    expect(p.read).toHaveBeenCalledOnce();
});
it.each([{ name: 'Other review' }, { release_id: ID }])(
    'rejects a retained command with a changed %o',
    async (change) => {
        const p = ports(),
            recovery = new StaffDraftRecovery(p.api, {
                ...pending,
                command: { ...command, body: { ...publication, ...change } },
            });
        await expect(recovery.publish(document, command)).rejects.toThrow(
            'retained command differs',
        );
        expect(p.execute).not.toHaveBeenCalled();
    },
);
it('reuses a saved course when retention fills in empty scenario references and omits empty metadata', async () => {
    const p = ports();
    const recovery = new StaffDraftRecovery(p.api, {
        ...editing,
        document: { ...document, baseline_scenario: null, final_scenario: null },
    });
    await recovery.publish({ ...document, description: '', category: '', categories: [] }, command);
    expect(p.save).not.toHaveBeenCalled();
    expect(p.execute).toHaveBeenCalledOnce();
});
it('treats omitted course defaults as the same retained reviewed command', async () => {
    const p = ports(),
        recovery = new StaffDraftRecovery(p.api, resolved);
    await expect(
        recovery.publish(document, {
            ...command,
            body: { ...publication, description: '', category: '', categories: [] },
        }),
    ).resolves.toEqual(resolved);
    expect(p.execute).not.toHaveBeenCalled();
});
it('resaves edited values before freezing while retaining the stable draft identity', async () => {
    const p = ports(),
        changed = { ...document, name: 'Updated review' },
        recovery = new StaffDraftRecovery(p.api, editing);
    p.save.mockResolvedValue({ ...editing, document: changed });
    await recovery.publish(changed, command);
    expect(p.save).toHaveBeenCalledWith(ID, { document: changed }, undefined);
});

it('rejects invalid exact device snapshots before saving or freezing a reviewed template', async () => {
    const p = ports();
    const recovery = new StaffDraftRecovery(p.api);
    const body = templateBody();
    await expect(
        recovery.publish(newTemplateDraft(body.device_contract), {
            kind: 'template_publish',
            body: {
                ...body,
                simulator_json: {
                    entry_point: { app: 'phone', screen: 'contacts' },
                    contacts: [
                        { id: 'duplicate', display_name: 'First contact' },
                        { id: 'duplicate', display_name: 'Second contact' },
                    ],
                },
            },
        }),
    ).rejects.toThrow('Check the device content and exact template references.');
    expect(p.save).not.toHaveBeenCalled();
    expect(p.freeze).not.toHaveBeenCalled();
    expect(p.execute).not.toHaveBeenCalled();
});
it.each([
    {},
    {
        ...scenarioBody.tree_spec,
        nodes: {
            start: {
                prompt: 'Verify',
                choices: [{ id: 'verify', label: 'Verify' }],
                render_hints: { simulator: { key: 'unresolved-source' } },
            },
        },
    },
])(
    'rejects an invalid graph or unresolved stimulus before retaining a publication',
    async (tree_spec) => {
        const p = ports();
        const recovery = new StaffDraftRecovery(p.api);
        await expect(
            recovery.publish(scenarioDraft(), {
                kind: 'scenario_publish',
                body: { ...scenarioBody, tree_spec },
            }),
        ).rejects.toThrow('Check the scenario graph before publication.');
        expect(p.save).not.toHaveBeenCalled();
        expect(p.freeze).not.toHaveBeenCalled();
        expect(p.execute).not.toHaveBeenCalled();
    },
);

it('accepts an already retained scenario receipt without saving or dispatching it again', async () => {
    const document = {
        ...scenarioDraft(),
        scenario_id: scenarioBody.scenario_id,
        slug: scenarioBody.slug,
        title: scenarioBody.title,
        category: scenarioBody.category ?? '',
        categories: scenarioBody.categories ?? [],
        description: scenarioBody.description ?? '',
        difficulty: String(scenarioBody.difficulty),
        version: String(scenarioBody.version),
        tree_spec_json_text: JSON.stringify(scenarioBody.tree_spec),
    };
    const command = { kind: 'scenario_publish', body: scenarioBody } as const;
    const retained: StaffDraftRecord = {
        ...editing,
        document,
        command,
        state: 'resolved',
        receipt: { ...scenarioReceipt(scenarioBody), action: 'publish' },
    };
    const p = ports();
    const recovery = new StaffDraftRecovery(p.api, retained);
    await expect(recovery.publish(document, command)).resolves.toEqual(retained);
    expect(p.save).not.toHaveBeenCalled();
    expect(p.freeze).not.toHaveBeenCalled();
    expect(p.execute).not.toHaveBeenCalled();
});

it('compares only declared scenario defaults and preserves graph edits and absent commands', () => {
    const draft = scenarioDraft();
    const { description: _description, categories: _categories, ...retained } = draft;
    expect(sameDraftValue(retained, { ...draft, description: '', categories: [] })).toBe(true);
    expect(sameDraftValue(retained, { ...draft, tree_spec_json_text: 'changed' })).toBe(false);
    expect(sameDraftValue(null, command)).toBe(false);
});

it('executes a retained scenario when the server materializes empty publication defaults', async () => {
    const document = scenarioDraft();
    const { category: _category, ...body } = scenarioBody;
    const command = { kind: 'scenario_publish', body } as const;
    const retained: StaffDraftRecord = {
        ...editing,
        document,
        state: 'pending',
        command: { ...command, body: { ...body, category: '' } },
    };
    const p = ports();
    const completed: StaffDraftRecord = {
        ...retained,
        state: 'resolved',
        receipt: { ...scenarioReceipt(scenarioBody), action: 'publish' },
    };
    p.execute.mockResolvedValue(completed);
    const recovery = new StaffDraftRecovery(p.api, retained);
    await expect(recovery.publish(document, command)).resolves.toEqual(completed);
    expect(p.execute).toHaveBeenCalledOnce();
    expect(p.save).not.toHaveBeenCalled();
    expect(p.freeze).not.toHaveBeenCalled();
    await expect(
        recovery.publish(document, {
            ...command,
            body: { ...body, title: 'A different scenario' },
        }),
    ).rejects.toThrow('retained command differs');
    expect(p.execute).toHaveBeenCalledOnce();
});
