import {
    ContentCanvasRenderingProvider,
    ReadOnlyContentBlock,
} from '@signalsafe/content-editor-react/ContentCanvasRendering';
import { slideFields, calloutTimingFields } from './puckFields.js';
import { authoringConfig } from './slideCanvasConfig.js';
import {
    ContentAuthoringWorkspace,
    type CanvasData,
    type ContentCanvasRenderState,
    type ContentWorkspaceExtension,
} from '@signalsafe/content-editor-react/ContentAuthoringWorkspace';
import type { ContentBlock } from '@signalsafe/content-editor-react/contentModel';
import { requiredItem } from './requiredItem.js';
import { ComponentPickerIcon } from '@signalsafe/content-editor-react/ComponentPickerIcon';
import { EditorPanel } from '@signalsafe/content-editor-react/EditorPanel';
import { slideContentPolicy, slideActions } from './slideContentPolicy.js';
import type { ZodError } from 'zod';
import { SlideInteractionProvider } from '@signalsafe/slide-editor-react/SlideInteractions';
import { InteractiveSlideCanvas } from './PuckCanvasAdapter.js';
import type { PuckSlideData, SlideCanvasRootProps as SlideRootProps } from './slideCanvasTypes.js';
import {
    ViewportSelect,
    viewportWidth,
    type SlideViewport,
} from '@signalsafe/slide-editor-react/ResponsiveViewport';
import { focusIssueField } from './qualityIssues.js';
import { CanvasToolsContext, ColumnResizeHandle } from './CanvasLayoutTools.js';
import { AuthoringNumberField } from '@signalsafe/content-editor-react/NumericDraftField';
import { layoutParent as parentId } from '@signalsafe/content-editor-react/layout';
import { validateSlideContent } from './slideDocument.js';
import FormModule from '#bootstrap/Form';
const Form = FormModule.default ?? FormModule;
import { ImageAssetPicker } from './ImageAssetPicker.js';
import { EditorActionIcon } from '@signalsafe/content-editor-react/EditorActionIcon';
import type {
    LessonSlide,
    PuckSlideContentInput,
    SlideSimulatorLayoutInput as SlideSimulatorSettings,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import {
    DEFAULT_SIMULATOR_LAYOUT,
    SimulatorLayout,
    SimulatorSlot,
    SlideRoot,
} from './SlideRoot.js';
import { useMemo, type ReactNode, type ContextType } from 'react';

import {
    zPuckSlideContentInput,
    zSlideSimulatorLayoutInput,
} from '@signalsafe/learning-core/content/lessonContracts/zod';
const CORE_COMPONENT_TYPES = ['Heading', 'Paragraph', 'Callout', 'Simulator'] as const;
type CorePaletteType = (typeof CORE_COMPONENT_TYPES)[number];
const CORE_PALETTE_TYPE_SET: ReadonlySet<string> = new Set(CORE_COMPONENT_TYPES);
function isCorePaletteType(type: string): type is CorePaletteType {
    return CORE_PALETTE_TYPE_SET.has(type);
}
function simulatorSettings(data: PuckSlideData): SlideSimulatorSettings {
    const result = zSlideSimulatorLayoutInput.safeParse(data.root.props?.simulator ?? {});
    return result.success ? result.data : DEFAULT_SIMULATOR_LAYOUT;
}

type SlideBlock = PuckSlideContentInput['content'][number];

/** Shared first-frame/learner rendering, without mounting an editor or a live device session. */
export function LessonSlidePreview({
    data,
    timeMs = 0,
    simulator,
    resetKey,
    playbackActive,
    onNavigate,
    canNavigate,
}: Readonly<{
    data: PuckSlideData;
    timeMs?: number;
    simulator?: ReactNode;
    resetKey?: string | number;
    playbackActive?: boolean;
    onNavigate?: (direction: 'next' | 'previous') => void;
    canNavigate?: { next: boolean; previous: boolean };
}>) {
    const layout = useMemo(() => simulatorSettings(data), [data]);
    const rendering = useMemo(
        () => ({ blocks: data.content, timeMs, editing: false }),
        [data.content, timeMs],
    );
    return (
        <SimulatorLayout.Provider value={layout}>
            <SimulatorSlot.Provider value={simulator}>
                <SlideInteractionProvider
                    {...(playbackActive === undefined ? {} : { playbackActive: playbackActive })}
                    {...(resetKey === undefined ? {} : { resetKey: resetKey })}
                    blocks={data.content}
                    {...(onNavigate === undefined ? {} : { onNavigate })}
                    {...(canNavigate === undefined ? {} : { canNavigate })}
                >
                    <ContentCanvasRenderingProvider value={rendering}>
                        <SlideRoot id="root" container={data.root.props?.container}>
                            {data.content
                                .filter((block) => !parentId(block))
                                .map((block) => (
                                    <ReadOnlyContentBlock key={block.props.id} block={block} />
                                ))}
                        </SlideRoot>
                    </ContentCanvasRenderingProvider>
                </SlideInteractionProvider>
            </SimulatorSlot.Provider>
        </SimulatorLayout.Provider>
    );
}

function LessonInteractiveCanvas({
    data,
    selectedId,
    onSelect,
    onChange,
}: Readonly<{
    data: PuckSlideData;
    selectedId: string;
    onSelect: (id: string) => void;
    onChange: (data: PuckSlideData, label?: string) => void;
}>) {
    const config = useMemo(() => authoringConfig(selectedId), [selectedId]);
    return (
        <InteractiveSlideCanvas
            config={config}
            data={data}
            selectedId={selectedId}
            onSelect={onSelect}
            onChange={onChange}
        />
    );
}

const WORKSPACE_VIEWPORT = {
    defaultValue: 'full' as const,
    width: viewportWidth,
    control: (value: SlideViewport, onChange: (value: SlideViewport) => void) => (
        <ViewportSelect label="Canvas width" value={value} onChange={onChange} />
    ),
};

function renderSimulatorOutline(
    rowNumber: number,
    {
        selectedId,
        selectBlock,
        remove,
    }: Parameters<ContentWorkspaceExtension<SlideRootProps>['outline']>[0],
) {
    return (
        <div className={`editor-list-row${selectedId === '__simulator__' ? ' selected' : ''}`}>
            <button
                type="button"
                className="block-row editor-list-item"
                style={{ paddingLeft: '2rem' }}
                aria-label={`${rowNumber}. Simulator`}
                title="Simulator"
                aria-pressed={selectedId === '__simulator__'}
                onClick={() => selectBlock('__simulator__')}
            >
                <span className="content-outline-icon">
                    <ComponentPickerIcon type="Simulator" />
                </span>
                <span className="content-outline-selector text-truncate">Simulator</span>
            </button>
            {selectedId === '__simulator__' && (
                <div className="list-row-actions">
                    <button
                        type="button"
                        className="editor-icon-action"
                        aria-label="Delete block"
                        title="Delete block"
                        onClick={() => {
                            remove();
                            selectBlock('');
                        }}
                    >
                        <EditorActionIcon action="delete" />
                    </button>
                </div>
            )}
        </div>
    );
}

function renderSimulatorProperties(
    layout: SlideSimulatorSettings,
    simulatorSource: ReactNode,
    simulatorEventsRef: (element: HTMLDivElement | null) => void,
    update: (patch: Partial<SlideSimulatorSettings>) => void,
) {
    return (
        <>
            <EditorPanel fields={false} title={<>Simulator</>}>
                <div className="editor-panel-fields">
                    {simulatorSource}
                    <Form.Label>
                        Size
                        <Form.Select
                            aria-label="Simulator size"
                            value={layout.size}
                            onChange={(event) => {
                                const result = zSlideSimulatorLayoutInput.shape.size.safeParse(
                                    event.target.value,
                                );
                                if (result.success) update({ size: result.data });
                            }}
                        >
                            {['small', 'medium', 'large'].map((value) => (
                                <option key={value} value={value}>
                                    {value.charAt(0).toUpperCase() + value.slice(1)}
                                </option>
                            ))}
                        </Form.Select>
                    </Form.Label>
                    <Form.Label>
                        Position
                        <Form.Select
                            aria-label="Simulator position"
                            value={layout.position}
                            onChange={(event) => {
                                const result = zSlideSimulatorLayoutInput.shape.position.safeParse(
                                    event.target.value,
                                );
                                if (result.success) update({ position: result.data });
                            }}
                        >
                            {['left', 'right'].map((value) => (
                                <option key={value} value={value}>
                                    {value.charAt(0).toUpperCase() + value.slice(1)}
                                </option>
                            ))}
                        </Form.Select>
                    </Form.Label>
                </div>
            </EditorPanel>
            <div ref={simulatorEventsRef} />
        </>
    );
}

export function PuckSlideEditor({
    properties,
    jsonEditor,
    addOpen,
    onCloseAdd,
    data,
    active = true,
    slideId,
    onChange,
    editing,
    readOnly = false,
    timeMs,
    transition,
    simulator,
    inspectorTarget,
    treeTarget,
    settings,
    narrationSettingsRef,
    slideSelectionKey,
    issueTarget,
    previewViewport,
    onViewportChange,
    onCopyBlock,
    onOverflowChange,
    simulatorEventsRef,
    simulatorSource,
    timelineOverlay,
    interactionResetKey,
    playbackActive,
    onNavigate,
    canNavigate,
}: Readonly<{
    active?: boolean;
    interactionResetKey?: string | number;
    playbackActive?: boolean;
    onNavigate?: (direction: 'next' | 'previous') => void;
    canNavigate?: { next: boolean; previous: boolean };
    properties?: ReactNode;
    jsonEditor?: ReactNode;
    addOpen: boolean;
    onCloseAdd: () => void;
    simulatorEventsRef: (element: HTMLDivElement | null) => void;
    simulatorSource?: ReactNode;
    timelineOverlay?: ReactNode;
    slideSelectionKey: number;
    issueTarget?: { id: string; revision: number; field?: string };
    previewViewport?: SlideViewport;
    onViewportChange?: (viewport: SlideViewport) => void;
    onCopyBlock?: (id: string) => void;
    onOverflowChange?: (ids: string[]) => void;
    narrationSettingsRef: (element: HTMLDivElement | null) => void;
    settings: ReactNode;
    inspectorTarget: HTMLElement | null;
    treeTarget: HTMLElement | null;
    slideId: string;
    data: PuckSlideData;
    onChange: (data: PuckSlideData, label?: string, group?: string) => void;
    editing: boolean;
    readOnly?: boolean;
    timeMs: number;
    transition: LessonSlide['transition'];
    simulator: ReactNode;
}>) {
    const layout = useMemo(() => simulatorSettings(data), [data]);
    const withSimulator = (patch: Partial<SlideSimulatorSettings>): CanvasData<SlideRootProps> => ({
        ...data,
        root: {
            ...data.root,
            props: { ...data.root.props, simulator: { ...layout, ...patch } },
        },
    });
    const animationFrames = useMemo(
        () => (transition === 'none' ? undefined : transitionFrames(transition)),
        [transition],
    );
    return (
        <SimulatorLayout.Provider value={layout}>
            <SimulatorSlot.Provider value={simulator}>
                <ContentAuthoringWorkspace<SlideRootProps, SlideViewport>
                    active={active}
                    addOpen={addOpen}
                    onCloseAdd={onCloseAdd}
                    properties={properties}
                    jsonEditor={jsonEditor}
                    data={{ ...data, root: { ...data.root, props: data.root.props ?? {} } }}
                    slideId={slideId}
                    onChange={onChange}
                    inspectorTarget={inspectorTarget}
                    treeTarget={treeTarget}
                    settings={settings}
                    slideSelectionKey={slideSelectionKey}
                    {...(issueTarget === undefined ? {} : { issueTarget: issueTarget })}
                    {...(previewViewport === undefined ? {} : { previewViewport: previewViewport })}
                    {...(onViewportChange === undefined
                        ? {}
                        : { onViewportChange: onViewportChange })}
                    {...(onCopyBlock === undefined ? {} : { onCopyBlock: onCopyBlock })}
                    {...(onOverflowChange === undefined
                        ? {}
                        : { onOverflowChange: onOverflowChange })}
                    timelineOverlay={timelineOverlay}
                    editing={editing}
                    readOnly={readOnly}

                    validate={(next) => {
                        const result = validateSlideContent(next);
                        return result.success
                            ? { success: true }
                            : { success: false, message: parseFailureMessage(result.error) };
                    }}
                    parse={(next) => {
                        const result = zPuckSlideContentInput.safeParse(next);
                        return result.success
                            ? { success: true, data: result.data }
                            : { success: false, message: parseFailureMessage(result.error) };
                    }}
                    policy={slideContentPolicy}
                    coreTypes={['Heading', 'Paragraph', 'Callout']}
                    paletteLabel="Lesson"
                    actions={slideActions}
                    createBlock={(type, id, parent) =>
                        isCorePaletteType(type) && type !== 'Simulator'
                            ? createCoreBlock(type, id, parent)
                            : undefined
                    }
                    renderImagePicker={(hasImage, onSelect) => (
                        <ImageAssetPicker active={active} hasImage={hasImage} onSelect={onSelect} />
                    )}
                    renderBlockFields={calloutFields}
                    settingsTitle="Slide settings"
                    settingsExtra={
                        <section aria-label="Lesson narration">
                            <p className="small text-muted">
                                Narration reads the slide content. Voice and narration preferences
                                apply to the lesson; slide duration is set in the inspector.
                            </p>
                            <div ref={narrationSettingsRef} />
                        </section>
                    }
                    viewport={WORKSPACE_VIEWPORT}
                    {...(animationFrames === undefined
                        ? {}
                        : { transitionFrames: animationFrames })}
                    transitionName={transition}
                    focusIssueField={focusIssueField}
                    maxBlocks={100}
                    titleField={slideFields.title}
                    extension={{
                        id: '__simulator__',
                        label: 'Simulator',
                        visible: Boolean(data.root.props?.simulator?.visible),
                        enable: (change) => change(withSimulator({ visible: true })),
                        remove: (change) => change(withSimulator({ visible: false })),
                        outline: (state) => renderSimulatorOutline(data.content.length + 1, state),
                        properties: (change) =>
                            renderSimulatorProperties(
                                layout,
                                simulatorSource,
                                simulatorEventsRef,
                                (patch) => change(withSimulator(patch)),
                            ),
                    }}
                    renderCanvas={(state) => <LessonAuthoringCanvas {...state} />}
                >
                    <LessonSlidePreview
                        data={data}
                        timeMs={timeMs}
                        simulator={simulator}
                        {...(interactionResetKey === undefined
                            ? {}
                            : { resetKey: interactionResetKey })}
                        {...(playbackActive === undefined
                            ? {}
                            : { playbackActive: playbackActive })}
                        {...(onNavigate === undefined ? {} : { onNavigate: onNavigate })}
                        {...(canNavigate === undefined ? {} : { canNavigate: canNavigate })}
                    />
                </ContentAuthoringWorkspace>
            </SimulatorSlot.Provider>
        </SimulatorLayout.Provider>
    );
}

/** Called only for an unsuccessful safeParse, whose producer has emitted an issue. */
function parseFailureMessage(error: ZodError): string {
    const firstIssue = requiredItem(error.issues, 0);
    return firstIssue.message;
}

function transitionFrames(transition: LessonSlide['transition']): Keyframe[] {
    if (transition === 'slide')
        return [
            { opacity: 0, transform: 'translateX(25px)' },
            { opacity: 1, transform: 'translateX(0)' },
        ];
    if (transition === 'zoom')
        return [
            { opacity: 0, transform: 'scale(.96)' },
            { opacity: 1, transform: 'scale(1)' },
        ];
    return [{ opacity: 0 }, { opacity: 1 }];
}
type CoreBlockType = Exclude<CorePaletteType, 'Simulator'>;
function createCoreBlock(
    type: CoreBlockType,
    id: string,
    column: SlideBlock | undefined,
): SlideBlock {
    const owner = column ? { parentId: column.props.id } : {};
    if (type === 'Callout') {
        return {
            type,
            props: {
                id,
                ...owner,
                text: 'Timed content',
                showAfterSeconds: 6,
                hideAfterSeconds: 13,
            },
        };
    }
    return {
        type,
        props: { id, ...owner, text: type === 'Heading' ? 'Slide heading' : 'Lesson text' },
    };
}

function calloutFields(
    selected: ContentBlock,
    {
        data,
        change,
        slideId,
    }: {
        data: CanvasData<SlideRootProps>;
        change: (next: CanvasData<SlideRootProps>, label?: string, group?: string) => boolean;
        slideId: string;
    },
) {
    return (
        <>
            {' '}
            {selected.type === 'Callout' && (
                <fieldset>
                    <legend className="h6">Callout timing</legend>
                    {selected.type === 'Callout' &&
                        (['showAfterSeconds', 'hideAfterSeconds'] as const).map((field) => (
                            <AuthoringNumberField
                                key={field}
                                path={[
                                    'content',
                                    slideId,
                                    'content',
                                    data.content.indexOf(selected),
                                    'props',
                                    field,
                                ]}
                                label={calloutTimingFields[field].label}
                                {...(field === 'hideAfterSeconds' &&
                                selected.props.hideAfterSeconds <= selected.props.showAfterSeconds
                                    ? { error: 'Hide time must be later than show time.' }
                                    : {})}
                                min={0}
                                max={120}
                                step={0.1}
                                value={selected.props[field]}
                                onChange={(value) => {
                                    change({
                                        ...data,
                                        content: data.content.map((block) =>
                                            block === selected
                                                ? {
                                                      ...selected,
                                                      props: {
                                                          ...selected.props,
                                                          [field]: Math.min(
                                                              120,
                                                              Math.max(0, value),
                                                          ),
                                                      },
                                                  }
                                                : block,
                                        ),
                                    });
                                }}
                            />
                        ))}
                </fieldset>
            )}
        </>
    );
}

function LessonAuthoringCanvas({
    data,
    selectedId,
    selectBlock,
    change,
    inline,
    inspectImage,
    addContent,
}: ContentCanvasRenderState<SlideRootProps>) {
    const tools = useMemo<NonNullable<ContextType<typeof CanvasToolsContext>>>(
        () => ({
            data,
            selectedId,
            change: (next, label) =>
                change(
                    {
                        ...next,
                        root: {
                            ...next.root,
                            props: next.root.props ?? {},
                        },
                    },
                    label,
                ),
            inspectImage,
            addContent,
        }),
        [data, selectedId, change, inspectImage, addContent],
    );
    return (
        <ContentCanvasRenderingProvider
            value={{
                blocks: data.content,
                timeMs: 0,
                editing: true,
                inline,
                selectedId,
                onAdd: addContent,
                renderColumnTools: (id) => <ColumnResizeHandle id={id} />,
            }}
        >
            <CanvasToolsContext.Provider value={tools}>
                <SlideInteractionProvider authoring selectedId={selectedId} blocks={data.content}>
                    <LessonInteractiveCanvas
                        data={data}
                        selectedId={selectedId}
                        onSelect={selectBlock}
                        onChange={(next, label) =>
                            change(
                                {
                                    ...next,
                                    root: {
                                        ...next.root,
                                        props: next.root.props ?? {},
                                    },
                                },
                                label,
                            )
                        }
                    />
                </SlideInteractionProvider>
            </CanvasToolsContext.Provider>
        </ContentCanvasRenderingProvider>
    );
}
