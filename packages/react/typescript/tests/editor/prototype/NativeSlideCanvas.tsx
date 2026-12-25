import { useMemo, useRef, useState, type DragEvent } from 'react';
import { blockLabel } from '@signalsafe/content-editor-react/authoringActions';
import {
    bootstrapBlockDefinition,
    isBootstrapBlock,
} from '@signalsafe/content-editor-react/bootstrapRegistry';
import {
    BootstrapSurface,
    ReadOnlyContentBlock,
} from '@signalsafe/content-editor-react/ContentCanvasRendering';
import { layoutParent } from '@signalsafe/content-editor-react/layout';
import { CanvasImage, ColumnResizeHandle } from '../../../src/lessons/editor/CanvasLayoutTools.js';
import { SlideRoot } from '../../../src/lessons/editor/SlideRoot.js';
import type { PuckSlideData } from '../../../src/lessons/editor/slideCanvasTypes.js';
import { nativeSlideMoves, validNativeSlide, type Destination } from './nativeSlideMove.js';

type CanvasProps = Readonly<{
    data: PuckSlideData;
    selectedId: string;
    onChange: (data: PuckSlideData, label: string) => void;
}>;

function dropTarget(event: DragEvent, destinations: Destination[]) {
    if (!(event.target instanceof Element)) return;
    const element = event.target.closest<HTMLElement>('[data-block-id]');
    const id = element?.dataset.blockId ?? '';
    const rect = element?.getBoundingClientRect();
    const ratio = rect?.height ? (event.clientY - rect.top) / rect.height : 0.5;
    const matches = destinations.filter(({ target }) => target === id);
    if (ratio >= 0.25 && ratio <= 0.75) {
        const inside = matches.find(({ placement }) => placement === 'inside');
        if (inside) return inside;
    }
    return matches.find(({ placement }) => placement === (ratio < 0.5 ? 'before' : 'after'));
}

/** Selected only by the isolated test host. The real workspace owns edits and undo. */
export function InteractiveSlideCanvas({ data, selectedId, onChange }: CanvasProps) {
    const trigger = useRef<HTMLButtonElement>(null);
    const valid = useMemo(() => validNativeSlide(data), [data]);
    const moves = useMemo(
        () => (valid ? nativeSlideMoves(data.content, selectedId) : null),
        [valid, data.content, selectedId],
    );
    const [pending, setPending] = useState<{ moves: typeof moves; dragging: boolean }>();
    const [status, setStatus] = useState('');
    const [target, setTarget] = useState<Destination>();
    if (!moves) return <p role="alert">This slide cannot be edited safely.</p>;
    const active = pending?.moves === moves;
    const dragging = active && pending.dragging;
    const finish = (message: string) => {
        setStatus(message);
        setPending(undefined);
        setTarget(undefined);
        trigger.current?.focus();
    };
    const commit = (destination: Destination | undefined) => {
        const updated = destination && moves.move(data, destination);
        finish(updated ? 'Move requested.' : 'Component unchanged.');
        if (updated) onChange(updated, 'Component moved');
    };
    const describe = ({ target: id, placement }: Destination) => {
        const index = data.content.findIndex((block) => block.props.id === id);
        const block = data.content[index];
        return block ? `${placement} ${index + 1}. ${blockLabel(block)}` : 'End of slide';
    };
    function children(parent?: string) {
        return data.content
            .filter((block) => layoutParent(block) === parent)
            .map((block) => {
                const id = block.props.id;
                const selected = id === selectedId || undefined;
                if (block.type === 'Image')
                    return (
                        <div key={id} data-block-id={id} data-selected={selected}>
                            <CanvasImage {...block.props} />
                        </div>
                    );
                if (!isBootstrapBlock(block))
                    return <ReadOnlyContentBlock key={id} block={block} />;
                return (
                    <BootstrapSurface
                        key={id}
                        block={block}
                        data-block-id={id}
                        data-selected={selected}
                        data-narration-segment={'text' in block.props ? 'intro' : undefined}
                    >
                        {bootstrapBlockDefinition(block.type).allowedChildren.length ? (
                            <>
                                {children(id)}
                                {block.type === 'Column' && <ColumnResizeHandle id={id} />}
                            </>
                        ) : undefined}
                    </BootstrapSurface>
                );
            });
    }
    return (
        <div
            onKeyDown={(event) => {
                if (active && event.key === 'Escape') {
                    event.stopPropagation();
                    event.preventDefault();
                    finish('Move cancelled.');
                }
            }}
        >
            <div
                className="d-flex flex-wrap gap-2 align-items-center"
                role="group"
                aria-label="Move selected component"
            >
                <button
                    ref={trigger}
                    type="button"
                    className="btn btn-outline-secondary"
                    disabled={!moves.destinations.length}
                    draggable={!!moves.destinations.length}
                    onClick={() => {
                        setPending({ moves, dragging: false });
                        setTarget(undefined);
                        setStatus('');
                    }}
                    onDragStart={(event) => {
                        event.dataTransfer.setData('application/x-lesson-move', 'move');
                        event.dataTransfer.effectAllowed = 'move';
                        setPending({ moves, dragging: true });
                        setTarget(undefined);
                        setStatus('');
                    }}
                    onDragEnd={() => {
                        if (dragging) finish('Move cancelled.');
                    }}
                >
                    Move component
                </button>
                {active && !dragging && (
                    <>
                        <select
                            aria-label="Move destination"
                            className="form-select w-auto"
                            value={target ? moves.destinations.indexOf(target) : ''}
                            onChange={(event) =>
                                setTarget(moves.destinations[event.currentTarget.selectedIndex - 1])
                            }
                        >
                            <option value="">Choose destination</option>
                            {moves.destinations.map((destination, index) => (
                                <option key={index} value={index}>
                                    {describe(destination)}
                                </option>
                            ))}
                        </select>
                        <button
                            className="btn btn-primary"
                            type="button"
                            disabled={!target}
                            onClick={() => commit(target)}
                        >
                            Move here
                        </button>
                        <button
                            className="btn btn-outline-secondary"
                            type="button"
                            onClick={() => finish('Move cancelled.')}
                        >
                            Cancel move
                        </button>
                    </>
                )}
                <span role="status">{dragging && target ? describe(target) : status}</span>
            </div>
            <div
                onDragOver={(event) => {
                    if (!dragging) return;
                    event.preventDefault();
                    setTarget(dropTarget(event, moves.destinations));
                }}
                onDrop={(event) => {
                    if (!dragging) return;
                    event.preventDefault();
                    commit(dropTarget(event, moves.destinations));
                }}
            >
                <SlideRoot id="root" container={data.root.props?.container}>
                    {children()}
                </SlideRoot>
            </div>
        </div>
    );
}
