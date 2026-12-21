import { useContext, useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createBootstrapFamily } from '@signalsafe/content-editor-react/bootstrapFamilies';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import { PageContentWorkspace } from '../src/pages/PageContentWorkspace.js';
import { PageContent } from '../src/pages/PageContent.js';
import { pageCanvasSchema, readPageCanvas, writePageCanvas } from '../src/pages/pageCanvas.js';
import { SimulatorPageVersions } from '../src/simulators/SimulatorPageVersions.js';
import { BrowserPageContentContext } from '@signalsafe/simulator-react/apps/browser/BrowserPageContent';

vi.mock('@signalsafe/content-editor-react/MarkdownEditor', () => ({
    MarkdownEditor: ({
        label,
        markdown,
        onChange,
        onHtmlChange,
    }: Readonly<{
        label: string;
        markdown: string;
        onChange: (value: string) => void;
        onHtmlChange?: (value: string) => void;
    }>) => (
        <textarea
            aria-label={label}
            value={markdown}
            onChange={(event) => {
                onChange(event.target.value);
                onHtmlChange?.('<h1>After</h1>');
            }}
        />
    ),
}));
const text = createBootstrapBlock('Text', 'text-one');
const fixture = {
    version: 1 as const,
    blocks: [
        {
            ...text,
            props: {
                ...text.props,
                text: '<h1>Original page</h1><a href="https://mock.test/next">Continue</a>',
                format: 'html' as const,
            },
        },
    ],
};

