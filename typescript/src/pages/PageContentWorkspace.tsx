import { MAX_PAGE_CONTENT_CHARACTERS } from '@signalsafe/learning-core/content/pages';
import { useCallback, useRef, useState, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MarkdownContent } from '@signalsafe/content-editor-react/MarkdownContent';
import { ContentPageEditor } from '@signalsafe/content-editor-react/ContentPageEditor';
import { CanvasThemeProvider } from '@signalsafe/content-editor-react/CanvasTheme';
import { useCommitInspectorDrafts } from '@signalsafe/content-editor-react/InspectorDrafts';
import { ReadableButton } from '@signalsafe/content-editor-react/ReadableButton';
import { EditorActionIcon } from '@signalsafe/content-editor-react/EditorActionIcon';
import { isBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import { authoringUuid } from '@signalsafe/content-editor-react/authoringUuid';
import { layoutParent } from '@signalsafe/content-editor-react/layout';
import {
    contentDocumentSchema,
    type ContentDocument,
} from '@signalsafe/content-editor-react/contentDocument';
import { useLearningAppearance } from '../authoring/LearningAppearance.js';
import { importPageMarkup } from './importPageMarkup.js';
import { pageCanvasSchema, readPageCanvas, writePageCanvas } from './pageCanvas.js';

type Props = Readonly<{
    title?: string;
    content: string;
    disabled: boolean;
    onChange: (content: string) => void;
    onTitleChange?: (title: string) => void;
    onBack?: () => void;
    onSave?: (content: string, title: string) => void;
}>;
function initialDocument(content: string, title: string): ContentDocument {
    const document = readPageCanvas(content) ?? {
        version: 1,
        blocks: content
            ? [{ type: 'Paragraph' as const, props: { id: authoringUuid(), text: content } }]
            : [],
    };
    const blocks = document.blocks.flatMap((block) => {
        if (
            isBootstrapBlock(block) &&
            !(
                block.type === 'Text' &&
                block.props.format === 'html' &&
                /<(?:h[1-6]|p|ul|ol)\b/i.test(block.props.text)
            )
        )
            return [block];
        const html =
            block.type === 'Paragraph'
                ? renderToStaticMarkup(<MarkdownContent>{block.props.text}</MarkdownContent>)
                : block.props.text;
        return importPageMarkup(html, block.props.id, layoutParent(block));
    });
    const fluid = document.container?.fluid;
    let width: ContentDocument['pages'][number]['width'] = 'fluid';
    if (fluid === false) width = 'fixed';
    else if (typeof fluid === 'string') width = fluid;
    return contentDocumentSchema.parse({
        version: 1,
        pages: [
            {
                id: 'page-1',
                title,
                blocks,
                width,
                padding: document.container?.padding ?? 0,
                background: document.container?.background ?? 'transparent',
            },
        ],
    });
}
function serialized(
    document: ContentDocument,
): Readonly<{ content: string; title: string }> | undefined {
    const page = document.pages[0];
    if (document.pages.length !== 1 || !page) return undefined;
    let fluid: boolean | typeof page.width = page.width;
    if (page.width === 'fluid') fluid = true;
    else if (page.width === 'fixed') fluid = false;
    const parsed = pageCanvasSchema.safeParse({
        version: 1,
        blocks: page.blocks,
        container: {
            fluid,
            padding: page.padding,
            background: page.background,
        },
    });
    if (!parsed.success) return undefined;
    const value = writePageCanvas(parsed.data);
    return value.length <= MAX_PAGE_CONTENT_CHARACTERS
        ? { content: value, title: page.title }
        : undefined;
}
function PageCommands({
    disabled,
    pendingSource,
    onBack,
    onSave,
}: Pick<Props, 'disabled' | 'onBack'> & Readonly<{ pendingSource: boolean; onSave?: () => void }>) {
    const commit = useCommitInspectorDrafts();
    return (
        <>
            {onBack && (
                <ReadableButton
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    aria-label="Page properties"
                    title="Page properties"
                    disabled={disabled || pendingSource}
                    onClick={() => {
                        if (commit()) onBack();
                    }}
                >
                    <EditorActionIcon action="details" />
                </ReadableButton>
            )}
            {onSave && (
                <ReadableButton
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    aria-label="Save page"
                    title="Save page"
                    disabled={disabled || pendingSource}
                    onClick={() => {
                        if (commit()) onSave();
                    }}
                >
                    <EditorActionIcon action="save" />
                </ReadableButton>
            )}
        </>
    );
}
/** Only the Page persistence adapter; the demo and host mount the same editor implementation. */
export function PageContentWorkspace(props: Props) {
    const [seed] = useState(() => {
        try {
            return { id: 'page', document: initialDocument(props.content, props.title ?? 'Page') };
        } catch {
            return undefined;
        }
    });
    const current = useRef({ content: props.content, title: props.title ?? 'Page' });
    const appearance = useLearningAppearance();
    const commands = useCallback<NonNullable<ComponentProps<typeof ContentPageEditor>['commands']>>(
        (_editor, state) => (
            <PageCommands
                disabled={props.disabled}
                pendingSource={state.pendingSource}
                {...(props.onBack ? { onBack: props.onBack } : {})}
                {...(props.onSave
                    ? {
                          onSave: () =>
                              props.onSave?.(current.current.content, current.current.title),
                      }
                    : {})}
            />
        ),
        [props.disabled, props.onBack, props.onSave],
    );
    if (!seed)
        return (
            <p role="alert">
                This Page contains invalid canvas content. Its saved content has not been changed.
            </p>
        );
    return (
        <CanvasThemeProvider editor="content">
            <ContentPageEditor
                seed={seed}
                title={props.title ?? 'Content Editor'}
                disabled={props.disabled}
                {...(appearance.editorTheme ? { siteTheme: appearance.editorTheme } : {})}
                validate={(document) => serialized(document) !== undefined}
                onChange={(document) => {
                    const next = serialized(document);
                    if (next !== undefined) {
                        current.current = next;
                        props.onChange(next.content);
                    }
                    const title = document.pages[0]?.title;
                    if (title !== undefined && title !== props.title) props.onTitleChange?.(title);
                }}
                commands={commands}
            />
        </CanvasThemeProvider>
    );
}
