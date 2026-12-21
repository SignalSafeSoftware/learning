import {
    createContext,
    useContext,
    useLayoutEffect,
    useRef,
    type ReactNode,
    type RefObject,
} from 'react';
import {
    ContentCanvasRenderingProvider,
    ReadOnlyContentBlock,
} from '@signalsafe/content-editor-react/ContentCanvasRendering';
import { ContentInteractionProvider } from '@signalsafe/content-editor-react/ContentInteractionProvider';
import { MarkdownContent } from '@signalsafe/content-editor-react/MarkdownContent';
import { useContentRuntime } from '@signalsafe/content-editor-react/ContentRuntime';
import { responsiveContainerClassName } from '@signalsafe/content-editor-react/responsiveLayout';
import { layoutParent } from '@signalsafe/content-editor-react/layout';
import { readPageCanvas, type PageCanvas } from './pageCanvas.js';

function usePagePortalLinks({
    document,
    destinations,
    surface,
    enabled,
}: Readonly<{
    document: PageCanvas;
    destinations: RefObject<WeakMap<HTMLAnchorElement, string>>;
    surface: RefObject<HTMLDivElement | null>;
    enabled: boolean;
}>) {
    const { scopeId } = useContentRuntime();
    useLayoutEffect(() => {
        if (!enabled) return;
        const identities = new Set(document.blocks.map((block) => `${scopeId}-${block.props.id}`));
        function retainDestinations() {
            for (const anchor of window.document.querySelectorAll('a[href]')) {
                if (!(anchor instanceof HTMLAnchorElement)) continue;
                let owner: Element | null = anchor;
                while (owner && !identities.has(owner.id)) owner = owner.parentElement;
                if (!owner && !surface.current?.contains(anchor)) continue;
                const href = anchor.getAttribute('href');
                if (href && !href.startsWith('#')) {
                    destinations.current.set(anchor, href);
                    anchor.setAttribute('href', '#');
                    anchor.removeAttribute('target');
                }
            }
        }
        retainDestinations();
        const observer = new MutationObserver(retainDestinations);
        observer.observe(window.document.body, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ['href'],
        });
        return () => observer.disconnect();
    }, [document, destinations, scopeId, surface, enabled]);
}

function PageCanvasSurface({
    document,
    onNavigate,
}: Readonly<{ document: PageCanvas; onNavigate?: ((href: string) => void) | undefined }>) {
    const surface = useRef<HTMLDivElement>(null);
    const destinations = useRef(new WeakMap<HTMLAnchorElement, string>());
    usePagePortalLinks({ document, destinations, surface, enabled: onNavigate !== undefined });
    return (
        <div className="bg-body" data-bs-theme="light">
            <div
                ref={surface}
                className={[
                    'text-body',
                    responsiveContainerClassName(document.container?.fluid),
                    `p-${document.container?.padding ?? 3}`,
                    `bg-${document.container?.background ?? 'body'}`,
                ]
                    .filter(Boolean)
                    .join(' ')}
                data-bs-theme="light"
                onClick={(event) => {
                    if (onNavigate && event.target instanceof Element) {
                        const anchor = event.target.closest('a[href]');
                        if (anchor && !event.defaultPrevented) {
                            const href =
                                anchor instanceof HTMLAnchorElement
                                    ? (destinations.current.get(anchor) ?? '')
                                    : '';
                            event.preventDefault();
                            if (href && href !== '#') onNavigate(href);
                        }
                    }
                }}
                onSubmit={(event) => event.preventDefault()}
            >
                <ContentCanvasRenderingProvider
                    value={{ blocks: document.blocks, editing: false, timeMs: 0 }}
                >
                    {document.blocks
                        .filter((block) => !layoutParent(block))
                        .map((block) => (
                            <ReadOnlyContentBlock key={block.props.id} block={block} />
                        ))}
                </ContentCanvasRenderingProvider>
            </div>
        </div>
    );
}
export function PageCanvasContent(
    props: Readonly<{ document: PageCanvas; onNavigate?: ((href: string) => void) | undefined }>,
) {
    return (
        <ContentInteractionProvider blocks={props.document.blocks}>
            <PageCanvasSurface {...props} />
        </ContentInteractionProvider>
    );
}
const PageNavigation = createContext<((href: string) => void) | undefined>(undefined);
function PageMarkdownLink({
    href,
    children,
}: Readonly<{ href?: string | undefined; children?: ReactNode }>) {
    const onNavigate = useContext(PageNavigation);
    if (!href) return <span>{children}</span>;
    if (!onNavigate)
        return (
            <a href={href} data-simulator-action={`page-link:${href}`}>
                {children}
            </a>
        );
    return (
        <button
            type="button"
            className="btn btn-link p-0 align-baseline border-0"
            data-simulator-action={`page-link:${href}`}
            onClick={() => onNavigate(href)}
        >
            {children}
        </button>
    );
}
const pageMarkdownComponents = { a: PageMarkdownLink };
/** Authoring preview and pinned simulator playback share one content renderer. */
export function PageContent({
    content,
    onNavigate,
}: Readonly<{ content: string; onNavigate?: ((href: string) => void) | undefined }>) {
    const document = readPageCanvas(content);
    return document ? (
        <PageCanvasContent document={document} onNavigate={onNavigate} />
    ) : (
        <PageNavigation.Provider value={onNavigate}>
            <MarkdownContent components={pageMarkdownComponents}>{content}</MarkdownContent>
        </PageNavigation.Provider>
    );
}
