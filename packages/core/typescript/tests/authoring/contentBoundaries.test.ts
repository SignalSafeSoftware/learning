import { describe, expect, it } from 'vitest';
import { portableTemplateJson } from '../../src/content/portableJson.js';
import {
    validCategorySnapshots,
    matchesLessonSnapshot,
} from '../../src/content/categorySnapshots.js';
import { contentCategories } from '../../src/content/categories.js';
import { scenarioDraft, scenarioDraftJson } from '../../src/content/scenarioDraft.js';
import { parseScenarioGraph, parseScenarioDraftGraph } from '../../src/content/scenarioGraph.js';
import {
    validScenarioSpec,
    validScenarioPublicationSpec,
} from '../../src/content/scenarioSnapshot.js';
import { validScenarioStimuli } from '../../src/content/scenarioStimuli.js';
import type { StaffScenarioPreview } from '../../src/contracts/authoring/types.gen.js';
import { SIMULATOR_DEVICE_SCHEMA_SHA256 } from '../../src/content/deviceContract.js';
function graph() {
    return {
        start_node: 's',
        nodes: { s: { prompt: 'Verify', choices: [{ id: 'v', label: 'Verify' }] } },
        transitions: [{ from: ['s', 'v'], to: 'END', outcome: 'safe' }],
    };
}
const stimulus = {
    snapshot_format: 'scenario-template-v1',
    template_release_id: '00000000-0000-4000-8000-000000000001',
    template_id: '00000000-0000-4000-8000-000000000002',
    version: 1,
    digest: 'a'.repeat(64),
    variant_key: null,
    channel: 'email',
    device_contract: SIMULATOR_DEVICE_SCHEMA_SHA256,
    payload: { entry_point: { app: 'home', screen: 'home' } },
};
describe('portable content envelopes', () => {
    it.each([
        undefined,
        () => true,
        Symbol('x'),
        1n,
        new Date(),
        new Map(),
        { [Symbol('hidden')]: true },
        [undefined],
    ])('rejects non-JSON runtime values %s', (value) =>
        expect(portableTemplateJson(value)).toBe(false),
    );
    it('accepts native scalar values and plain null-prototype objects', () => {
        expect(portableTemplateJson({ values: [null, true, false, 2.5, 'safe'] })).toBe(true);
        const value = { key: 'safe' };
        Object.setPrototypeOf(value, null);
        expect(portableTemplateJson(value)).toBe(true);
    });
    it('bounds traversal depth, node counts and cycles without recursive stack overflow', () => {
        let deep: unknown = null;
        for (let i = 0; i < 38; i++) deep = { child: deep };
        expect(portableTemplateJson(deep)).toBe(false);
        expect(portableTemplateJson(Array.from({ length: 100099 }, () => null))).toBe(true);
        expect(portableTemplateJson(Array.from({ length: 100100 }, () => null))).toBe(false);
        const cycle: unknown[] = [];
        cycle.push(cycle);
        expect(portableTemplateJson(cycle)).toBe(false);
    });
    it('copies category selections and correlates all exact lesson snapshot identities', () => {
        const categories = ['security', 'verification'];
        expect(contentCategories({ categories })).toEqual(categories);
        expect(contentCategories({ categories })).not.toBe(categories);
        expect(contentCategories({ category: 'legacy' })).toEqual(['legacy']);
        expect(contentCategories({})).toEqual([]);
        const topic = { source_id: '9223372036854775807', key: 'verify', name: 'Verify' };
        expect(validCategorySnapshots([topic])).toBe(true);
        for (const rows of [
            [topic, topic],
            [topic, { ...topic, source_id: '2' }],
            [{ ...topic, key: ' ' }],
            [{ ...topic, name: ' ' }],
        ])
            expect(validCategorySnapshots(rows)).toBe(false);
        const snapshot = {
            release_id: 'release',
            lesson_id: 'lesson',
            version: 1,
            digest: 'a'.repeat(64),
        };
        expect(matchesLessonSnapshot(snapshot, { ...snapshot })).toBe(true);
        for (const patch of [
            { release_id: 'other' },
            { lesson_id: 'other' },
            { version: 2 },
            { digest: 'b'.repeat(64) },
        ])
            expect(matchesLessonSnapshot(snapshot, { ...snapshot, ...patch })).toBe(false);
    });
});
describe('scenario authoring boundaries', () => {
    it('allocates a fresh editable default and clones every exact source field', () => {
        const fresh = scenarioDraft();
        expect(fresh.source_release_id).toBeNull();
        expect(validScenarioSpec(scenarioDraftJson(fresh.tree_spec_json_text))).toBe(true);
        const preview = {
            release_id: stimulus.template_release_id,
            scenario_id: stimulus.template_id,
            slug: 'verify',
            title: 'Verify',
            category: 'legacy',
            categories: ['security'],
            description: '# Exact',
            difficulty: 3,
            version: 2,
            digest: 'a'.repeat(64),
            published_at: '2026-01-01T00:00:00Z',
            withdrawn_at: null,
            tree_spec: graph(),
        } satisfies StaffScenarioPreview;
        const draft = scenarioDraft(preview);
        expect(draft).toMatchObject({
            source_release_id: preview.release_id,
            scenario_id: preview.scenario_id,
            slug: 'verify',
            description: '# Exact',
            difficulty: '3',
            version: '3',
        });
        expect(JSON.parse(draft.tree_spec_json_text)).toEqual(preview.tree_spec);
        draft.categories?.pop();
        expect(preview.categories).toEqual(['security']);
        expect(scenarioDraftJson('{unfinished')).toBeNull();
        expect(scenarioDraftJson('null')).toBeNull();
    });
    it('keeps graph edits recoverable while refusing structural or publication failures', () => {
        expect(parseScenarioDraftGraph(graph())).not.toBeNull();
        expect(parseScenarioDraftGraph(null)).toBeNull();
        expect(parseScenarioGraph({ nodes: 3 }).value).toBeNull();
        expect(parseScenarioGraph({ ...graph(), nodes: { s: 3 } }).value).toBeNull();
        expect(
            parseScenarioDraftGraph({
                ...graph(),
                nodes: { s: { type: 'prompt', prompt: '', choices: [{ id: 'v', label: '' }] } },
                transitions: [],
            }),
        ).not.toBeNull();
        expect(
            parseScenarioDraftGraph({
                ...graph(),
                nodes: { s: { type: 'prompt', prompt: 3, choices: [] } },
            }),
        ).toBeNull();
        expect(validScenarioSpec({})).toBe(false);
        expect(validScenarioSpec({ ...graph(), transitions: [] })).toBe(false);
        expect(validScenarioSpec({ ...graph(), extension: 'x'.repeat(4_000_001) })).toBe(false);
        expect(validScenarioSpec({ bad: Number.NaN })).toBe(false);
        expect(validScenarioPublicationSpec({})).toBe(false);
        expect(
            validScenarioPublicationSpec({
                ...graph(),
                nodes: {
                    s: { prompt: 'Verify', choices: [{ id: 'x'.repeat(81), label: 'Verify' }] },
                },
            }),
        ).toBe(false);
    });
    it('requires new stimuli to be exact owner-valid snapshots while leaving legacy graph hints inert', () => {
        expect(validScenarioStimuli(graph())).toBe(true);
        expect(validScenarioStimuli({})).toBe(false);
        expect(
            validScenarioStimuli({
                ...graph(),
                nodes: { a: null, b: { render_hints: null }, c: { render_hints: { other: true } } },
            }),
        ).toBe(true);
        const node = graph().nodes.s;
        expect(
            validScenarioStimuli({
                ...graph(),
                nodes: { s: { ...node, render_hints: { simulator: stimulus } } },
            }),
        ).toBe(true);
        for (const change of [
            { payload: {} },
            { device_contract: 'b'.repeat(64) },
            { channel: 'fax' },
            { version: 0 },
        ])
            expect(
                validScenarioStimuli({
                    ...graph(),
                    nodes: {
                        s: { ...node, render_hints: { simulator: { ...stimulus, ...change } } },
                    },
                }),
            ).toBe(false);
        expect(
            validScenarioStimuli({
                ...graph(),
                nodes: { s: { ...node, render_hints: { simulator: 'legacy-key' } } },
            }),
        ).toBe(false);
    });
});

