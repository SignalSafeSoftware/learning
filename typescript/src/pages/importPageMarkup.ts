import { authoringUuid } from '@signalsafe/content-editor-react/authoringUuid';
import {
    createBootstrapBlock,
    type BootstrapBlock,
} from '@signalsafe/content-editor-react/bootstrapRegistry';

/** Translate existing Page markup into the editor's canonical components without discarding content. */
export function importPageMarkup(
    html: string,
    identity: string,
    parentId?: string,
): BootstrapBlock[] {
    const body = new DOMParser().parseFromString(html, 'text/html').body;
    let first = true;
    const nextId = () => {
        if (first) {
            first = false;
            return identity;
        }
        return authoringUuid();
    };
    function children(owner: Element, parent?: string): BootstrapBlock[] {
        return Array.from(owner.childNodes).flatMap((node) => {
            if (node.nodeType === Node.TEXT_NODE && !node.textContent?.trim()) return [];
            const id = nextId();
            if (node instanceof Element && (node.tagName === 'UL' || node.tagName === 'OL')) {
                const list = createBootstrapBlock('ContentList', id, parent);
                return [
                    { ...list, props: { ...list.props, ordered: node.tagName === 'OL' } },
                    ...children(node, id),
                ];
            }
            if (node instanceof Element && node.tagName === 'LI') {
                const item = createBootstrapBlock('ContentListItem', id, parent);
                const text = createBootstrapBlock('Text', nextId(), id);
                return [
                    item,
                    {
                        ...text,
                        props: {
                            ...text.props,
                            text: node.innerHTML,
                            format: 'html' as const,
                            element: 'span' as const,
                        },
                    },
                ];
            }
            const element = node instanceof Element ? node.tagName.toLowerCase() : 'span';
            const supported = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'div', 'span'] as const;
            const tag = supported.find((tag) => tag === element);
            const inline =
                node instanceof Element &&
                ['a', 'strong', 'em', 'code', 'u', 'br'].includes(element);
            if (!tag && !inline)
                throw new Error(
                    'This Page requires an unsupported markup migration. Its saved content is preserved.',
                );
            let markup = node.textContent ?? '';
            if (node instanceof Element) markup = inline ? node.outerHTML : node.innerHTML;
            const text = createBootstrapBlock('Text', id, parent);
            return [
                {
                    ...text,
                    props: {
                        ...text.props,
                        text: markup,
                        format: 'html' as const,
                        element: tag ?? 'span',
                    },
                },
            ];
        });
    }
    return children(body, parentId);
}
