import { act, render, screen } from '@testing-library/react';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import type { TreeSpecWire } from '@signalsafe/tree-spec';
import { ScenarioGraphDraftEditor } from '../../src/scenarios/ScenarioGraphDraftEditor.js';

const nativeMatrix = Object.getOwnPropertyDescriptor(globalThis, 'DOMMatrixReadOnly');
beforeAll(() => {
    Object.defineProperty(globalThis, 'DOMMatrixReadOnly', {
        configurable: true,
        value: class {
            m11 = 1;
            m22 = 1;
        },
    });
});
afterAll(() => {
    if (nativeMatrix) Object.defineProperty(globalThis, 'DOMMatrixReadOnly', nativeMatrix);
    else Reflect.deleteProperty(globalThis, 'DOMMatrixReadOnly');
});

const graph: TreeSpecWire = {
    start_node: 'n1',
    nodes: {
        n1: {
            type: 'prompt',
            prompt: 'Read-only check',
            choices: [{ id: 'yes', label: 'Verify' }],
        },
    },
    transitions: [{ from: ['n1', 'yes'], to: 'END', outcome: 'safe' }],
};

it.each([true, false])(
    'only exposes real node creation when the graph is editable (readOnly=%s)',
    async (readOnly) => {
        const change = vi.fn<(value: TreeSpecWire) => void>();
        await act(async () =>
            render(
                <ScenarioGraphDraftEditor value={graph} onChange={change} readOnly={readOnly} />,
            ),
        );
        await screen.findByRole('button', { name: /n1.*Read-only check/ });
        if (readOnly)
            expect(screen.queryByRole('button', { name: 'Add node' })).not.toBeInTheDocument();
        else expect(screen.getByRole('button', { name: 'Add node' })).toBeEnabled();
        expect(change).not.toHaveBeenCalled();
    },
);
