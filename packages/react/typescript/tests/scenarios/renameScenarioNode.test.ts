// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { EditorTree } from '@signalsafe/tree-spec-editor-core';
import { compileTreeSpec, decompileTreeSpec } from '@signalsafe/tree-spec';
import { renameScenarioNode } from '../../src/scenarios/renameScenarioNode.js';

function fixture(): EditorTree {
    return {
        start_node: 'request',
        _meta: { viewport: { x: 4, y: 8, zoom: 1 } },
        nodes: {
            request: {
                id: 'request',
                type: 'prompt',
                prompt: 'Choose',
                position: { x: 20, y: 30 },
                choices: [{ id: 'a', label: 'Continue', match: { selected: ['answer'] } }],
                response: { type: 'multiple', options: [{ id: 'answer', label: 'Answer' }] },
            },
            next: {
                id: 'next',
                type: 'prompt',
                prompt: 'Next',
                choices: [{ id: 'b', label: 'Back' }],
            },
        },
        transitions: [
            {
                id: 'out',
                fromNodeId: 'request',
                fromChoiceId: 'a',
                toNodeId: 'next',
                feedback: 'Keep me',
            },
            { id: 'in', fromNodeId: 'next', fromChoiceId: 'b', toNodeId: 'request' },
            { id: 'loop', fromNodeId: 'request', fromChoiceId: 'a', toNodeId: 'request' },
            { id: 'end', fromNodeId: 'next', fromChoiceId: 'b', toNodeId: 'END', outcome: 'safe' },
        ],
    };
}

describe('renameScenarioNode', () => {
    it('renames all structural links atomically and preserves route and answer identities', () => {
        const tree = fixture();
        const original = JSON.stringify(tree);
        const renamed = renameScenarioNode(tree, 'request', ' payment ');
        expect(renamed.start_node).toBe('payment');
        expect(Object.keys(renamed.nodes)).toEqual(['payment', 'next']);
        expect(renamed.nodes.payment).toEqual({ ...tree.nodes.request, id: 'payment' });
        expect(renamed.transitions).toEqual([
            { ...tree.transitions[0], fromNodeId: 'payment' },
            { ...tree.transitions[1], toNodeId: 'payment' },
            { ...tree.transitions[2], fromNodeId: 'payment', toNodeId: 'payment' },
            tree.transitions[3],
        ]);
        expect(renamed._meta).toBe(tree._meta);
        expect(JSON.stringify(tree)).toBe(original);
        const roundTrip = decompileTreeSpec(compileTreeSpec(renamed));
        expect(roundTrip.start_node).toBe('payment');
        expect(roundTrip.transitions.map((edge) => [edge.fromNodeId, edge.toNodeId])).toEqual(
            renamed.transitions.map((edge) => [edge.fromNodeId, edge.toNodeId]),
        );
    });
    it('updates automatic Next links when their target key changes', () => {
        const tree = fixture();
        tree.nodes.intro = {
            id: 'intro',
            type: 'node',
            prompt: 'Welcome',
            choices: [],
            next: 'request',
        };
        const renamed = renameScenarioNode(tree, 'request', 'payment');
        expect(renamed.nodes.intro?.next).toBe('payment');
        expect(decompileTreeSpec(compileTreeSpec(renamed)).nodes.intro?.next).toBe('payment');
        expect(tree.nodes.intro.next).toBe('request');
    });
    it('leaves the start node unchanged when another node is renamed', () => {
        expect(renameScenarioNode(fixture(), 'next', 'later').start_node).toBe('request');
    });
    it('returns the same graph for an unchanged key', () => {
        const tree = fixture();
        expect(renameScenarioNode(tree, 'request', ' request ')).toBe(tree);
    });
    it.each([
        '',
        '  ',
        'next',
        'END',
        '__END__',
        '__proto__',
        'constructor',
        'prototype',
        'bad\nkey',
    ])('rejects unsafe key %j without changing the graph', (key) => {
        const tree = fixture();
        const original = JSON.stringify(tree);
        expect(() => renameScenarioNode(tree, 'request', key)).toThrow();
        expect(JSON.stringify(tree)).toBe(original);
    });
    it('rejects a missing source node', () => {
        expect(() => renameScenarioNode(fixture(), 'missing', 'new')).toThrow('no longer exists');
    });
});
