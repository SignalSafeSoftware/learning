import { useState } from 'react';
import { fireEvent, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { EditorNode } from '@signalsafe/tree-spec-editor-core';
import { getEditorHints, patchEditorHints } from '@signalsafe/tree-spec-editor-core';
import NodeAppearanceFields from '../../src/scenarios/NodeAppearanceFields.js';
import { renderAuthoring } from '../authoring/authoringRenderFixture.js';
const original: EditorNode = {
    id: 'start',
    type: 'prompt',
    prompt: 'Authored question',
    choices: [{ id: 'verify', label: 'Verify' }],
};
function setup(initial = original, isPublished = false) {
    let current = initial;
    const changed = vi.fn<(patch: Partial<EditorNode>) => void>();
    function Host() {
        const [node, setNode] = useState(initial);
        return (
            <NodeAppearanceFields
                node={node}
                isPublished={isPublished}
                onUpdateNode={(patch) => {
                    changed(patch);
                    setNode((value) => {
                        current = { ...value, ...patch };
                        return current;
                    });
                }}
            />
        );
    }
    renderAuthoring(<Host />);
    return { changed, current: () => current, hints: () => getEditorHints(current) };
}
it('updates package-owned colors and numeric size hints without modifying authored decisions', () => {
    const form = setup();
    fireEvent.change(screen.getByLabelText('Background'), { target: { value: '#123456' } });
    fireEvent.change(screen.getByLabelText('Text color'), { target: { value: '#654321' } });
    expect(form.hints()).toMatchObject({ backgroundColor: '#123456', foregroundColor: '#654321' });
    for (const [label, key] of [
        ['Font size', 'fontSize'],
        ['Width (px)', 'width'],
        ['Height (px)', 'height'],
    ] as const) {
        fireEvent.change(screen.getByLabelText(label), { target: { value: '24' } });
        expect(form.hints()[key]).toBe(24);
        fireEvent.change(screen.getByLabelText(label), { target: { value: '0' } });
        expect(form.hints()[key]).toBeUndefined();
        fireEvent.change(screen.getByLabelText(label), { target: { value: '24' } });
        fireEvent.change(screen.getByLabelText(label), { target: { value: '' } });
        expect(form.hints()[key]).toBeUndefined();
    }
    expect(form.current().prompt).toBe(original.prompt);
    expect(form.current().choices).toEqual(original.choices);
});
it('preserves normal, bold and numeric font weights and supports default restoration', () => {
    const form = setup();
    for (const [value, expected] of [
        ['normal', 'normal'],
        ['bold', 'bold'],
        ['600', 600],
        ['700', 700],
        ['', undefined],
    ] as const) {
        fireEvent.change(screen.getByLabelText('Font weight'), { target: { value } });
        expect(form.hints().fontWeight).toBe(expected);
    }
});
it('sets and clears alignment, wrapping, font family and position lock', () => {
    const form = setup();
    for (const value of ['left', 'center', 'right', ''] as const) {
        fireEvent.change(screen.getByLabelText('Text align'), { target: { value } });
        expect(form.hints().textAlign).toBe(value || undefined);
    }
    for (const value of ['wrap', 'truncate', ''] as const) {
        fireEvent.change(screen.getByLabelText('Text wrap'), { target: { value } });
        expect(form.hints().textWrap).toBe(value || undefined);
    }
    fireEvent.change(screen.getByLabelText('Font family'), { target: { value: 'Inter' } });
    expect(form.hints().fontFamily).toBe('Inter');
    fireEvent.change(screen.getByLabelText('Font family'), { target: { value: '' } });
    expect(form.hints().fontFamily).toBeUndefined();
    const lock = screen.getByLabelText('Locked (prevent drag and auto-layout)');
    fireEvent.click(lock);
    expect(form.hints().locked).toBe(true);
    fireEvent.click(lock);
    expect(form.hints().locked).toBeUndefined();
});
it('retains explicit graph position while changing existing presentation hints', () => {
    const node = patchEditorHints(
        { ...original, position: { x: 50, y: 75 } },
        {
            backgroundColor: '#111111',
            foregroundColor: '#eeeeee',
            fontSize: 18,
            fontWeight: 600,
            textAlign: 'center',
            fontFamily: 'Inter',
            textWrap: 'truncate',
            width: 400,
            height: 250,
            locked: true,
        },
    );
    const form = setup(node);
    expect(screen.getByLabelText('Font size')).toHaveValue(18);
    expect(screen.getByLabelText('Font weight')).toHaveValue('600');
    expect(screen.getByLabelText('Text align')).toHaveValue('center');
    expect(screen.getByLabelText('Font family')).toHaveValue('Inter');
    expect(screen.getByLabelText('Text wrap')).toHaveValue('truncate');
    expect(screen.getByLabelText('Width (px)')).toHaveValue(400);
    expect(screen.getByLabelText('Height (px)')).toHaveValue(250);
    fireEvent.change(screen.getByLabelText('Font size'), { target: { value: '20' } });
    expect(form.current().position).toEqual({ x: 50, y: 75 });
    expect(form.changed).toHaveBeenCalledWith(
        expect.objectContaining({ position: { x: 50, y: 75 } }),
    );
});
it('keeps every presentation control read-only for a published graph', () => {
    setup(original, true);
    for (const label of [
        'Background',
        'Text color',
        'Font size',
        'Font weight',
        'Text align',
        'Font family',
        'Text wrap',
        'Width (px)',
        'Height (px)',
        'Locked (prevent drag and auto-layout)',
    ])
        expect(screen.getByLabelText(label)).toBeDisabled();
});
