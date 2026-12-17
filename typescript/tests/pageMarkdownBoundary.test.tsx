import type { ComponentProps } from 'react';
import type { MarkdownContent } from '@signalsafe/content-editor-react/MarkdownContent';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { PageContent } from '../src/pages/PageContent.js';

vi.mock('@signalsafe/content-editor-react/MarkdownContent', () => ({
    MarkdownContent: ({ components, children }: ComponentProps<typeof MarkdownContent>) => {
        const Anchor = components?.a;
        return Anchor ? (
            <Anchor {...(children === 'Destination' ? { href: 'https://mock.test/next' } : {})}>
                {children === 'Destination' ? 'Next' : 'Missing destination'}
            </Anchor>
        ) : null;
    },
}));
it('renders a missing destination as inert text', () => {
    render(<PageContent content="Legacy Markdown" onNavigate={vi.fn()} />);
    expect(screen.getByText('Missing destination').tagName).toBe('SPAN');
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
it('keeps simulator navigation in a native button and retains focus across capability changes', () => {
    const first = vi.fn();
    const next = vi.fn();
    const view = render(<PageContent content="Destination" onNavigate={first} />);
    const button = screen.getByRole('button', { name: 'Next' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveAttribute('data-simulator-action', 'page-link:https://mock.test/next');
    button.focus();
    view.rerender(<PageContent content="Destination" onNavigate={next} />);
    expect(screen.getByRole('button')).toBe(button);
    expect(button).toHaveFocus();
    fireEvent.click(button);
    expect(next).toHaveBeenCalledExactlyOnceWith('https://mock.test/next');
    expect(first).not.toHaveBeenCalled();
    view.rerender(<PageContent content="Destination" />);
    expect(screen.getByRole('link')).toHaveAttribute('href', 'https://mock.test/next');
});
