import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SpacingEditor } from '@signalsafe/content-editor-react/SpacingEditor';
import {
    formatSpacing,
    isSpacingValue,
    type SpacingValue,
} from '@signalsafe/content-editor-react/spacingShorthand';
import type { BootstrapPropertyValue } from '@signalsafe/content-editor-react/bootstrapRegistry';

afterEach(cleanup);
it('accepts scalar spacing without changing valid shorthand or sparse-array formatting', () => {
    const valid: SpacingValue[] = [null, '02px', 0, '.5rem'];
    expect(valid.every(isSpacingValue)).toBe(true);
    expect(isSpacingValue(false)).toBe(false);
    expect(isSpacingValue([{ value: 'one', label: 'One' }])).toBe(false);
    expect(formatSpacing(valid)).toBe('default, 02px, 0, .5rem');
    expect(formatSpacing([Number.NaN, Number.NaN, Number.NaN, Number.NaN])).toBe('NaN');
    expect(formatSpacing([Infinity, Infinity, Infinity, Infinity])).toBe('Infinity');
    const sparse: SpacingValue[] = [];
    sparse[4] = 'outside';
    expect(formatSpacing(sparse)).toBe('');
});
it.each<BootstrapPropertyValue>([true, [{ value: 'one', label: 'One' }]])(
    'shows unsupported saved spacing without rewriting it and commits an explicit repair',
    (invalid) => {
        const original = { id: 'block', marginTop: invalid };
        const before = JSON.stringify(original);
        const changed = vi.fn();
        function Host() {
            const [props, setProps] = useState<Record<string, BootstrapPropertyValue>>(original);
            return (
                <SpacingEditor
                    block={{ props: { ...props, id: 'block' } }}
                    onChange={(patch) => {
                        changed(patch);
                        setProps((current) => ({ ...current, ...patch }));
                    }}
                />
            );
        }
        render(<Host />);
        const margin = screen.getByRole('textbox', { name: 'Margin' });
        expect(margin).toHaveAttribute('aria-invalid', 'true');
        expect(margin).toHaveAccessibleDescription(
            'Saved margin contains an unsupported value. Enter spacing to replace it.',
        );
        expect(screen.getByRole('textbox', { name: 'Padding' })).toHaveAttribute(
            'aria-invalid',
            'false',
        );
        expect(changed).not.toHaveBeenCalled();
        expect(JSON.stringify(original)).toBe(before);
        fireEvent.change(margin, { target: { value: '2' } });
        fireEvent.blur(margin);
        expect(changed).toHaveBeenCalledWith({
            marginTop: 2,
            marginEnd: 2,
            marginBottom: 2,
            marginStart: 2,
        });
        expect(margin).toHaveValue('2');
        expect(margin).toHaveAttribute('aria-invalid', 'false');
        expect(JSON.stringify(original)).toBe(before);
    },
);
