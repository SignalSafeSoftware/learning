import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { BootstrapBlockRenderer } from '@signalsafe/content-editor-react/BootstrapBlockRenderer';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import { SlideInteractionProvider } from '@signalsafe/slide-editor-react/SlideInteractions';

describe('slide interactions', () => {
    it('shows and hides authored reveals through scoped actions', () => {
        const button = {
            ...createBootstrapBlock('Button', 'toggle'),
            props: {
                ...createBootstrapBlock('Button', 'toggle').props,
                text: 'Show detail',
                action: 'toggle' as const,
                targetId: 'detail',
            },
        };
        const reveal = createBootstrapBlock('Reveal', 'detail');
        render(
            <SlideInteractionProvider blocks={[button, reveal]}>
                <BootstrapBlockRenderer block={button} />
                <BootstrapBlockRenderer block={reveal}>Details</BootstrapBlockRenderer>
            </SlideInteractionProvider>,
        );
        expect(screen.queryByText('Details')).not.toBeVisible();
        fireEvent.click(screen.getByRole('button', { name: 'Show detail' }));
        expect(screen.getByText('Details')).toBeVisible();
        fireEvent.click(screen.getByRole('button', { name: 'Show detail' }));
        expect(screen.getByText('Details')).not.toBeVisible();
    });
    it('keeps hidden content visible during authoring without modal portals', () => {
        render(
            <SlideInteractionProvider authoring>
                <BootstrapBlockRenderer block={createBootstrapBlock('Reveal', 'reveal')}>
                    Hidden content
                </BootstrapBlockRenderer>
                <BootstrapBlockRenderer block={createBootstrapBlock('Modal', 'modal')}>
                    Dialog content
                </BootstrapBlockRenderer>
            </SlideInteractionProvider>,
        );
        expect(screen.getByText('Hidden content')).toBeVisible();
        expect(screen.getByText('Dialog content')).toBeVisible();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    it('resets transient state on slide restart', () => {
        const block = createBootstrapBlock('PracticeInput', 'input');
        const view = render(
            <SlideInteractionProvider resetKey={1}>
                <BootstrapBlockRenderer block={block} />
            </SlideInteractionProvider>,
        );
        fireEvent.change(screen.getByRole('textbox'), {
            target: { value: 'Answer' },
        });
        expect(screen.getByRole('textbox')).toHaveValue('Answer');
        view.rerender(
            <SlideInteractionProvider resetKey={2}>
                <BootstrapBlockRenderer block={block} />
            </SlideInteractionProvider>,
        );
        expect(screen.getByRole('textbox')).toHaveValue('');
    });
    it('disables previous navigation at the start', () => {
        const navigate = vi.fn();
        const block = createBootstrapBlock('Button', 'previous');
        render(
            <SlideInteractionProvider
                onNavigate={navigate}
                canNavigate={{ previous: false, next: true }}
            >
                <BootstrapBlockRenderer
                    block={{
                        type: 'Button',
                        props: { ...block.props, action: 'previous-slide' },
                    }}
                />
            </SlideInteractionProvider>,
        );
        expect(screen.getByRole('button')).toBeDisabled();
        fireEvent.click(screen.getByRole('button'));
        expect(navigate).not.toHaveBeenCalled();
    });
    it('blocks untrusted embedded frame URLs', () => {
        const block = createBootstrapBlock('Embed', 'embed');
        render(
            <BootstrapBlockRenderer
                block={{
                    type: 'Embed',
                    props: {
                        ...block.props,
                        src: 'https://untrusted.example/frame',
                    },
                }}
            />,
        );
        expect(screen.getByTitle('Embedded content')).not.toHaveAttribute('src');
    });
});

describe('compound slide content', () => {
    it('switches tabs through accessible navigation', () => {
        const tabs = createBootstrapBlock('Tabs', 'tabs');
        const first = createBootstrapBlock('Tab', 'first', 'tabs');
        const second = createBootstrapBlock('Tab', 'second', 'tabs');
        render(
            <SlideInteractionProvider>
                <BootstrapBlockRenderer block={tabs}>
                    <BootstrapBlockRenderer
                        block={{
                            type: 'Tab',
                            props: { ...first.props, title: 'First tab' },
                        }}
                    >
                        First panel
                    </BootstrapBlockRenderer>
                    <BootstrapBlockRenderer
                        block={{
                            type: 'Tab',
                            props: { ...second.props, title: 'Second tab' },
                        }}
                    >
                        Second panel
                    </BootstrapBlockRenderer>
                </BootstrapBlockRenderer>
            </SlideInteractionProvider>,
        );
        expect(screen.getByText('First panel')).toBeVisible();
        expect(screen.getByText('Second panel')).not.toBeVisible();
        fireEvent.click(screen.getByRole('tab', { name: 'Second tab' }));
        expect(screen.getByText('Second panel')).toBeVisible();
        expect(screen.getByText('First panel')).not.toBeVisible();
    });
    it('renders a popover trigger next to interactive children', () => {
        const popover = createBootstrapBlock('Popover', 'popover');
        render(
            <SlideInteractionProvider>
                <BootstrapBlockRenderer block={popover}>
                    <button type="button">Child action</button>
                </BootstrapBlockRenderer>
            </SlideInteractionProvider>,
        );
        expect(screen.getByRole('button', { name: 'Child action' }).parentElement?.tagName).toBe(
            'DIV',
        );
    });
});

it('starts tabs on an enabled panel when the first or preferred tab is disabled', () => {
    const tabs = createBootstrapBlock('Tabs', 'tabs');
    const first = createBootstrapBlock('Tab', 'disabled', 'tabs');
    const second = createBootstrapBlock('Tab', 'enabled', 'tabs');
    if (tabs.type !== 'Tabs' || first.type !== 'Tab' || second.type !== 'Tab')
        throw new Error('Unexpected fixture');
    render(
        <SlideInteractionProvider blocks={[tabs, first, second]}>
            <BootstrapBlockRenderer
                block={{
                    ...tabs,
                    props: { ...tabs.props, defaultActiveKey: first.props.eventKey },
                }}
            >
                <BootstrapBlockRenderer
                    block={{
                        ...first,
                        props: { ...first.props, disabled: true, title: 'Unavailable' },
                    }}
                >
                    Disabled panel
                </BootstrapBlockRenderer>
                <BootstrapBlockRenderer
                    block={{ ...second, props: { ...second.props, title: 'Available' } }}
                >
                    Enabled panel
                </BootstrapBlockRenderer>
            </BootstrapBlockRenderer>
        </SlideInteractionProvider>,
    );
    expect(screen.getByRole('tab', { name: 'Available' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Enabled panel')).toBeVisible();
    expect(screen.getByText('Disabled panel')).not.toBeVisible();
});