it('accepts harmless unreachable graph warnings while publication rejects missing edges', () => {
    const original = graph();
    const value = {
        ...original,
        nodes: {
            ...original.nodes,
            unused: { type: 'prompt', prompt: 'Unused', choices: [{ id: 'end', label: 'Finish' }] },
        },
        transitions: [
            ...original.transitions,
            { from: ['unused', 'end'], to: 'END', outcome: 'safe' },
        ],
    };
    expect(validScenarioSpec(value)).toBe(true);
    expect(
        parseScenarioGraph({ ...original, nodes: { s: { type: 'prompt', ...original.nodes.s } } })
            .value,
    ).not.toBeNull();
    expect(parseScenarioGraph(new Date()).value).toBeNull();
    expect(parseScenarioDraftGraph({ ...original, wire_version: 999 })).toBeNull();
});

it('requires terminal outcomes and enforces native ID bounds for retained option spelling', () => {
    const original = graph();
    expect(validScenarioSpec({ ...original, transitions: [{ from: ['s', 'v'], to: 'END' }] })).toBe(
        false,
    );
    for (const size of [80, 81]) {
        const id = 'v'.repeat(size);
        const retained = {
            start_node: 's',
            nodes: { s: { prompt: 'Verify', options: [{ id, label: 'Verify' }] } },
            transitions: [{ from: ['s', id], to: 'END', outcome: 'safe' }],
        };
        expect(validScenarioSpec(retained)).toBe(true);
        expect(validScenarioPublicationSpec(retained)).toBe(size <= 80);
        const current = {
            ...retained,
            nodes: { s: { prompt: 'Verify', choices: [{ id, label: 'Verify' }] } },
        };
        expect(validScenarioPublicationSpec(current)).toBe(size <= 80);
    }
});
