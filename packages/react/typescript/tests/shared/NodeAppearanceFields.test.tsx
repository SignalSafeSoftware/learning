import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import NodeAppearanceFields from '../../src/scenarios/NodeAppearanceFields.js';
import type { EditorNode } from '@signalsafe/tree-spec-editor-core';

function sampleNode(): EditorNode {
    return {
        id: 'n1',
        type: 'prompt',
        prompt: 'Hello',
        choices: [],
    };
}

describe('NodeAppearanceFields', () => {
    afterEach(cleanup);
    it('associates every appearance control with its visible label', () => {
        render(<NodeAppearanceFields node={sampleNode()} onUpdateNode={vi.fn()} />);
        for (const name of [
            'Background',
            'Text color',
            'Font size',
            'Font weight',
            'Text align',
            'Font family',
            'Width (px)',
            'Height (px)',
            'Text wrap',
            'Locked (prevent drag and auto-layout)',
        ]) {
            expect(screen.getByLabelText(name)).toHaveAccessibleName(name);
        }
    });

    it('patches theme background color via onUpdateNode', () => {
        const onUpdateNode = vi.fn();
        render(<NodeAppearanceFields node={sampleNode()} onUpdateNode={onUpdateNode} />);

        const bgInput = document.querySelector('input[type="color"]') as HTMLInputElement;
        fireEvent.change(bgInput, { target: { value: '#aabbcc' } });

        expect(onUpdateNode).toHaveBeenCalled();
        const patch = onUpdateNode.mock.calls.at(-1)?.[0] as Partial<EditorNode>;
        expect(patch.render_hints?.editor).toMatchObject({ backgroundColor: '#aabbcc' });
    });

    it('patches textWrap via onUpdateNode', () => {
        const onUpdateNode = vi.fn();
        const { container } = render(
            <NodeAppearanceFields node={sampleNode()} onUpdateNode={onUpdateNode} />,
        );

        const select = container.querySelector('#node-text-wrap-n1') as HTMLSelectElement;
        fireEvent.change(select, { target: { value: 'truncate' } });

        expect(onUpdateNode).toHaveBeenCalled();
        const patch = onUpdateNode.mock.calls.at(-1)?.[0] as Partial<EditorNode>;
        expect(patch.render_hints?.editor).toMatchObject({ textWrap: 'truncate' });
    });

    it('patches editor locked flag via onUpdateNode', () => {
        const onUpdateNode = vi.fn();
        const { container } = render(
            <NodeAppearanceFields node={sampleNode()} onUpdateNode={onUpdateNode} />,
        );

        const toggle = container.querySelector('input.form-check-input') as HTMLInputElement;
        expect(toggle).toBeTruthy();
        fireEvent.click(toggle);

        expect(onUpdateNode).toHaveBeenCalled();
        const patch = onUpdateNode.mock.calls.at(-1)?.[0] as Partial<EditorNode>;
        expect(patch.render_hints?.editor).toMatchObject({ locked: true });
    });
});
