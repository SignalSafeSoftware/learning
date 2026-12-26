import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type DragEvent,
    type ReactNode,
} from 'react';
import { blockLabel } from '@signalsafe/content-editor-react/authoringActions';
import { ContentEditor, useContentEditor } from '@signalsafe/content-editor-react/ContentEditor';
import type { PuckSlideData, PuckSlideSlotData, SlideCanvasConfig } from './slideCanvasTypes.js';
import { nativeSlideMoves, type Destination } from './nativeSlideMove.js';
import { fromCanvasData, toCanvasData } from './slideProjection.js';
export { fromCanvasData, toCanvasData } from './slideProjection.js';

function canvasOwner(node: Element) {
    const element = node.closest<HTMLElement>('[data-block-id],[data-canvas-component]');
    return { element, id: element?.dataset.blockId ?? element?.dataset.canvasComponent ?? '' };
}

function dropTarget(event: DragEvent, destinations: Destination[]) {
    const { target } = event.nativeEvent;
    if (!(target instanceof Element)) return;
    const { element, id } = canvasOwner(target);
    const rect = element?.getBoundingClientRect();
    const ratio = rect?.height ? (event.clientY - rect.top) / rect.height : 0.5;
    const matches = destinations.filter(({ target }) => target === id);
    if (ratio >= 0.25 && ratio <= 0.75) {
        const inside = matches.find(({ placement }) => placement === 'inside');
        if (inside) return inside;
    }
    return matches.find(({ placement }) => placement === (ratio < 0.5 ? 'before' : 'after'));
}

type CanvasProps = Readonly<{
    config: SlideCanvasConfig;
    data: PuckSlideData;
    selectedId: string;
    onSelect: (id: string) => void;
    onChange: (data: PuckSlideData, label?: string) => void;
}>;
export function InteractiveSlideCanvas({
    data,
    selectedId,
    onSelect,
    onChange,
    config,
}: CanvasProps) {
    const [rejectionRevision, setRejectionRevision] = useState(0);
    const projected = useMemo(() => toCanvasData(data), [data]);
    const accept = useCallback(
        (next: PuckSlideSlotData) => {
            const restored = fromCanvasData(next, data);
            // The host owns insertion and deletion.
            // Ignore stale callbacks that would resurrect externally deleted blocks.
            if (restored?.content.length !== data.content.length)
                setRejectionRevision((revision) => revision + 1);
            else if (JSON.stringify(restored) !== JSON.stringify(data))
                onChange(restored, 'Component moved');
        },
        [data, onChange],
    );
    return (
        <ContentEditor
            config={config}
            moves={false}
            renderSurface={(surface) => (
                <SlideMovement selectedId={selectedId} data={data} onChange={onChange}>
                    {surface}
                </SlideMovement>
            )}
            data={projected}
            selectedId={selectedId === '__simulator__' ? null : selectedId}
            onSelect={onSelect}
            rejectionRevision={rejectionRevision}
            onChange={accept}
            onMove={accept}
        />
    );
}

