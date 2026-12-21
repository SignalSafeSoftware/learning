// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { compileTreeSpec, decompileTreeSpec } from '@signalsafe/tree-spec';
import type { EditorTree } from '@signalsafe/tree-spec-editor-core';
import { renameScenarioChoice } from '../../src/scenarios/renameScenarioChoice.js';

function fixture(): EditorTree {
    return {
        start_node: 'request',
        nodes: {
            request: {
                id: 'request',
                type: 'prompt',
                prompt: 'Choose',
                choices: [
                    { id: 'verify', label: '**Verify**', match: { selected: ['verify'] } },
                    { id: 'respond', label: 'Respond', match: { otherwise: true } },
                ],
                response: { type: 'multiple', options: [{ id: 'verify', label: 'Answer' }] },
            },
            other: {
                id: 'other',
                type: 'prompt',
                prompt: 'Other',
                choices: [{ id: 'verify', label: 'Other verify' }],
            },
        },
        transitions: [
            {
                id: 'route',
                fromNodeId: 'request',
                fromChoiceId: 'verify',
                toNodeId: 'END',
                outcome: 'safe',
                feedback: 'Preserve',
            },
            { id: 'other-route', fromNodeId: 'other', fromChoiceId: 'verify', toNodeId: 'request' },
        ],
    };
}
describe('renameScenarioChoice', () => {
    it('updates only the parent-scoped route key, preserving labels, matches and route metadata', () => {
        const tree = fixture();
        const before = JSON.stringify(tree);
        const renamed = renameScenarioChoice(tree, 'request', 'verify', ' confirm ');
        expect(renamed.nodes.request?.choices[0]).toEqual({
            ...tree.nodes.request?.choices[0],
            id: 'confirm',
        });
        expect(renamed.nodes.request?.response).toEqual(tree.nodes.request?.response);
        expect(renamed.nodes.other).toEqual(tree.nodes.other);
        expect(renamed.transitions).toEqual([
            { ...tree.transitions[0], fromChoiceId: 'confirm' },
            tree.transitions[1],
        ]);
        const restored = decompileTreeSpec(compileTreeSpec(renamed));
        expect(restored.nodes.request?.choices[0]?.id).toBe('confirm');
        expect(
            restored.transitions.find((edge) => edge.fromNodeId === 'request')?.fromChoiceId,
        ).toBe('confirm');
        expect(JSON.stringify(tree)).toBe(before);
    });
    it('returns the same graph for an unchanged key', () => {
        const tree = fixture();
        expect(renameScenarioChoice(tree, 'request', 'verify', ' verify ')).toBe(tree);
    });
    it.each(['', '  ', 'respond', '__proto__', 'constructor', 'prototype', 'bad\nkey'])(
        'rejects invalid key %j',
        (key) => {
            const tree = fixture();
            const before = JSON.stringify(tree);
            expect(() => renameScenarioChoice(tree, 'request', 'verify', key)).toThrow();
            expect(JSON.stringify(tree)).toBe(before);
        },
    );
    it('rejects a missing parent or choice', () => {
        expect(() => renameScenarioChoice(fixture(), 'missing', 'verify', 'new')).toThrow(
            'no longer exists',
        );
        expect(() => renameScenarioChoice(fixture(), 'request', 'missing', 'new')).toThrow(
            'no longer exists',
        );
    });
});
it('rejects a choice rename on the reserved terminal identity', () => {
    const tree = fixture();
    tree.nodes.END = {
        id: 'END',
        type: 'prompt',
        prompt: 'Invalid terminal',
        choices: [{ id: 'verify', label: 'Verify' }],
    };
    expect(() => renameScenarioChoice(tree, 'END', 'verify', 'new')).toThrow('Could not rename');
});
