import { canContainContentBlock } from '@signalsafe/content-editor-react/contentContainment';
import { ContentEditor } from '@signalsafe/content-editor-react/ContentEditor';
import { useMemo, useState } from 'react';
import {
    bootstrapBlockDefinition,
    isBootstrapBlock,
} from '@signalsafe/content-editor-react/bootstrapRegistry';
import { layoutParent } from '@signalsafe/content-editor-react/layout';
import { validateSlideContent } from './slideDocument.js';
import {
    zLessonSlide,
    zPuckSlideContentInput,
    zSlideSimulatorLayoutInput,
} from '@signalsafe/learning-core/content/lessonContracts/zod';
import type { PuckSlideData, SlideCanvasConfig, PuckSlideSlotData } from './slideCanvasTypes.js';

const CANVAS_ROOT_FIELDS = new Set([
    'title',
    'transition',
    'durationSeconds',
    'container',
    'simulator',
    'slideBlocks',
]);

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

// Editor-only timing bypasses the persisted content schema. Keep it scalar in
// both directions without applying publication limits to unfinished drafts.
function validCanvasTiming({
    transition,
    durationSeconds,
}: Pick<NonNullable<PuckSlideData['root']['props']>, 'transition' | 'durationSeconds'>) {
    return (
        (transition === undefined || zLessonSlide.shape.transition.safeParse(transition).success) &&
        (durationSeconds === undefined || Number.isFinite(durationSeconds))
    );
}

/** Slots contain editable fields; opaque saved values stay in the semantic document. */
export function toCanvasData(data: PuckSlideData): PuckSlideSlotData {
    const props = data.root.props;
    if (Object.hasOwn(props ?? {}, 'slideBlocks'))
        throw new Error(
            'Cannot project persisted root metadata using the reserved slideBlocks slot.',
        );
    if (
        !props?.simulator ||
        props.title === undefined ||
        !validCanvasTiming(props) ||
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
    const simulator = props.simulator;
    return {
        root: {
            ...(data.root.readOnly === undefined ? {} : { readOnly: data.root.readOnly }),
            props: {
                title: props.title,
                ...(Object.hasOwn(props, 'transition') ? { transition: props.transition } : {}),
                ...(Object.hasOwn(props, 'durationSeconds')
                    ? { durationSeconds: props.durationSeconds }
                    : {}),
                ...(Object.hasOwn(props, 'container') ? { container: props.container } : {}),
                simulator: {
                    visible: simulator.visible,
                    size: simulator.size,
                    position: simulator.position,
                },
                slideBlocks: project(),
            },
        },
        content: [],
    };
}

/** Restore saved values only from the current document, matched by stable component identities. */
export function fromCanvasData(
    data: PuckSlideSlotData,
    authoritative: PuckSlideData,
): PuckSlideData | null {
    // Legacy zones or implicit-root blocks must never be silently discarded.
    if (data.content.length || Object.keys(data.zones ?? {}).length) return null;
    const content: unknown[] = [];
    const seen = new Set<string>();
    const originals = new Map(authoritative.content.map((block) => [block.props.id, block]));
    function visit(
        blocks: PuckSlideSlotData['content'],
        parent?: PuckSlideSlotData['content'][number],
        depth = 1,
    ): boolean {
        if (blocks.length === 0) return true;
        if (depth > 12 || content.length + blocks.length > 100) return false;
        for (const block of blocks) {
            const original = originals.get(block.props.id);
            if (
                content.length >= 100 ||
                seen.has(block.props.id) ||
                original?.type !== block.type ||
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
    if (
        projectedRootProps.title === undefined ||
        !validCanvasTiming(projectedRootProps) ||
        Object.keys(projectedRootProps).some((key) => !CANVAS_ROOT_FIELDS.has(key)) ||
        Object.hasOwn(projectedRootProps.simulator ?? {}, 'snapshot')
    )
        return null;
    const layout = zSlideSimulatorLayoutInput.safeParse(projectedRootProps.simulator);
    if (!layout.success) return null;
    const roots = projectedRootProps.slideBlocks;
    if (!Array.isArray(roots) || !visit(roots)) return null;
    const { slideBlocks: _slideBlocks, ...editableRootProps } = projectedRootProps;
    const rootProps = {
        ...authoritative.root.props,
        ...editableRootProps,
        simulator: {
            ...authoritative.root.props?.simulator,
            visible: layout.data.visible,
            size: layout.data.size,
            position: layout.data.position,
        },
    };
    const persisted = { root: { ...authoritative.root, props: rootProps }, content };
    const parsed = zPuckSlideContentInput.safeParse({
        root: persistedRoot(persisted),
        content,
    });
    if (!parsed.success || !validateSlideContent(parsed.data).success) return null;
    const { title, ...parsedRootProps } = parsed.data.root.props;
    return {
        ...parsed.data,
        root: {
            ...authoritative.root,
            props: { ...rootProps, ...parsedRootProps, title, simulator: rootProps.simulator },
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
    config: SlideCanvasConfig;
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
                const restored = fromCanvasData(next, data);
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
