import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SlidePropertiesFixture } from './SlidePropertiesFixture.js';

describe('atomic interaction properties', () => {
    it('applies action and required target in one valid change', () => {
        const change = vi.fn();
        render(
            <SlidePropertiesFixture
                block={{
                    type: 'Button',
                    props: { id: 'button', text: 'Open', action: 'none' },
                }}
                blocks={[{ type: 'Reveal', props: { id: 'details' } }]}
                onChange={change}
            />,
        );
        fireEvent.change(screen.getByLabelText('Action'), {
            target: { value: 'show' },
        });
        expect(change).not.toHaveBeenCalled();
        fireEvent.change(screen.getByLabelText('Target component'), {
            target: { value: 'details' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Apply action' }));
        expect(change).toHaveBeenCalledWith({
            action: 'show',
            targetId: 'details',
            targetKey: null,
            href: null,
            newWindow: false,
        });
    });
    it('clears a removed choice default atomically', () => {
        const change = vi.fn();
        render(
            <SlidePropertiesFixture
                block={{
                    type: 'PracticeSelect',
                    props: {
                        id: 'choice',
                        label: 'Choose',
                        options: [{ label: 'Old', value: 'old', disabled: false }],
                        defaultValue: 'old',
                    },
                }}
                onChange={change}
            />,
        );
        fireEvent.click(screen.getByRole('button', { name: 'Remove choice 1' }));
        expect(change).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Apply choices' }));
        expect(change).toHaveBeenCalledWith({ options: [], defaultValue: '' });
    });
});
