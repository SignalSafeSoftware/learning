import { useContext } from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import { BrowserPageContentContext } from '@signalsafe/simulator-react/apps/browser/BrowserPageContent';
import { PageContent } from '../src/pages/PageContent.js';
import { importPageMarkup } from '../src/pages/importPageMarkup.js';
import { pageCanvasSchema, writePageCanvas } from '../src/pages/pageCanvas.js';
import { SimulatorPageVersions } from '../src/simulators/SimulatorPageVersions.js';

it('migrates formatted markup and lists with stable, unique component identities', () => {
    const blocks = importPageMarkup(
        '\n<h1>Title</h1><p>Body <strong>emphasis</strong></p><ul><li>First</li></ul><ol><li>Second</li></ol><a href="/next">Next</a>',
        'existing',
    );
    expect(blocks[0]?.props.id).toBe('existing');
    expect(new Set(blocks.map((block) => block.props.id)).size).toBe(blocks.length);
    expect(
        blocks.filter((block) => block.type === 'ContentList').map((block) => block.props.ordered),
    ).toEqual([false, true]);
    expect(blocks.filter((block) => block.type === 'ContentListItem')).toHaveLength(2);
    const saved = writePageCanvas({ version: 1, blocks });
    render(<PageContent content={saved} onNavigate={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Title' })).toBeVisible();
    expect(screen.getByText('emphasis')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute('href', '#');
});

it('retains text nodes and refuses unsupported imports instead of silently losing content', () => {
    expect(importPageMarkup('Plain text', 'plain')[0]?.props).toMatchObject({
        text: 'Plain text',
        element: 'span',
    });
    expect(() => importPageMarkup('<table><tr><td>Original</td></tr></table>', 'original')).toThrow(
        'saved content is preserved',
    );
});

it('rejects unknown components and invalid parent placements at Page persistence', () => {
    const text = createBootstrapBlock('Text', 'text');
    expect(() =>
        writePageCanvas({
            version: 1,
            blocks: [{ ...text, props: { ...text.props, parentId: 'text' } }],
        }),
    ).toThrow();
    expect(() =>
        pageCanvasSchema.parse({
            version: 1,
            blocks: [{ type: 'Unknown', props: { id: 'unknown' } }],
        }),
    ).toThrow();
});

it('keeps dynamic Page links local while leaving unrelated document links alone', async () => {
    const outside = document.createElement('a');
    outside.href = 'https://outside.test/';
    outside.textContent = 'Outside';
    document.body.append(outside);
    const navigate = vi.fn();
    const view = render(
        <PageContent content={writePageCanvas({ version: 1, blocks: [] })} onNavigate={navigate} />,
    );
    const surface = view.container.querySelector('.text-body');
    if (!surface) throw new Error('Missing Page surface');
    const link = document.createElement('a');
    link.href = 'https://mock.test/dynamic';
    link.target = '_blank';
    const label = document.createElement('strong');
    label.textContent = 'Dynamic';
    link.append(label);
    await act(async () => surface.append(link));
    await waitFor(() => expect(link).toHaveAttribute('href', '#'));
    expect(outside).toHaveAttribute('href', 'https://outside.test/');
    expect(fireEvent(outside, new Event('click', { bubbles: true, cancelable: true }))).toBe(true);
    link.focus();
    expect(fireEvent.click(label)).toBe(false);
    expect(link).toHaveFocus();
    expect(navigate).toHaveBeenCalledExactlyOnceWith('https://mock.test/dynamic');
    const fragment = document.createElement('a');
    fragment.href = '#section';
    fragment.textContent = 'Section';
    const form = document.createElement('form');
    await act(async () => surface.append(fragment, form));
    fireEvent.click(fragment);
    const submit = new Event('submit', { bubbles: true, cancelable: true });
    form.dispatchEvent(submit);
    expect(submit.defaultPrevented).toBe(true);
    const next = vi.fn();
    view.rerender(
        <PageContent content={writePageCanvas({ version: 1, blocks: [] })} onNavigate={next} />,
    );
    fireEvent.click(link);
    expect(next).toHaveBeenCalledExactlyOnceWith('https://mock.test/dynamic');
    expect(navigate).toHaveBeenCalledTimes(1);
    view.unmount();
    outside.remove();
});

it('rejects changed pinned identities and canceled reads, and bridges Markdown links', async () => {
    const read = vi.fn().mockResolvedValue({
        id: 'version',
        key: 'page',
        content: '[Next](https://mock.test/next)',
    });
    const hook = renderHook(() => useContext(BrowserPageContentContext), {
        wrapper: ({ children }) => (
            <SimulatorPageVersions read={read}>{children}</SimulatorPageVersions>
        ),
    });
    const resolve = hook.result.current;
    if (!resolve) throw new Error('Missing Page resolver');
    const signal = new AbortController().signal;
    await expect(resolve('other', 'version', signal)).rejects.toThrow('identity changed');
    await expect(resolve('page', 'other-version', signal)).rejects.toThrow('identity changed');
    const canceled = new AbortController();
    canceled.abort();
    await expect(resolve('page', 'version', canceled.signal)).rejects.toThrow();
    const html = await resolve('page', 'version', signal);
    expect(html).toContain('data-simulator-action="page-link:https://mock.test/next"');
    expect(read).toHaveBeenLastCalledWith('version', signal);
});

it('handles non-HTML anchors, non-link clicks and links already handled by child controls', async () => {
    const navigate = vi.fn();
    const view = render(
        <PageContent content={writePageCanvas({ version: 1, blocks: [] })} onNavigate={navigate} />,
    );
    const surface = view.container.querySelector('.text-body');
    if (!surface) throw new Error('Missing Page surface');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const anchor = document.createElementNS('http://www.w3.org/2000/svg', 'a');
    anchor.setAttribute('href', 'https://mock.test/svg');
    svg.append(anchor);
    const plain = document.createTextNode('No navigation');
    const empty = document.createElement('a');
    empty.setAttribute('href', '');
    const handled = document.createElement('a');
    handled.href = 'https://mock.test/handled';
    handled.addEventListener('click', (event) => event.preventDefault());
    await act(async () => surface.append(svg, plain, empty, handled));
    fireEvent.click(anchor);
    fireEvent.click(plain);
    fireEvent.click(surface);
    fireEvent.click(empty);
    fireEvent.click(handled);
    expect(navigate).not.toHaveBeenCalled();
    expect(anchor).toHaveAttribute('href', 'https://mock.test/svg');
    view.unmount();
    render(
        <PageContent
            content={writePageCanvas({
                version: 1,
                blocks: [
                    {
                        type: 'Paragraph',
                        props: { id: 'link', text: '[Local](https://mock.test/local)' },
                    },
                ],
            })}
        />,
    );
    expect(await screen.findByRole('link', { name: 'Local' })).toHaveAttribute(
        'href',
        'https://mock.test/local',
    );
});

it('discards whitespace-only text nodes and preserves comment text without inventing content', () => {
    expect(importPageMarkup('   \n\t', 'empty')).toEqual([]);
    expect(importPageMarkup('<ul><!-- --></ul>', 'comment')[1]?.props).toMatchObject({
        element: 'span',
        text: ' ',
    });
});

it('tolerates DOM text nodes whose nullable content disappears while importing', () => {
    const parsed = new DOMParser().parseFromString('<ul>text<!--comment--></ul>', 'text/html');
    const list = parsed.body.firstElementChild;
    if (!list || !list.firstChild || !list.lastChild) throw new Error('Missing parsed fixture');
    Object.defineProperty(list.firstChild, 'textContent', { value: null });
    Object.defineProperty(list.lastChild, 'textContent', { value: null });
    const parser = vi.spyOn(DOMParser.prototype, 'parseFromString').mockReturnValue(parsed);
    try {
        const imported = importPageMarkup('source', 'retained');
        expect(imported).toHaveLength(2);
        expect(imported[1]?.props).toMatchObject({ text: '', element: 'span' });
    } finally {
        parser.mockRestore();
    }
});

it('ignores synthetic clicks whose target is not a DOM element', () => {
    const navigate = vi.fn();
    const view = render(
        <PageContent content={writePageCanvas({ version: 1, blocks: [] })} onNavigate={navigate} />,
    );
    const surface = view.container.querySelector('.text-body');
    if (!surface) throw new Error('Missing Page surface');
    const event = new MouseEvent('click', { bubbles: true });
    Object.defineProperty(event, 'target', { value: new EventTarget() });
    fireEvent(surface, event);
    expect(navigate).not.toHaveBeenCalled();
});

it.each(['markdown', 'paragraph', 'bootstrap'] as const)(
    'routes initial %s links through the simulator and preserves normal standalone rendering',
    async (kind) => {
        const destination = 'https://mock.test/retained';
        const text = createBootstrapBlock('Text', 'canonical-link');
        const content =
            kind === 'markdown'
                ? `[Retained destination](${destination})`
                : writePageCanvas({
                      version: 1,
                      blocks:
                          kind === 'paragraph'
                              ? [
                                    {
                                        type: 'Paragraph',
                                        props: {
                                            id: 'legacy-link',
                                            text: `[Retained destination](${destination})`,
                                        },
                                    },
                                ]
                              : [
                                    {
                                        ...text,
                                        props: {
                                            ...text.props,
                                            text: `<a href="${destination}">Retained destination</a>`,
                                            format: 'html',
                                        },
                                    },
                                ],
                  });
        const navigate = vi.fn();
        const simulator = render(<PageContent content={content} onNavigate={navigate} />);
        const anchor = screen.getByRole(kind === 'markdown' ? 'button' : 'link', {
            name: 'Retained destination',
        });
        if (kind === 'markdown') expect(anchor).toHaveAttribute('type', 'button');
        else expect(anchor).toHaveAttribute('href', '#');
        fireEvent.click(anchor);
        expect(navigate).toHaveBeenCalledExactlyOnceWith(destination);
        simulator.unmount();
        const standalone = render(<PageContent content={content} />);
        fireEvent.click(standalone.container.querySelector('.text-body') ?? standalone.container);
        expect(screen.getByRole('link', { name: 'Retained destination' })).toHaveAttribute(
            'href',
            destination,
        );
    },
);
