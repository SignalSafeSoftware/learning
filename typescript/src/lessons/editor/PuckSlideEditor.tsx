import {
    ContentCanvasRenderingProvider,
    CanvasText,
    textAppearance,
    TimedCallout,
    BootstrapCanvasBlock,
    CanvasColumn,
    ReadOnlyContentBlock,
    rowFields,
    columnFields,
} from '@signalsafe/content-editor-react/ContentCanvasRendering';
import { bootstrapCanvasConfig } from '@signalsafe/content-editor-react/bootstrapCanvasConfig';

import {
    ContentAuthoringWorkspace,
    type CanvasData,
} from '@signalsafe/content-editor-react/ContentAuthoringWorkspace';
import type { ContentBlock } from '@signalsafe/content-editor-react/contentModel';
import { requiredItem } from './requiredItem.js';
import { ComponentPickerIcon } from '@signalsafe/content-editor-react/ComponentPickerIcon';
import { EditorPanel } from '@signalsafe/content-editor-react/EditorPanel';
import { slideContentPolicy, slideActions } from './slideContentPolicy.js';
import type { ZodError } from 'zod';
import { SlideInteractionProvider } from '@signalsafe/slide-editor-react/SlideInteractions';
import { responsiveContainerClassName } from '@signalsafe/content-editor-react/responsiveLayout';
import {
    slideAppearance,
    spacingStyles,
    headingAppearance,
} from '@signalsafe/content-editor-react/slideAppearance';
import { InteractiveSlideCanvas } from './PuckCanvasAdapter.js';
import type {
    PuckSlideData,
    SlideCanvasComponents as Components,
    SlideCanvasSlotComponents,
    SlideCanvasSlotRootProps,
    SlideCanvasRootProps as SlideRootProps,
} from './slideCanvasTypes.js';
import { headingMarkdown } from '@signalsafe/content-editor-react/headingMarkdown';
import {
    ViewportSelect,
    viewportWidth,
    type SlideViewport,
} from '@signalsafe/slide-editor-react/ResponsiveViewport';
import { focusIssueField } from './qualityIssues.js';
import { CanvasToolsContext, CanvasImage, ColumnResizeHandle } from './CanvasLayoutTools.js';
import { AuthoringNumberField } from '@signalsafe/content-editor-react/NumericDraftField';
import { layoutParent as parentId } from '@signalsafe/content-editor-react/layout';
import { validateSlideContent } from './slideDocument.js';
import ContainerModule from '#bootstrap/Container';
import FormModule from '#bootstrap/Form';
const Container = ContainerModule.default ?? ContainerModule;
const Form = FormModule.default ?? FormModule;
import {
    isBootstrapBlockType,
    type BootstrapBlockType,
} from '@signalsafe/content-editor-react/bootstrapRegistry';
import { IMAGE_DEFAULT_PROPS } from '@signalsafe/content-editor-react/ContentImage';

