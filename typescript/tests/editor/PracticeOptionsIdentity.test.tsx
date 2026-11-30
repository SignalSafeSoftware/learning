import { StrictMode } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SlidePropertiesFixture } from './SlidePropertiesFixture.js';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';

afterEach(cleanup);

it('keeps the surviving choice input focused when an earlier choice is removed', () => {
    const block = createBootstrapBlock('PracticeSelect', 'choices');
    if (block.type !== 'PracticeSelect') throw new Error('Missing choice block');
    const options = [
        { value: 'duplicate', label: 'First' },
        { value: 'duplicate', label: 'Second' },
    ];
    const change = vi.fn();
    const { rerender } = render(
        <StrictMode>
            <SlidePropertiesFixture
                block={{ ...block, props: { ...block.props, options } }}
                onChange={change}
            />
        </StrictMode>,
    );
    const second = screen.getByRole('textbox', { name: 'Choice 2 label' });
    second.focus();
    fireEvent.change(second, { target: { value: 'Edited second' } });
    expect(second).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Remove choice 1' }));
    expect(screen.getByRole('textbox', { name: 'Choice 1 label' })).toBe(second);
    expect(second).toHaveFocus();
    expect(second).toHaveValue('Edited second');
    expect(change).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Apply choices' }));
    expect(change).toHaveBeenCalledExactlyOnceWith({
        options: [{ value: 'duplicate', label: 'Edited second' }],
        defaultValue: '',
    });
    rerender(
        <StrictMode>
            <SlidePropertiesFixture
                block={{
                    ...block,
                    props: {
                        ...block.props,
                        options: [
                            { value: 'new', label: 'Inserted' },
                            { value: 'duplicate', label: 'Edited second' },
                        ],
                    },
                }}
                onChange={change}
            />
        </StrictMode>,
    );
    expect(screen.getByRole('textbox', { name: 'Choice 2 label' })).toBe(second);
});

it('does not remount a value input while its identifier is an incomplete duplicate draft', () => {
    const block = createBootstrapBlock('PracticeSelect', 'choices');
    if (block.type !== 'PracticeSelect') throw new Error('Missing choice block');
    render(
        <SlidePropertiesFixture
            block={{
                ...block,
                props: {
                    ...block.props,
                    options: [
                        { value: 'one', label: 'One' },
                        { value: 'two', label: 'Two' },
                    ],
                },
            }}
            onChange={vi.fn()}
        />,
    );
    const input = screen.getByRole('textbox', { name: 'Choice 2 value' });
    input.focus();
    fireEvent.change(input, { target: { value: 'one' } });
    expect(input).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Apply choices' })).toBeDisabled();
    fireEvent.change(input, { target: { value: '' } });
    expect(screen.getByRole('textbox', { name: 'Choice 2 value' })).toBe(input);
    expect(input).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Add choice' }));
    expect(screen.getByRole('textbox', { name: 'Choice 2 value' })).toBe(input);
});
