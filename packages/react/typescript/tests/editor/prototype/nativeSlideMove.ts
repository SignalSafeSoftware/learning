import { blockFamily } from '@signalsafe/content-editor-react/authoringActions';
import { assertContentEditorInput } from '@signalsafe/content-editor-react/contentEditorInput';
import { layoutParent, orderedSlideBlocks } from '@signalsafe/content-editor-react/layout';
import { zLessonSlide } from '@signalsafe/learning-core/content/lessonContracts/zod';
import type { PuckSlideData } from '../../../src/lessons/editor/slideCanvasTypes.js';
import { slideContentPolicy } from '../../../src/lessons/editor/slideContentPolicy.js';
import { validateSlideContent } from '../../../src/lessons/editor/slideDocument.js';

export type Placement = 'before' | 'after' | 'inside';
type Block = PuckSlideData['content'][number];
export type Destination = Readonly<{ target: string; placement: Placement }>;

// Only the persisted contract is validated as slide content. Timing and opaque host
// metadata are retained by reference and never interpreted as editable field paths.
export function validNativeSlide(data: PuckSlideData): boolean {
    const props = data.root.props;
    if (
        !props?.simulator ||
        props.title === undefined ||
        Object.hasOwn(props, 'slideBlocks') ||
        Object.keys(data.zones ?? {}).length ||
        data.content.length > 100
    )
        return false;
    const { title, simulator, container, transition, durationSeconds } = props;
    if (
        (transition !== undefined &&
            !zLessonSlide.shape.transition.safeParse(transition).success) ||
        (durationSeconds !== undefined && !Number.isFinite(durationSeconds))
    )
        return false;
    try {
        assertContentEditorInput(
            {
                root: { props: { title, container } },
                content: data.content,
            },
            { components: {} },
        );
        return validateSlideContent({
            root: {
                props: { title, simulator, ...(container !== undefined ? { container } : {}) },
            },
            content: data.content,
        }).success;
    } catch {
        return false;
    }
}

function reparent<T extends Block>(block: T, parentId: string | undefined): T {
    const props = { ...block.props };
    delete props.parentId;
    return { ...block, props: { ...props, ...(parentId ? { parentId } : {}) } };
}

/** Only the moved root changes parent. Descendants follow by ID during traversal. */
export function nativeSlideMoves(blocks: PuckSlideData['content'], sourceId: string) {
    const source = blocks.find((block) => block.props.id === sourceId);
    const excluded = new Set(blockFamily(blocks, sourceId).map((block) => block.props.id));
    const rest = blocks.filter((block) => block !== source);
    const destinations: Destination[] = [];
    function allow(parent: Block | undefined, target: string, placement: Placement) {
        if (
            source &&
            slideContentPolicy.canContain(parent?.type, source.type) &&
            !(source.readOnly?.parentId && layoutParent(source) !== parent?.props.id)
        )
            destinations.push({ target, placement });
    }
    allow(undefined, '', 'inside');
    for (const block of rest) {
        const id = block.props.id;
        if (excluded.has(id)) continue;
        const parent = blocks.find((owner) => owner.props.id === layoutParent(block));
        allow(parent, id, 'before');
        allow(parent, id, 'after');
        allow(block, id, 'inside');
    }
    function move(data: PuckSlideData, destination: Destination): PuckSlideData | null {
        if (data.content !== blocks || !source || !destinations.includes(destination)) return null;
        const { target, placement } = destination;
        const anchor = rest.find((block) => block.props.id === target);
        const parentId =
            placement === 'inside' ? target || undefined : anchor && layoutParent(anchor);
        const next = [...rest];
        const index =
            placement === 'inside'
                ? next.length
                : next.findIndex((block) => block === anchor) + (placement === 'after' ? 1 : 0);
        next.splice(
            index,
            0,
            layoutParent(source) === parentId ? source : reparent(source, parentId),
        );
        const content = orderedSlideBlocks(next);
        if (orderedSlideBlocks(blocks).every((block, i) => block === content[i])) return null;
        const updated = { ...data, content };
        return validNativeSlide(updated) ? updated : null;
    }
    return { destinations, move };
}