function SlideMovement({
    data,
    selectedId,
    onChange,
    children,
}: Pick<CanvasProps, 'data' | 'selectedId' | 'onChange'> & { children: ReactNode }) {
    const { canMove, isCurrent, select } = useContentEditor();
    const trigger = useRef<HTMLButtonElement>(null);
    const surface = useRef<HTMLDivElement>(null);
    const locked = data.root.readOnly?.slideBlocks || selectedId === '__simulator__';
    const moves = useMemo(
        () => nativeSlideMoves(data.content, locked ? '' : selectedId),
        [data.content, selectedId, locked],
    );
    const permitted = (destination: Destination) => {
        const parent = moves.parentOf(destination);
        return canMove(selectedId, parent ?? null, parent ? 'childBlocks' : 'slideBlocks');
    };
    const destinations = moves.destinations.filter(permitted);
    const [pending, setPending] = useState<{
        moves: typeof moves;
        dragging: boolean;
        isCurrent: () => boolean;
    }>();
    const [status, setStatus] = useState('');
    const [target, setTarget] = useState<Destination>();
    const active =
        pending?.moves === moves &&
        destinations.length > 0 &&
        (!target || destinations.includes(target));
    if (pending && !active) setPending(undefined);
    const dragging = active && pending.dragging;
    useEffect(() => {
        const canvas = surface.current;
        if (!canvas || !active || !target) return;
        const indicator =
            Array.from(canvas.querySelectorAll<HTMLElement>('[data-block-id]')).find(
                (node) => node.dataset.blockId === target.target,
            ) ?? canvas;
        indicator.dataset.lessonDrop = target.placement;
        return () => {
            delete indicator.dataset.lessonDrop;
        };
    }, [active, target]);
    const finish = (message: string) => {
        setStatus(message);
        setPending(undefined);
        setTarget(undefined);
        trigger.current?.focus();
    };
    const commit = (destination: Destination | undefined) => {
        // Recheck the gesture's starting authority and the live destination at commit.
        const updated =
            destination &&
            pending?.isCurrent() &&
            permitted(destination) &&
            moves.move(data, destination);
        finish(updated ? 'Move requested.' : 'Component unchanged.');
        if (updated) onChange(updated, 'Component moved');
    };
    const describe = ({ target: id, placement }: Destination) => {
        const index = data.content.findIndex((block) => block.props.id === id);
        const block = data.content[index];
        return block ? `${placement} ${index + 1}. ${blockLabel(block)}` : 'End of slide';
    };
    // Delegate selection to the focused block or clicked canvas background.
    // The workspace handles its own selections first. Embedded controls own their keys.
    const selectTarget = (node: EventTarget) => {
        if (
            !(node instanceof Element) ||
            node.closest(
                '[data-canvas-control],button,select,input,textarea,a[href],[role=tab],[role=button],[contenteditable=true]',
            )
        )
            return;
        select(canvasOwner(node).id);
    };
    return (
        <div
            onClickCapture={(event) => selectTarget(event.target)}
            onKeyDownCapture={(event) => {
                if (active && event.key === 'Escape') {
                    event.stopPropagation();
                    event.preventDefault();
                    finish('Move cancelled.');
                } else if (event.key === 'Enter') selectTarget(event.target);
            }}
        >
            <fieldset
                className="d-flex flex-wrap gap-2 align-items-center"
                data-canvas-control="true"
                aria-label="Move selected component"
            >
                <button
                    ref={trigger}
                    type="button"
                    className="btn btn-outline-secondary"
                    disabled={!destinations.length}
                    draggable={!!destinations.length}
                    onClick={() => {
                        setPending({ moves, isCurrent, dragging: false });
                        setTarget(undefined);
                        setStatus('');
                    }}
                    onDragStart={(event) => {
                        if (!destinations.length) {
                            event.preventDefault();
                            return;
                        }
                        event.dataTransfer.setData('application/x-lesson-move', 'move');
                        event.dataTransfer.effectAllowed = 'move';
                        setPending({ moves, isCurrent, dragging: true });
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
                            value={target ? destinations.indexOf(target) : ''}
                            onChange={(event) => {
                                setPending({ moves, isCurrent, dragging: false });
                                setTarget(destinations[event.currentTarget.selectedIndex - 1]);
                            }}
                        >
                            <option value="">Choose destination</option>
                            {destinations.map((destination, index) => (
                                <option
                                    key={`${destination.placement}:${destination.target}`}
                                    value={index}
                                >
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
                <output>{dragging && target ? describe(target) : status}</output>
            </fieldset>
            <div
                ref={surface}
                onDragOver={(event) => {
                    if (!dragging) return;
                    event.preventDefault();
                    const next = dropTarget(event, moves.destinations);
                    setTarget(next && permitted(next) ? next : undefined);
                }}
                onDrop={(event) => {
                    if (!dragging) return;
                    event.preventDefault();
                    commit(dropTarget(event, moves.destinations));
                }}
            >
                {children}
            </div>
        </div>
    );
}
