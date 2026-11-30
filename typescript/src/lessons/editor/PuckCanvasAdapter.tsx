import { canContainContentBlock } from '@signalsafe/content-editor-react/contentContainment';
import type { Config } from '@puckeditor/core';
import { ContentEditor } from '@signalsafe/content-editor-react/ContentEditor';
import { useMemo, useState } from 'react';
import {
    bootstrapBlockDefinition,
    isBootstrapBlock,
} from '@signalsafe/content-editor-react/bootstrapRegistry';
import { layoutParent } from '@signalsafe/content-editor-react/layout';
import { validateSlideContent } from './slideDocument.js';
import { zPuckSlideContentInput } from '@signalsafe/learning-core/content/lessonContracts/zod';
import type {
    PuckSlideData,
    SlideCanvasSlotComponents,
    SlideCanvasSlotRootProps,
    PuckSlideSlotData,
} from './slideCanvasTypes.js';

function structural(block: PuckSlideData['content'][number]): boolean {
    return (
        block.type === 'Row' ||
        block.type === 'Column' ||
        (isBootstrapBlock(block) && bootstrapBlockDefinition(block.type).allowedChildren.length > 0)
    );
}

function persistedRoot(data: Pick<PuckSlideData, 'root'>) {
    const container = data.root.props?.container;
    return {
        props: {
            title: data.root.props?.title,
            simulator: data.root.props?.simulator,
            ...(container !== undefined ? { container } : {}),
        },
    };
}

/** Slots are an editing projection; persisted documents retain flat identities. */
export function toCanvasData(data: PuckSlideData): PuckSlideSlotData {
    if (Object.hasOwn(data.root.props ?? {}, 'slideBlocks'))
        throw new Error(
            'Cannot project persisted root metadata using the reserved slideBlocks slot.',
        );
    if (
        !validateSlideContent({
            root: persistedRoot(data),
            content: data.content,
        }).success
    )
        throw new Error('Cannot project an invalid slide tree.');
    // A generic clone retains the block discriminant/props relationship while
    // preserving property reads before recursive child projection.
    function withChildBlocks<Block extends PuckSlideData['content'][number]>(block: Block) {
        return { ...block, props: { ...block.props, childBlocks: project(block.props.id) } };
    }
    function project(parent?: string): PuckSlideSlotData['content'] {
        return data.content
            .filter((block) => (parent ? layoutParent(block) === parent : !layoutParent(block)))
            .map((block) => {
                if (block.type === 'Row' || block.type === 'Column') {
                    // Both layout kinds always declare a child slot in the owning config.
                    return withChildBlocks(block);
                }
                const projected: PuckSlideSlotData['content'][number] = { ...block };
                projected.props = { ...block.props };
                if (structural(block)) projected.props.childBlocks = project(block.props.id);
                return projected;
            });
    }
    return {
        root: {
            ...data.root,
            props: { ...data.root.props, slideBlocks: project() },
        },
        content: [],
    };
}

export function fromCanvasData(data: PuckSlideSlotData): PuckSlideData | null {
    // Legacy zones or implicit-root blocks must never be silently discarded.
    if (data.content.length || Object.keys(data.zones ?? {}).length) return null;
    const content: unknown[] = [];
    const seen = new Set<string>();
    function visit(
        blocks: PuckSlideSlotData['content'],
        parent?: PuckSlideSlotData['content'][number],
        depth = 1,
    ): boolean {
        if (blocks.length === 0) return true;
        if (depth > 12 || content.length + blocks.length > 100) return false;
        for (const block of blocks) {
            if (
                content.length >= 100 ||
                seen.has(block.props.id) ||
                !canContainContentBlock(parent?.type, block.type)
            )
                return false;
            seen.add(block.props.id);
            const { childBlocks, ...props } = block.props;
            if ('parentId' in props) delete props.parentId;
            content.push({
                type: block.type,
                props: {
                    ...props,
                    ...(parent ? { parentId: parent.props.id } : {}),
                },
            });
            if (
                Object.hasOwn(block.props, 'childBlocks') &&
                (!structural(block) || !Array.isArray(childBlocks))
            )
                return false;
            if (!visit(childBlocks ?? [], block, depth + 1)) return false;
        }
        return true;
    }
    const projectedRootProps = data.root.props;
    if (!projectedRootProps) return null;
    const roots = projectedRootProps.slideBlocks;
    if (!Array.isArray(roots) || !visit(roots)) return null;
    const { slideBlocks: _slideBlocks, ...rootProps } = projectedRootProps;
    const persisted = { root: { ...data.root, props: rootProps }, content };
    const parsed = zPuckSlideContentInput.safeParse({
        root: persistedRoot(persisted),
        content,
    });
    if (!parsed.success || !validateSlideContent(parsed.data).success) return null;
    const { title, ...parsedRootProps } = parsed.data.root.props;
    return {
        ...parsed.data,
        root: {
            ...data.root,
            props: { ...rootProps, ...parsedRootProps, title },
        },
    };
}

export function InteractiveSlideCanvas({
    data,
    selectedId,
    onSelect,
    onChange,
    config,
}: Readonly<{
    config: Config<SlideCanvasSlotComponents, SlideCanvasSlotRootProps>;
    data: PuckSlideData;
    selectedId: string;
    onSelect: (id: string) => void;
    onChange: (data: PuckSlideData, label?: string) => void;
}>) {
    const [rejectionRevision, setRejectionRevision] = useState(0);
    const projected = useMemo(() => toCanvasData(data), [data]);
    return (
        <ContentEditor
            config={config}
            data={projected}
            selectedId={selectedId === '__simulator__' ? null : selectedId}
            onSelect={onSelect}
            rejectionRevision={rejectionRevision}
            onChange={(next) => {
                const restored = fromCanvasData(next);
                // Puck owns movement only; insertion/deletion belong to the authoring document.
                // Ignore stale callbacks that would resurrect externally deleted blocks.
                const identities = new Set(data.content.map((block) => block.props.id));
                if (
                    restored?.content.length === data.content.length &&
                    restored.content.every((block) => identities.has(block.props.id)) &&
                    JSON.stringify(restored) !== JSON.stringify(data)
                )
                    onChange(restored, 'Component moved');
                else if (
                    restored?.content.length !== data.content.length ||
                    restored.content.some((block) => !identities.has(block.props.id))
                )
                    setRejectionRevision((revision) => revision + 1);
            }}
        />
    );
}
