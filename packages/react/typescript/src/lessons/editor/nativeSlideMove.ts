import { blockFamily } from '@signalsafe/content-editor-react/authoringActions';
import { projectSlide } from './slideProjection.js';
import { layoutParent, orderedSlideBlocks } from '@signalsafe/content-editor-react/layout';
import type { PuckSlideData } from './slideCanvasTypes.js';
import { slideContentPolicy } from './slideContentPolicy.js';

export type Placement = 'before' | 'after' | 'inside';
type Block = PuckSlideData['content'][number];
export type Destination = Readonly<{ target: string; placement: Placement }>;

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
    const parents = new Map<Destination, string | undefined>();
    function allow(parent: Block | undefined, target: string, placement: Placement) {
        if (
            source &&
            slideContentPolicy.canContain(parent?.type, source.type) &&
            !(source.readOnly?.parentId && layoutParent(source) !== parent?.props.id)
        )
            parents.set({ target, placement }, parent?.props.id);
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
        if (data.content !== blocks || !source || !parents.has(destination)) return null;
        const { target, placement } = destination;
        const parentId = parents.get(destination);
        const next = [...rest];
        const index =
            placement === 'inside'
                ? next.length
                : next.findIndex((block) => block.props.id === target);
        next.splice(
            index + Number(placement === 'after'),
            0,
            layoutParent(source) === parentId ? source : reparent(source, parentId),
        );
        const content = orderedSlideBlocks(next);
        if (orderedSlideBlocks(blocks).every((block, i) => block === content[i])) return null;
        const updated = { ...data, content };
        return projectSlide(updated) ? updated : null;
    }
    return {
        destinations: [...parents.keys()],
        parentOf: (destination: Destination) => parents.get(destination),
        move,
    };
}