import { ImageAssetPicker } from './ImageAssetPicker.js';
import { EditorActionIcon } from '@signalsafe/content-editor-react/EditorActionIcon';
import { MarkdownContent } from '@signalsafe/content-editor-react/MarkdownContent';
import { slideFields, markdownField, calloutTimingFields } from './puckFields.js';
import { type Config, type Data } from '@puckeditor/core';
import type {
    LessonSlide,
    PuckSlideContentInput,
    SlideSimulatorLayoutInput as SlideSimulatorSettings,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import { TextSimulatorSlide } from './TextSimulatorSlide.js';
import { createContext, useContext, useMemo, type ReactNode } from 'react';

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
const DEFAULT_SIMULATOR_LAYOUT: SlideSimulatorSettings = {
    visible: true,
    size: 'medium',
    position: 'right',
};
const SimulatorLayout = createContext<SlideSimulatorSettings>(DEFAULT_SIMULATOR_LAYOUT);
function simulatorSettings(data: PuckSlideData): SlideSimulatorSettings {
    const result = zSlideSimulatorLayoutInput.safeParse(data.root.props?.simulator ?? {});
    return result.success ? result.data : DEFAULT_SIMULATOR_LAYOUT;
}

type SlideBlock = PuckSlideContentInput['content'][number];

const SimulatorSlot = createContext<ReactNode>(null);
function SlideRoot({
    children,
    container,
}: Readonly<
    { id: string; children?: ReactNode } & Partial<Record<'container', SlideRootProps['container']>>
>) {
    const simulator = useContext(SimulatorSlot);
    const layout = useContext(SimulatorLayout);
    return (
        <Container
            fluid={container?.fluid ?? true}
            className={`p-${container?.padding ?? 3} bg-${container?.background ?? 'transparent'} lesson-slide-container ${responsiveContainerClassName(container?.fluid ?? true)}`}
        >
            <div
                className={`simulator-placement-${layout.position} simulator-size-${layout.size}${layout.visible ? '' : ' simulator-omitted'}`}
            >
                <TextSimulatorSlide
                    simulator={
                        layout.visible ? <div data-block-id="__simulator__">{simulator}</div> : null
                    }
                >
                    {children}
                </TextSimulatorSlide>
            </div>
        </Container>
    );
}
type RootRenderer = NonNullable<
    NonNullable<Config<SlideCanvasSlotComponents, SlideCanvasSlotRootProps>['root']>['render']
>;
// SlotComponent is a pure render prop. Calling it retains the returned element's
// identity when Puck regenerates the slot function after an external data change.
const renderInteractiveSlideRoot: RootRenderer = (props) => (
    <SlideRoot {...props}>{props.slideBlocks()}</SlideRoot>
);

function childSlot(type: BootstrapBlockType) {
    return {
        type: 'slot' as const,
        allow: [...slideContentPolicy.definition(type).allowedChildren],
    };
}

function authoringConfig(
    selectedId: string,
): Config<SlideCanvasSlotComponents, SlideCanvasSlotRootProps> {
    const config: Config<SlideCanvasSlotComponents, SlideCanvasSlotRootProps> = {
        root: {
            fields: {
                ...slideFields,
                slideBlocks: {
                    type: 'slot',
                    allow: slideContentPolicy.types.filter((type) =>
                        slideContentPolicy.canContain(undefined, type),
                    ),
                },
            },
            render: renderInteractiveSlideRoot,
        },
        components: {
            ...bootstrapCanvasConfig(BootstrapCanvasBlock),
            Row: {
                fields: { ...rowFields, childBlocks: childSlot('Row') },
                defaultProps: { gap: 3, alignment: 'stretch', childBlocks: [] },
                render: BootstrapCanvasBlock,
            },
            Column: {
                inline: true,
                fields: {
                    ...columnFields,
                    parentId: { type: 'text', label: 'Row' },
                    childBlocks: childSlot('Column'),
                },
                defaultProps: { parentId: '', width: 6, mobileWidth: 12, childBlocks: [] },
                render: CanvasColumn,
            },
            Heading: {
                fields: { text: markdownField },
                defaultProps: { text: 'Slide heading' },
                render: ({ id, text, level, alignment, spacing, ...appearance }) => (
                    <div
                        data-block-id={id}
                        data-selected={id === selectedId ? true : undefined}
                        data-narration-segment="intro"
                        aria-label={appearance.ariaLabel ?? undefined}
                        style={spacingStyles(appearance)}
                        className={`${textAppearance({ alignment, spacing })} ${slideAppearance(appearance)}`}
                    >
                        <CanvasText
                            id={id}
                            text={text}
                            type="Heading"
                            {...(level == null ? {} : { headingLevel: level })}
                        >
                            <MarkdownContent
                                components={headingMarkdown(level, headingAppearance(appearance))}
                            >
                                {text}
                            </MarkdownContent>
                        </CanvasText>
                    </div>
                ),
            },
            Paragraph: {
                fields: { text: markdownField },
                defaultProps: { text: 'Add lesson content here.' },
                render: ({ id, text, alignment, spacing, ...appearance }) => (
                    <div
                        data-block-id={id}
                        data-selected={id === selectedId ? true : undefined}
                        aria-label={appearance.ariaLabel ?? undefined}
                        style={spacingStyles(appearance)}
                        className={`slide-paragraph ${textAppearance({ alignment, spacing })} ${slideAppearance(appearance)}`}
                        data-authoring-text-boundary
                        data-narration-segment="intro"
                    >
                        <CanvasText id={id} text={text} type="Paragraph">
                            <MarkdownContent>{text}</MarkdownContent>
                        </CanvasText>
                    </div>
                ),
            },
            Image: {
                fields: {
                    src: { type: 'text', label: 'Image URL' },
                    alt: { type: 'text', label: 'Alt text' },
                    caption: { type: 'text', label: 'Caption' },
                    size: {
                        type: 'select',
                        options: ['small', 'medium', 'large', 'full'].map((value) => ({
                            label: value,
                            value,
                        })),
                    },
                    alignment: {
                        type: 'select',
                        options: ['start', 'center', 'end'].map((value) => ({
                            label: value,
                            value,
                        })),
                    },
                },
                defaultProps: IMAGE_DEFAULT_PROPS,
                render: ({ id, ...props }) => (
                    <div data-block-id={id} data-selected={id === selectedId ? true : undefined}>
                        <CanvasImage id={id} {...props} />
                    </div>
                ),
            },
            Callout: {
                fields: {
                    text: markdownField,
                    ...calloutTimingFields,
                },
                defaultProps: {
                    text: 'Timed content',
                    showAfterSeconds: 6,
                    hideAfterSeconds: 13,
                },
                render: (props) => <TimedCallout {...props} editing selectedId={selectedId} />,
            },
        },
    };
    for (const type of slideContentPolicy.types) {
        if (!isBootstrapBlockType(type) || type === 'Row' || type === 'Column') continue;
        const slot = childSlot(type);
        if (slot.allow.length)
            config.components[type].fields = {
                ...config.components[type].fields,
                childBlocks: slot,
            };
    }
    return config;
}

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
    data: Data<Components, SlideRootProps>;
    onChange: (data: Data<Components, SlideRootProps>, label?: string, group?: string) => void;
    editing: boolean;
    readOnly?: boolean;
    timeMs: number;
    transition: LessonSlide['transition'];
    simulator: ReactNode;
}>) {
    const layout = useMemo(() => simulatorSettings(data), [data]);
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
                        enable: (change) =>
                            change({
                                ...data,
                                root: {
                                    ...data.root,
                                    props: {
                                        ...data.root.props,
                                        simulator: { ...layout, visible: true },
                                    },
                                },
                            }),
                        remove: (change) =>
                            change({
                                ...data,
                                root: {
                                    ...data.root,
                                    props: {
                                        ...data.root.props,
                                        simulator: { ...layout, visible: false },
                                    },
                                },
                            }),
                        outline: ({ selectedId, selectBlock, remove }) => (
                            <div
                                className={`editor-list-row${selectedId === '__simulator__' ? ' selected' : ''}`}
                            >
                                <button
                                    type="button"
                                    className="block-row editor-list-item"
                                    style={{ paddingLeft: '2rem' }}
                                    aria-label={`${data.content.length + 1}. Simulator`}
                                    title="Simulator"
                                    aria-pressed={selectedId === '__simulator__'}
                                    onClick={() => selectBlock('__simulator__')}
                                >
                                    <span className="content-outline-icon">
                                        <ComponentPickerIcon type="Simulator" />
                                    </span>
                                    <span className="content-outline-selector text-truncate">
                                        Simulator
                                    </span>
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
                        ),
                        properties: (change) => (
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
                                                    const result =
                                                        zSlideSimulatorLayoutInput.shape.size.safeParse(
                                                            event.target.value,
                                                        );
                                                    if (result.success)
                                                        change({
                                                            ...data,
                                                            root: {
                                                                ...data.root,
                                                                props: {
                                                                    ...data.root.props,
                                                                    simulator: {
                                                                        ...layout,
                                                                        size: result.data,
                                                                    },
                                                                },
                                                            },
                                                        });
                                                }}
                                            >
                                                {['small', 'medium', 'large'].map((value) => (
                                                    <option key={value} value={value}>
                                                        {value.charAt(0).toUpperCase() +
                                                            value.slice(1)}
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
                                                    const result =
                                                        zSlideSimulatorLayoutInput.shape.position.safeParse(
                                                            event.target.value,
                                                        );
                                                    if (result.success)
                                                        change({
                                                            ...data,
                                                            root: {
                                                                ...data.root,
                                                                props: {
                                                                    ...data.root.props,
                                                                    simulator: {
                                                                        ...layout,
                                                                        position: result.data,
                                                                    },
                                                                },
                                                            },
                                                        });
                                                }}
                                            >
                                                {['left', 'right'].map((value) => (
                                                    <option key={value} value={value}>
                                                        {value.charAt(0).toUpperCase() +
                                                            value.slice(1)}
                                                    </option>
                                                ))}
                                            </Form.Select>
                                        </Form.Label>
                                    </div>
                                </EditorPanel>
                                <div ref={simulatorEventsRef} />
                            </>
                        ),
                    }}
                    renderCanvas={({
                        data,
                        selectedId,
                        selectBlock,
                        change,
                        inline,
                        inspectImage,
                        addContent,
                    }) => (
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
                            <CanvasToolsContext.Provider
                                value={{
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
                                }}
                            >
                                <SlideInteractionProvider
                                    authoring
                                    selectedId={selectedId}
                                    blocks={data.content}
                                >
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
                    )}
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
    switch (type) {
        case 'Callout':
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
        default:
            return {
                type,
                props: { id, ...owner, text: type === 'Heading' ? 'Slide heading' : 'Lesson text' },
            };
    }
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