describe('Page canvas persistence', () => {
    it('round trips canonical components and rejects corrupt hierarchies', () => {
        const saved = writePageCanvas(fixture);
        expect(readPageCanvas(saved)).toEqual(pageCanvasSchema.parse(fixture));
        expect(readPageCanvas('# Existing markdown')).toBeUndefined();
        expect(() =>
            writePageCanvas({ ...fixture, blocks: [...fixture.blocks, ...fixture.blocks] }),
        ).toThrow();
        expect(() =>
            writePageCanvas({
                ...fixture,
                blocks: [{ ...text, props: { ...text.props, parentId: 'missing' } }],
            }),
        ).toThrow();
        expect(() => readPageCanvas('page-canvas:v1\n{}')).toThrow();
    });
    it('opens existing content, adds a component, previews and reopens saved composition', async () => {
        let latest = '# Existing heading';
        function Harness() {
            const [content, setContent] = useState(latest);
            return (
                <PageContentWorkspace
                    content={content}
                    disabled={false}
                    onChange={(next) => {
                        latest = next;
                        setContent(next);
                    }}
                />
            );
        }
        const view = render(<Harness />);
        expect(screen.getByRole('group', { name: 'Content composition' })).toHaveClass(
            'content-editor-columns',
        );
        expect(screen.getByRole('navigation', { name: 'Elements tree' })).toBeInTheDocument();
        expect(
            screen.getByRole('complementary', { name: 'Component inspector' }),
        ).toBeInTheDocument();
        await waitFor(() =>
            expect(screen.getByRole('heading', { name: 'Existing heading' })).toBeVisible(),
        );
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Add element' })));
        await act(async () => fireEvent.click(screen.getByRole('tab', { name: 'Components' })));
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Card' })));
        await waitFor(() =>
            expect(readPageCanvas(latest)?.blocks.some((block) => block.type === 'Card')).toBe(
                true,
            ),
        );
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Undo' })));
        expect(readPageCanvas(latest)?.blocks.some((block) => block.type === 'Card')).toBe(false);
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Redo' })));
        expect(readPageCanvas(latest)?.blocks.some((block) => block.type === 'Card')).toBe(true);
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Preview' })));
        expect(screen.getByRole('heading', { name: 'Existing heading' })).toBeVisible();
        view.unmount();
        render(<PageContentWorkspace content={latest} disabled={false} onChange={vi.fn()} />);
        await waitFor(() =>
            expect(screen.getByRole('heading', { name: 'Existing heading' })).toBeVisible(),
        );
        expect(readPageCanvas(latest)?.blocks.some((block) => block.type === 'Card')).toBe(true);
    });
    it('edits existing Markdown through the actual page editor and saves canonical Text', async () => {
        let latest = '# Before';
        const save = vi.fn();
        function Harness() {
            const [content, setContent] = useState(latest);
            return (
                <PageContentWorkspace
                    content={content}
                    disabled={false}
                    onSave={save}
                    onChange={(next) => {
                        latest = next;
                        setContent(next);
                    }}
                />
            );
        }
        render(<Harness />);
        fireEvent.doubleClick(await screen.findByRole('heading', { name: 'Before' }));
        const input = await screen.findByLabelText('Edit text on canvas');
        await act(async () => fireEvent.change(input, { target: { value: '# After' } }));
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Save page' })));
        expect(save).toHaveBeenCalledWith(latest, 'Page');
        const saved = readPageCanvas(latest)?.blocks[0];
        expect(saved?.type).toBe('Text');
        expect(saved?.props).toMatchObject({ text: 'After', element: 'h1', format: 'html' });
    });
    it('renders transparent Page content on light browser paper without changing authored appearance', () => {
        const content = writePageCanvas({
            ...fixture,
            container: { background: 'transparent', padding: 0 },
        });
        const view = render(<PageContent content={content} />);
        expect(view.container.firstElementChild).toHaveClass('bg-body');
        expect(view.container.firstElementChild).toHaveAttribute('data-bs-theme', 'light');
        expect(view.container.querySelector('.bg-transparent')).toHaveClass('p-0');
        expect(screen.getByRole('paragraph')).toHaveTextContent('Original page');
    });
    it('keeps accordion interactions and responsive layout in composed playback', async () => {
        const family = createBootstrapFamily('Accordion', undefined, (id, parent) =>
            createBootstrapBlock('Image', id, parent),
        );
        const column = createBootstrapBlock('Column', 'column', 'row');
        const row = createBootstrapBlock('Row', 'row');
        const card = createBootstrapBlock('Card', 'card', 'column');
        const document = { version: 1 as const, blocks: [...family.additions, row, column, card] };
        const source = writePageCanvas(pageCanvasSchema.parse(document));
        const view = render(<PageContent content={source} />);
        const buttons = screen.getAllByRole('button');
        const accordion = buttons.find((button) => button.hasAttribute('aria-expanded'));
        if (!accordion) throw new Error('Missing accordion control');
        const before = accordion.getAttribute('aria-expanded');
        await act(async () => fireEvent.click(accordion));
        expect(accordion.getAttribute('aria-expanded')).not.toBe(before);
        expect(view.container.querySelector('.row .lesson-layout-column .card')).not.toBeNull();
    });
    it('keeps links in portalled Page modals inside mocked navigation', async () => {
        const modal = createBootstrapBlock('Modal', 'modal');
        const body = createBootstrapBlock('Text', 'modal-link', 'modal');
        const content = writePageCanvas({
            version: 1,
            blocks: [
                {
                    ...modal,
                    props: {
                        ...modal.props,
                        defaultOpen: true,
                        inline: false,
                        title: 'Mock notice',
                    },
                },
                {
                    ...body,
                    props: {
                        ...body.props,
                        text: '<a href="https://mock.test/modal" target="_blank">Mock destination</a>',
                        format: 'html',
                    },
                },
            ],
        });
        const navigate = vi.fn();
        render(<PageContent content={content} onNavigate={navigate} />);
        const anchor = await screen.findByRole('link', { name: 'Mock destination' });
        await waitFor(() => expect(anchor).toHaveAttribute('href', '#'));
        expect(anchor).not.toHaveAttribute('target');
        fireEvent.click(anchor);
        expect(navigate).toHaveBeenCalledWith('https://mock.test/modal');
    });
    it('renders pinned composed links through the simulator bridge and keeps old Markdown readable', async () => {
        const resolved = vi.fn();
        function Resolve() {
            const resolver = useContext(BrowserPageContentContext);
            return (
                <button
                    type="button"
                    onClick={async () => {
                        const page = await resolver?.(
                            'sample',
                            'version',
                            new AbortController().signal,
                        );
                        if (page && typeof page !== 'string') resolved(page.render);
                        else throw new Error('Expected composed Page runtime');
                    }}
                >
                    Resolve
                </button>
            );
        }
        const read = vi
            .fn()
            .mockResolvedValue({ key: 'sample', id: 'version', content: writePageCanvas(fixture) });
        render(
            <SimulatorPageVersions read={read}>
                <Resolve />
            </SimulatorPageVersions>,
        );
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Resolve' })));
        expect(resolved).toHaveBeenCalledOnce();
        const navigate = vi.fn();
        render(<PageContent content={writePageCanvas(fixture)} onNavigate={navigate} />);
        expect(screen.getByRole('link', { name: 'Continue' })).toHaveAttribute('href', '#');
        fireEvent.click(screen.getByRole('link', { name: 'Continue' }));
        expect(navigate).toHaveBeenCalledWith('https://mock.test/next');
        render(<PageContent content="# Old page" />);
        expect(screen.getByRole('heading', { name: 'Old page' })).toBeVisible();
    });
});
