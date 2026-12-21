import { PropertyField } from '@signalsafe/content-editor-react/PropertyField';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { BootstrapBlockRenderer } from '@signalsafe/content-editor-react/BootstrapBlockRenderer';
import { SlidePropertiesFixture } from './SlidePropertiesFixture.js';
import { SlideInteractionProvider } from '@signalsafe/slide-editor-react/SlideInteractions';
import type { BootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import { markdownField } from '../../src/lessons/editor/puckFields.js';
vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({
    MarkdownEditor: ({
        markdown,
        onChange,
    }: {
        markdown: string;
        onChange: (value: string) => void;
    }) => (
        <textarea
            aria-label="Markdown draft"
            value={markdown}
            onChange={(event) => onChange(event.target.value)}
        />
    ),
}));
afterEach(cleanup);
it('supports optional practice choices and ordinary action defaults in incomplete typed drafts', () => {
    const choose: BootstrapBlock = {
        type: 'PracticeSelect',
        props: { id: 'select', label: 'Choose a value' },
    };
    const button: BootstrapBlock = {
        type: 'Button',
        props: { id: 'button', text: 'Default action', variant: 'primary' },
    };
    render(
        <>
            <BootstrapBlockRenderer block={choose} />
            <SlidePropertiesFixture block={choose} onChange={vi.fn()} />
            <BootstrapBlockRenderer block={button} />
            <SlidePropertiesFixture block={button} onChange={vi.fn()} />
        </>,
    );
    expect(screen.getByRole('combobox', { name: 'Choose a value' }).children).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Default action' })).not.toHaveAttribute('href');
    expect(screen.getByRole('combobox', { name: 'Action' })).toHaveValue('none');
});
it('keeps optional compound-item registration safe without a surrounding parent', () => {
    render(
        <BootstrapBlockRenderer
            block={{ type: 'Tab', props: { id: 'orphan', eventKey: 'one', parentId: 'tabs' } }}
        >
            Orphan draft text
        </BootstrapBlockRenderer>,
    );
    expect(screen.getByText('Orphan draft text')).not.toBeVisible();
    cleanup();
    render(
        <SlideInteractionProvider authoring>
            <BootstrapBlockRenderer
                block={{
                    type: 'CarouselItem',
                    props: { id: 'orphan', eventKey: 'one', parentId: 'carousel' },
                }}
            >
                Author preview
            </BootstrapBlockRenderer>
        </SlideInteractionProvider>,
    );
    expect(screen.getByText('Author preview')).toBeVisible();
});
it('renders the declared Markdown custom field and preserves invalid numeric drafts without emitting nonfinite numbers', () => {
    const change = vi.fn();
    const view = render(
        <PropertyField<string> field={markdownField} value="Original" onChange={change} />,
    );
    fireEvent.change(screen.getByRole('textbox', { name: 'Markdown draft' }), {
        target: { value: 'New text' },
    });
    expect(change).toHaveBeenCalledWith('New text');
    view.rerender(<PropertyField<number> field={{ type: 'text' }} value={2} onChange={change} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Infinity' } });
    expect(change).toHaveBeenCalledTimes(1);
    view.rerender(
        <PropertyField<string>
            field={{
                type: 'select',
                options: [
                    { label: 'Unsupported', value: { nested: true } },
                    { label: 'Allowed', value: 'yes' },
                ],
            }}
            value="yes"
            onChange={change}
        />,
    );
    expect(screen.queryByRole('option', { name: 'Unsupported' })).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Allowed' })).toBeInTheDocument();
});
