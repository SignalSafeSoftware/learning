import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { InspectorNodeRenderContext } from '@signalsafe/tree-spec-editor';
import { afterEach, describe, expect, it, vi } from 'vitest';
import NodePromptFields from '../../src/scenarios/NodePromptFields.js';

afterEach(() => {
    cleanup();
});

function context(
    overrides: Partial<InspectorNodeRenderContext['node']> = {},
    extra: Partial<InspectorNodeRenderContext> = {},
): InspectorNodeRenderContext {
    return {
        tree: { start_node: 'n1', nodes: {}, transitions: [] },
        node: { id: 'n1', type: 'call', prompt: 'Hello', choices: [], ...overrides },
        isPublished: false,
        onUpdateNode: vi.fn(),
        ...extra,
    } as InspectorNodeRenderContext;
}

describe('NodePromptFields', () => {
    it('keeps published prompts read-only', () => {
        render(<NodePromptFields context={context({}, { isPublished: true })} />);
        expect(screen.getByLabelText('Prompt')).toBeDisabled();
    });

    it('edits the prompt text', () => {
        const ctx = context();
        render(<NodePromptFields context={ctx} />);

        fireEvent.change(screen.getByLabelText('Prompt'), { target: { value: 'New prompt' } });
        expect(ctx.onUpdateNode).toHaveBeenCalledWith({ prompt: 'New prompt' });
    });
});
