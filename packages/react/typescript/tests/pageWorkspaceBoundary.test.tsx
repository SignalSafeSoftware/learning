import { useState, type ComponentProps } from 'react';
import {
    usePageEditor,
    type PageEditorSessions,
} from '@signalsafe/content-editor-react/usePageEditor';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { ContentPageEditor } from '@signalsafe/content-editor-react/ContentPageEditor';
import type { ContentDocument } from '@signalsafe/content-editor-react/contentDocument';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import { LearningAppearanceContext } from '../src/authoring/LearningAppearance.js';
import { PageContentWorkspace } from '../src/pages/PageContentWorkspace.js';
import { writePageCanvas } from '../src/pages/pageCanvas.js';

const harness = vi.hoisted(
    (): { props: ComponentProps<typeof ContentPageEditor> | undefined; commit: boolean } => ({
        props: undefined,
        commit: true,
    }),
);
vi.mock('@signalsafe/content-editor-react/InspectorDrafts', () => ({
    useCommitInspectorDrafts: () => () => harness.commit,
}));
vi.mock('@signalsafe/content-editor-react/ContentPageEditor', () => ({
    ContentPageEditor: (props: ComponentProps<typeof ContentPageEditor>) => {
        harness.props = props;
        const [sessions] = useState<PageEditorSessions>(() => new Map());
        const editor = usePageEditor(props.seed, sessions);
        return <>{props.commands?.(editor, { pendingSource: false, showCanvas: vi.fn() })}</>;
    },
}));
function editor() {
    if (!harness.props) throw new Error('Missing editor');
    return harness.props;
}
function seedDocument(): ContentDocument {
    const document = editor().seed.document;
    if (!document) throw new Error('Missing seed document');
    return document;
}
function documentWith(title: string): ContentDocument {
    return {
        version: 1,
        pages: [
            {
                id: 'page-1',
                title,
                width: 'fluid',
                padding: 0,
                background: 'transparent',
                blocks: [],
            },
        ],
    };
}
it('migrates legacy Markdown and HTML once and preserves responsive and fixed containers', () => {
    const onChange = vi.fn();
    const view = render(<PageContentWorkspace content="" disabled={false} onChange={onChange} />);
    expect(seedDocument().pages[0]?.width).toBe('fluid');
    view.unmount();
    const text = createBootstrapBlock('Text', 'legacy');
    const html = {
        ...text,
        props: { ...text.props, format: 'html' as const, text: '<h1>Legacy heading</h1>' },
    };
    const fixed = render(
        <PageContentWorkspace
            content={writePageCanvas({ version: 1, blocks: [html], container: { fluid: false } })}
            disabled={false}
            onChange={onChange}
        />,
    );
    expect(seedDocument().pages[0]?.width).toBe('fixed');
    expect(seedDocument().pages[0]?.blocks[0]?.type).toBe('Text');
    fixed.unmount();
    render(
        <PageContentWorkspace
            content={writePageCanvas({ version: 1, blocks: [], container: { fluid: 'md' } })}
            disabled={false}
            onChange={onChange}
        />,
    );
    expect(seedDocument().pages[0]?.width).toBe('md');
});
it('rejects multiple pages and oversize documents and passes committed latest values to Save', () => {
    const onChange = vi.fn(),
        onTitleChange = vi.fn(),
        onSave = vi.fn(),
        onBack = vi.fn();
    const view = render(
        <PageContentWorkspace
            title="Original"
            content=""
            disabled={false}
            onChange={onChange}
            onTitleChange={onTitleChange}
            onSave={onSave}
            onBack={onBack}
        />,
    );
    const valid = documentWith('Updated');
    expect(editor().validate?.(valid)).toBe(true);
    const multiple = { ...valid, pages: [...valid.pages, ...valid.pages] };
    expect(editor().validate?.(multiple)).toBe(false);
    expect(editor().validate?.({ ...valid, pages: [] })).toBe(false);
    const text = createBootstrapBlock('Text', 'long');
    const huge = {
        ...valid,
        pages: valid.pages.map((page) => ({
            ...page,
            blocks: Array.from({ length: 60 }, (_, index) => ({
                ...text,
                props: { ...text.props, id: `long-${index}`, text: 'x'.repeat(1_000) },
            })),
        })),
    };
    expect(editor().validate?.(huge)).toBe(false);
    const orphan = {
        ...valid,
        pages: valid.pages.map((page) => ({
            ...page,
            blocks: [{ ...text, props: { ...text.props, parentId: 'absent' } }],
        })),
    };
    expect(editor().validate?.(orphan)).toBe(false);
    for (const width of ['fixed', 'md'] as const) {
        expect(
            editor().validate?.({
                ...valid,
                pages: valid.pages.map((page) => ({ ...page, width })),
            }),
        ).toBe(true);
    }
    editor().onChange?.(multiple);
    expect(onChange).not.toHaveBeenCalled();
    editor().onChange?.(valid);
    expect(onTitleChange).toHaveBeenCalledWith('Updated');
    fireEvent.click(screen.getByRole('button', { name: 'Save page' }));
    expect(onSave).toHaveBeenCalledWith(expect.stringContaining('page-canvas:v1'), 'Updated');
    fireEvent.click(screen.getByRole('button', { name: 'Page properties' }));
    expect(onBack).toHaveBeenCalledOnce();
    harness.commit = false;
    fireEvent.click(screen.getByRole('button', { name: 'Save page' }));
    fireEvent.click(screen.getByRole('button', { name: 'Page properties' }));
    expect(onSave).toHaveBeenCalledOnce();
    expect(onBack).toHaveBeenCalledOnce();
    harness.commit = true;
    view.unmount();
    render(<PageContentWorkspace content="" disabled={false} onChange={onChange} />);
    editor().onChange?.(documentWith('Page'));
    expect(screen.queryByRole('button', { name: 'Save page' })).not.toBeInTheDocument();
});

it('preserves invalid markup and applies the host editor appearance', () => {
    const onChange = vi.fn();
    const invalid = render(
        <PageContentWorkspace
            content="<table><tr><td>Preserved</td></tr></table>"
            disabled={false}
            onChange={onChange}
        />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('saved content has not been changed');
    expect(onChange).not.toHaveBeenCalled();
    invalid.unmount();
    render(
        <LearningAppearanceContext.Provider
            value={{
                colorScheme: 'dark',
                editorTheme: {
                    themes: ['dark'],
                    theme: 'dark',
                    mode: 'dark',
                    onThemeChange: vi.fn(),
                    onModeChange: vi.fn(),
                },
            }}
        >
            <PageContentWorkspace content="" disabled={false} onChange={onChange} />
        </LearningAppearanceContext.Provider>,
    );
    expect(editor().siteTheme?.theme).toBe('dark');
    editor().onChange?.({ version: 1, pages: [] });
    editor().onChange?.(documentWith('Changed without title callback'));
});
