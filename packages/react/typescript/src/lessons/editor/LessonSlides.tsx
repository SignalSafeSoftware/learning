import { LessonSlideTimelineFields } from './LessonSlideTimelineFields.js';
import { SlideCollectionPanel } from '@signalsafe/slide-editor-react/SlideCollectionPanel';
import { requiredValue } from './requiredItem.js';
import { EditorTemplateMenu } from '@signalsafe/content-editor-react/EditorTemplateMenu';
import type { EditorSiteTheme } from '@signalsafe/content-editor-react/EditorLayoutMenu';
import { SlideIssuesPanel, type SlideIssue } from '@signalsafe/slide-editor-react/SlideIssuesPanel';
import { SlideWorkspace } from '@signalsafe/slide-editor-react/SlideWorkspace';
import { useCanvasTheme } from '@signalsafe/content-editor-react/CanvasTheme';
import { EditorPreviewToggle } from '@signalsafe/content-editor-react/EditorPreviewToggle';
import { validationIssueRows } from '@signalsafe/slide-editor-react/validationIssueRows';
import { viewportId, type SlideViewport } from '@signalsafe/slide-editor-react/ResponsiveViewport';
import { replaceSlides } from '@signalsafe/slide-editor-react/deck';
import { slideCommands } from '@signalsafe/slide-editor-react/slideCommands';
import { lessonDeck, applyLessonDeck } from './lessonDeck.js';
import {
    CustomTemplateMenu,
    instantiateCustomTemplate,
    type CustomSlideTemplate,
} from './CustomTemplateMenu.js';
import { CopyComponentDialog } from '@signalsafe/slide-editor-react/CopyComponentDialog';
import { useSlideWorkspace } from '@signalsafe/slide-editor-react/useSlideWorkspace';
import { copyComponentToSlide } from './reusableContent.js';
import { lessonQualityIssues } from './qualityIssues.js';
import { CalloutTimeline } from './CalloutTimeline.js';
import { AuthoringNumberField } from '@signalsafe/content-editor-react/NumericDraftField';
import type { $ZodIssue } from 'zod/v4/core';
import { slideFields } from './puckFields.js';
import { PropertyField } from '@signalsafe/content-editor-react/PropertyField';
import { authoringUuid } from '@signalsafe/content-editor-react/authoringUuid';
import { useEffect, useMemo, useState, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type {
    LessonSlideDocumentInput,
    LessonSlide,
    PuckSlideContentInput,
    SlideTimelineEvent,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import { PuckSlideEditor, LessonSlidePreview } from './PuckSlideEditor.js';
import { activeEvents, duplicateSlideContent } from './model.js';
import { SlideTimelineOverlay } from './SlideTimelineOverlay.js';
import { remapTimelineEvents, cursorTimingIssues } from './timelineCursor.js';
import { LessonSimulatorPicker } from './LessonSimulatorPicker.js';
import { resolveSlideSimulator } from './LessonSimulatorLibrary.js';
import { SlideSimulator } from './SlideSimulator.js';
import { SlidePlaybackControls } from '@signalsafe/slide-editor-react/SlidePlaybackControls';
import { SpeechControls } from '@signalsafe/slide-editor-react/SpeechControls';
import { lessonNarrationWarnings, slideNarration, lessonNarrationText } from './narration.js';

import { zPuckSlideContentInput } from '@signalsafe/learning-core/content/lessonContracts/zod';
import { validateDeviceJson } from '@signalsafe/simulator-core/validateDeviceJson';
import { createSlideTemplate, SLIDE_TEMPLATES, type SlideTemplateId } from './slideTemplates.js';
import '@signalsafe/slide-editor-react/styles.css';
import '@signalsafe/content-editor-react/styles.css';
import './lesson-slide-layout.css';

const normalizeContent = (value: unknown) => zPuckSlideContentInput.parse(value);

function publicationSlideId(
    issue: $ZodIssue,
    document: LessonSlideDocumentInput,
): string | undefined {
    if (issue.path[0] === 'content') return String(issue.path[1]);
    if (
        issue.path[0] === 'lesson' &&
        issue.path[1] === 'slides' &&
        typeof issue.path[2] === 'number'
    )
        return document.lesson.slides[issue.path[2]]?.id;
    return undefined;
}
function publicationLabel(issue: $ZodIssue, document: LessonSlideDocumentInput): string {
    if (issue.path[0] === 'content')
        return `Slide ${document.lesson.slides.findIndex((slide) => slide.id === issue.path[1]) + 1}`;
    if (issue.path[0] === 'lesson' && typeof issue.path[2] === 'number')
        return `Slide ${issue.path[2] + 1}`;
    return 'Lesson';
}
function publicationField(issue: $ZodIssue): string | undefined {
    switch (issue.path.at(-1)) {
        case 'hideAfterSeconds':
            return 'Hide at (seconds)';
        case 'showAfterSeconds':
            return 'Show at (seconds)';
        default:
            return undefined;
    }
}

function contentOverflowIssues(
    overflow: Readonly<{ slideId: string; ids: string[] }>,
    slide: LessonSlide,
    data: LessonSlideDocumentInput['content'][string],
) {
    if (overflow.slideId !== slide.id) return [];
    return overflow.ids.map((id) => ({
        slideId: slide.id,
        blockId: id,
        field:
            data.content.find((block) => block.props.id === id)?.type === 'Image'
                ? 'Image size'
                : 'Text',
        title: 'Content overflow',
        message:
            'This content extends outside its container at the current canvas width. Adjust its content or appearance.',
    }));
}

function editorPresentation(
    editing: boolean,
    preview: boolean,
    previewWidth: SlideViewport,
    overview: boolean,
) {
    return {
        lessonClass: editing
            ? 'lesson-slides content-editor-shell'
            : 'lesson-slides content-editor-shell lesson-slides-read-only',
        columnsClass: preview
            ? `lesson-slides-columns content-editor-columns lesson-preview-${previewWidth}`
            : 'lesson-slides-columns content-editor-columns',
        outlineTitle: overview ? 'Show outline' : 'Show slide thumbnails',
        outlineIcon: overview ? 'bi bi-list-ul' : 'bi bi-grid-3x2-gap',
    };
}

function slidePreviewViewport(
    theme: ReturnType<typeof useCanvasTheme>,
    fallback: SlideViewport,
): SlideViewport {
    return theme ? viewportId(theme.width) : fallback;
}

function slideEditingContext(document: LessonSlideDocumentInput, index: number) {
    const slide = document.lesson.slides[index];
    if (!slide) throw new Error('A lesson must contain a slide.');
    const data = document.content[slide.id];
    const effectiveSimulator = resolveSlideSimulator(document, slide.id);
    const device = effectiveSimulator.simulator;
    validateDeviceJson(device);
    if (!data) throw new Error('Missing slide content.');
    return { slide, data, effectiveSimulator, device };
}

export function LessonSlides({
    properties,
    controlsTarget,
    siteTheme,
    jsonEditor,
    document,
    onChange,
    readOnly = false,
    onPreviewChange,
    active = true,
    validationIssues = [],
}: Readonly<{
    properties?: ReactNode;
    controlsTarget?: HTMLElement | null;
    siteTheme?: EditorSiteTheme;
    jsonEditor?: ReactNode;
    document: LessonSlideDocumentInput;
    onChange?: (document: LessonSlideDocumentInput, label?: string, group?: string) => void;
    validationIssues?: readonly $ZodIssue[];
    readOnly?: boolean;
    onPreviewChange?: (preview: boolean) => void;
    active?: boolean;
}>) {
    const workspace = useSlideWorkspace(document.lesson.slides, readOnly, onPreviewChange);
    const {
        index,
        setMoveAnnouncement,
        addOpen,
        setAddOpen,
        preview,
        changePreview,
        overview,
        setOverview,
        continuous,
        setContinuous,
        selection,
        inspector,
        tree,
        setTree,
        volume,
        setVolume,
        setBusy,
        playback,
        setRequestedIndex,
        select,
        openComponentPicker,
        editing,
    } = workspace;
    const pause = playback.pause;
    useEffect(() => {
        if (!active) {
            pause();
            setContinuous(false);
        }
    }, [active, pause, setContinuous]);
    const preferences = useCanvasTheme();
    const [localPreviewWidth, setLocalPreviewWidth] = useState<SlideViewport>('full');
    const previewWidth = slidePreviewViewport(preferences, localPreviewWidth);
    const [copyId, setCopyId] = useState('');
    const [overflow, setOverflow] = useState<{ slideId: string; ids: string[] }>({
        slideId: '',
        ids: [],
    });
    const [issueTarget, setIssueTarget] = useState<{
        id: string;
        revision: number;
        field?: string;
    }>();
    const [narrationTarget, setNarrationTarget] = useState<HTMLElement | null>(null);
    const [eventsTarget, setEventsTarget] = useState<HTMLElement | null>(null);
    const eventsPanel = useRef<HTMLDetailsElement>(null);
    const [selectedEventId, setSelectedEventId] = useState('');
    const [cursorIssue, setCursorIssue] = useState('');
    const { slide, data, effectiveSimulator, device } = slideEditingContext(document, index);
    const narration = useMemo(() => slideNarration(slide, data), [slide, data]);
    const qualityIssues = useMemo(() => lessonQualityIssues(document), [document]);
    const overflowIssues = contentOverflowIssues(overflow, slide, data);
    const advisoryIssues = [...qualityIssues, ...overflowIssues];
    const narrationWarnings = useMemo(() => lessonNarrationWarnings(document), [document]);
    const updateSlides = (
        slides: LessonSlide[],
        content = document.content,
        label?: string,
        group?: string,
    ) => {
        onChange?.(
            applyLessonDeck(document, replaceSlides(lessonDeck(document), slides, content)),
            label,
            group,
        );
    };
    const replaceEvent = (event: SlideTimelineEvent) =>
        update({ events: slide.events.map((item) => (item.id === event.id ? event : item)) });
    const update = (patch: Partial<LessonSlide>) =>
        updateSlides(
            document.lesson.slides.map((item) =>
                item.id === slide.id ? { ...item, ...patch } : item,
            ),
        );
    const {
        add,
        duplicate,
        remove,
        move,
        reorder: reorderSlide,
    } = slideCommands<LessonSlide, PuckSlideContentInput>({
        deck: lessonDeck(document),
        workspace,
        canAdd: document.lesson.slides.length < 100,
        onChange: (next, label) => updateSlides([...next.slides], next.content, label),
        create: () => {
            const id = authoringUuid();
            const next: LessonSlide = {
                id,
                title: `Slide ${document.lesson.slides.length + 1}`,
                body: '',
                note: '',
                durationMs: 16000,
                transition: 'fade',
                events: [],
            };
            return {
                slide: next,
                content: normalizeContent({
                    content: [],
                    root: {
                        props: {
                            title: next.title,
                            simulator: { visible: false, size: 'medium', position: 'right' },
                        },
                    },
                }),
            };
        },
        duplicate: (source, sourceData) => {
            const id = authoringUuid();
            const title = `${source.title.slice(0, 190)} (copy)`;
            const identities = new Map(
                sourceData.content.map((block) => [block.props.id, authoringUuid()]),
            );
            const next = {
                ...source,
                id,
                title,
                events: remapTimelineEvents(source.events, identities, authoringUuid),
            };
            return { slide: next, content: duplicateSlideContent(sourceData, title, identities) };
        },
    });
    const addTemplate = (template: SlideTemplateId) => {
        const id = authoringUuid();
        const content = createSlideTemplate(template);
        updateSlides(
            [
                ...document.lesson.slides,
                {
                    id,
                    title: content.root.props.title,
                    body: '',
                    note: '',
                    durationMs: 16000,
                    transition: 'fade',
                    events: [],
                },
            ],
            { ...document.content, [id]: content },
            'Template added',
        );
        select(document.lesson.slides.length);
    };
    const insertCustom = (template: CustomSlideTemplate) => {
        // CustomTemplateMenu disables its sole insertion controls at the slide limit.
        const next = instantiateCustomTemplate(template);
        updateSlides(
            [...document.lesson.slides, next.slide],
            { ...document.content, [next.slide.id]: next.content },
            'Custom template added',
        );
        select(document.lesson.slides.length);
    };
    const copyToSlide = (targetId: string): string | undefined => {
        const result = copyComponentToSlide(document, slide, data, copyId, targetId);
        if (typeof result === 'string') return result;
        updateSlides(result.slides, result.content, 'Component copied to slide');
        select(result.index);
        setOverview(false);
        setIssueTarget((current) => ({
            id: result.copiedId,
            revision: (current?.revision ?? 0) + 1,
        }));
        setMoveAnnouncement('Component copied. The original is unchanged.');
        return undefined;
    };
    const eventsEditor = (
        <LessonSlideTimelineFields
            slide={slide}
            data={data}
            index={index}
            device={device}
            {...(effectiveSimulator.simulator_content === undefined
                ? {}
                : { simulatorContent: effectiveSimulator.simulator_content })}
            eventsPanel={eventsPanel}
            cursorIssue={cursorIssue}
            timeMs={playback.timeMs}
            update={update}
            replaceEvent={replaceEvent}
            selectedEventId={selectedEventId}
            onSelectedEvent={setSelectedEventId}
        />
    );
    const settings = (
        <div className="slide-settings">
            <PropertyField<string>
                field={slideFields.transition}
                value={slide.transition}
                onChange={(value) => {
                    // PropertyField emits only members of slideFields.transition.options.
                    update({ transition: value as LessonSlide['transition'] });
                }}
            />
            <AuthoringNumberField
                path={['lesson', 'slides', index, 'durationMs']}
                label={slideFields.durationSeconds.label}
                min={1}
                max={120}
                step={0.1}
                scale={1000}
                value={slide.durationMs / 1000}
                onChange={(value) => {
                    const durationMs = Math.max(1000, Math.min(120000, Math.round(value * 1000)));
                    update({
                        durationMs,
                        events: slide.events.map((item) => ({
                            ...item,
                            atMs: Math.min(item.atMs, durationMs),
                        })),
                    });
                }}
            />
        </div>
    );
    const slideIssues: SlideIssue[] = [
        ...validationIssueRows(validationIssues).map(({ issue, key }) => ({
            id: key,
            title: `${publicationLabel(issue, document)} · Publication error`,
            message: issue.message,
            severity: 'danger' as const,
            onSelect: () => {
                const slideId = publicationSlideId(issue, document);
                const targetSlide = document.lesson.slides.find((item) => item.id === slideId);
                if (targetSlide) {
                    select(document.lesson.slides.indexOf(targetSlide));
                    const blockIndex =
                        issue.path[2] === 'content' && typeof issue.path[3] === 'number'
                            ? issue.path[3]
                            : undefined;
                    const block =
                        blockIndex === undefined
                            ? undefined
                            : document.content[targetSlide.id]?.content[blockIndex];
                    const field = publicationField(issue);
                    setIssueTarget((current) => ({
                        id:
                            block?.props.id ??
                            (issue.path.includes('events') ? '__simulator__' : ''),
                        revision: (current?.revision ?? 0) + 1,
                        ...(field === undefined ? {} : { field }),
                    }));
                }
            },
        })),
        ...advisoryIssues.map((issue) => ({
            id: `${issue.slideId}:${issue.blockId}:${issue.title}`,
            title: `Slide ${document.lesson.slides.findIndex((item) => item.id === issue.slideId) + 1} · ${issue.title}`,
            message: issue.message,
            severity: 'warning' as const,
            onSelect: () => {
                const position = document.lesson.slides.findIndex(
                    (item) => item.id === issue.slideId,
                );
                // Owned quality/overflow producers stamp IDs from this document.
                setOverview(false);
                select(position);
                setIssueTarget((current) => ({
                    id: issue.blockId,
                    field: issue.field,
                    revision: (current?.revision ?? 0) + 1,
                }));
            },
        })),
        ...narrationWarnings.map((warning) => ({
            id: `${warning.slideId}:${warning.message}`,
            title: `Slide ${warning.position + 1} · Narration timing`,
            message: warning.message,
            severity: 'warning' as const,
            onSelect: () => select(warning.position),
        })),
    ];
    const presentation = editorPresentation(editing, preview, previewWidth, overview);
    const authoringTargets = editing ? { inspector, tree } : { inspector: null, tree: null };
    const workspaceTools = (
        <>
            <EditorPreviewToggle
                preview={preview}
                disabled={validationIssues.length > 0}
                onChange={(next) => {
                    playback.pause();
                    setContinuous(false);
                    changePreview(next);
                }}
            />
            {editing && (
                <EditorTemplateMenu
                    items={SLIDE_TEMPLATES.map((template) => ({
                        id: template.id,
                        label: template.label,
                        icon: <i className={`bi ${template.icon}`} />,
                        disabled: document.lesson.slides.length >= 100,
                        onSelect: () => addTemplate(template.id),
                    }))}
                >
                    <CustomTemplateMenu
                        slide={slide}
                        content={data}
                        full={document.lesson.slides.length >= 100}
                        onInsert={insertCustom}
                    />
                </EditorTemplateMenu>
            )}
        </>
    );
    return (
        <>
            {active && editing && copyId && (
                <CopyComponentDialog
                    slides={document.lesson.slides}
                    sourceId={slide.id}
                    canCreate={document.lesson.slides.length < 100}
                    onClose={() => setCopyId('')}
                    onCopy={copyToSlide}
                />
            )}
            <SlideWorkspace
                workspace={workspace}
                className={presentation.lessonClass}
                columnsClassName={presentation.columnsClass}
                label="Lesson slides"
                readOnly={readOnly}
                {...(siteTheme === undefined ? {} : { siteTheme: siteTheme })}
                {...(controlsTarget === undefined ? {} : { controlsTarget: controlsTarget })}
                tools={workspaceTools}
                collection={
                    <SlideCollectionPanel
                        slides={document.lesson.slides}
                        workspace={workspace}
                        readOnly={readOnly}
                        canAdd={document.lesson.slides.length < 100}
                        title={(item) => document.content[item.id]?.root.props.title || item.title}
                        renderThumbnail={(item) => (
                            <LessonSlidePreview
                                data={requiredValue(document.content[item.id])}
                                simulator={
                                    <div className="lesson-thumbnail-device">
                                        <i className="bi bi-phone" /> Simulator
                                    </div>
                                }
                            />
                        )}
                        onAdd={add}
                        onDuplicate={duplicate}
                        onMove={move}
                        onRemove={remove}
                        onReorder={reorderSlide}
                        onAddContent={openComponentPicker}
                    >
                        <div
                            className="slide-tree-children"
                            ref={setTree}
                            aria-label="Slide content"
                        />
                    </SlideCollectionPanel>
                }
                issues={editing ? <SlideIssuesPanel issues={slideIssues} /> : undefined}
            >
                <PuckSlideEditor
                    active={active}
                    readOnly={readOnly}
                    playbackActive={active && playback.playing}
                    interactionResetKey={`${slide.id}:${playback.revision}`}
                    canNavigate={{
                        previous: index > 0,
                        next: index < document.lesson.slides.length - 1,
                    }}
                    onNavigate={(direction) =>
                        select(
                            Math.max(
                                0,
                                Math.min(
                                    document.lesson.slides.length - 1,
                                    index + (direction === 'next' ? 1 : -1),
                                ),
                            ),
                        )
                    }
                    previewViewport={previewWidth}
                    {...(!readOnly && onChange ? { onViewportChange: setLocalPreviewWidth } : {})}
                    {...(editing ? { onCopyBlock: setCopyId } : {})}
                    onOverflowChange={(ids) =>
                        setOverflow((current) =>
                            current.slideId === slide.id &&
                            JSON.stringify(current.ids) === JSON.stringify(ids)
                                ? current
                                : { slideId: slide.id, ids },
                        )
                    }
                    addOpen={addOpen}
                    onCloseAdd={() => setAddOpen(false)}
                    data={data}
                    slideId={slide.id}
                    onChange={(next, label, group) => {
                        // The sole SlideAuthoringEditor producer calls only after validateSlideContent succeeds.
                        const validated = next as LessonSlideDocumentInput['content'][string];
                        const content = {
                            ...document.content,
                            [slide.id]: {
                                ...validated,
                                root: {
                                    props: {
                                        ...validated.root.props,
                                    },
                                },
                            },
                        };
                        updateSlides(
                            document.lesson.slides.map((item) =>
                                item.id === slide.id && validated.root.props.title.trim()
                                    ? { ...item, title: validated.root.props.title }
                                    : item,
                            ),
                            content,
                            label,
                            group,
                        );
                    }}
                    properties={properties}
                    jsonEditor={jsonEditor}
                    editing={editing}
                    timeMs={playback.timeMs}
                    transition={slide.transition}
                    inspectorTarget={authoringTargets.inspector}
                    treeTarget={authoringTargets.tree}
                    settings={settings}
                    narrationSettingsRef={setNarrationTarget}
                    simulatorEventsRef={setEventsTarget}
                    simulatorSource={
                        <LessonSimulatorPicker
                            key={slide.id}
                            slideId={slide.id}
                            document={document}
                            onChange={(next, label) => onChange?.(next, label)}
                        />
                    }
                    slideSelectionKey={selection}
                    {...(issueTarget === undefined ? {} : { issueTarget: issueTarget })}
                    timelineOverlay={
                        <SlideTimelineOverlay
                            key={slide.id}
                            events={slide.events}
                            timeMs={playback.timeMs}
                            data={data}
                            contextKey={JSON.stringify([
                                slide.id,
                                effectiveSimulator,
                                playback.revision,
                            ])}
                            {...(editing ? { onIssue: setCursorIssue } : {})}
                        />
                    }
                    simulator={
                        <SlideSimulator
                            key={slide.id}
                            device={device}
                            {...(effectiveSimulator.simulator_content == null
                                ? {}
                                : { content: effectiveSimulator.simulator_content })}
                            events={activeEvents(slide, playback.timeMs).filter(
                                (event) => event.command !== 'cursor',
                            )}
                            revision={playback.revision}
                            timeMs={playback.timeMs}
                            onInteract={playback.pause}
                        />
                    }
                />
                <SlidePlaybackControls
                    timeline={
                        editing &&
                        (slide.events.length > 0 ||
                            data.content.some((block) => block.type === 'Callout')) ? (
                            <CalloutTimeline
                                events={slide.events}
                                selectedEventId={selectedEventId}
                                onSelectEvent={(id) => {
                                    setSelectedEventId(id);
                                    const position = slide.events.findIndex(
                                        (event) => event.id === id,
                                    );
                                    setIssueTarget((current) => ({
                                        id: '__simulator__',
                                        revision: (current?.revision ?? 0) + 1,
                                        field: `Event ${position + 1} time`,
                                    }));
                                    if (eventsPanel.current) eventsPanel.current.open = true;
                                }}
                                timeMs={playback.timeMs}
                                onSeek={playback.seek}
                                data={data}
                                durationMs={slide.durationMs}
                                onSelect={(id) =>
                                    setIssueTarget({
                                        id,
                                        revision: (issueTarget?.revision ?? 0) + 1,
                                    })
                                }
                                onChange={(next) =>
                                    onChange?.(
                                        {
                                            ...document,
                                            content: { ...document.content, [slide.id]: next },
                                        },
                                        'Callout timing changed',
                                    )
                                }
                            />
                        ) : undefined
                    }
                    playDisabled={
                        editing &&
                        (validationIssues.length > 0 || cursorTimingIssues(slide).length > 0)
                    }
                    playback={{
                        ...playback,
                        play: () => {
                            if (!readOnly) changePreview(true);
                            if (continuous) playback.play();
                            else {
                                setRequestedIndex(0);
                                playback.seek(0);
                                setContinuous(true);
                            }
                        },
                    }}
                    durationMs={slide.durationMs}
                    volume={volume}
                    onVolume={setVolume}
                />
            </SlideWorkspace>
            {eventsTarget && editing && createPortal(eventsEditor, eventsTarget)}
            <SpeechControls
                settings={document.narration}
                {...(!editing
                    ? {}
                    : {
                          onSettingsChange: (narration: LessonSlideDocumentInput['narration']) =>
                              onChange?.({ ...document, narration }),
                      })}
                segments={narration}
                contextKey={`${slide.id}:${playback.revision}`}
                settingsTarget={narrationTarget}
                playing={active && playback.playing}
                timeMs={playback.timeMs}
                speed={playback.speed}
                volume={volume}
                onBusyChange={setBusy}
                onError={playback.pause}
                resolveText={lessonNarrationText}
            />
        </>
    );
}
