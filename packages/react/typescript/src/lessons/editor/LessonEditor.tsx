import {
    InspectorDraftProvider,
    useCommitInspectorDrafts,
} from '@signalsafe/content-editor-react/InspectorDrafts';
import { EditorActionIcon } from '@signalsafe/content-editor-react/EditorActionIcon';
import { EditorCommandBar } from '@signalsafe/content-editor-react/EditorCommandBar';
import { EditorWorkflowActions } from '@signalsafe/content-editor-react/EditorWorkflowActions';
import type { EditorSiteTheme } from '@signalsafe/content-editor-react/EditorLayoutMenu';
import { EditorHistoryControls } from '@signalsafe/content-editor-react/EditorHistoryControls';
import { contentHistoryCommand } from '@signalsafe/content-editor-react/contentEditingCommands';
import {
    useLayoutEffect,
    useRef,
    useState,
    type ComponentProps,
    type KeyboardEvent,
    type ReactNode,
} from 'react';
import { LessonDraftStatus, type LessonDraftState } from './LessonDraftStatus.js';
import { leaveLesson } from './lessonDeparture.js';
import { LessonDocumentEditor } from './LessonDocumentEditor.js';
import { useLearningAppearance } from '../../authoring/LearningAppearance.js';
import { useContentEditorPage } from '../../authoring/StaffContentNavigation.js';
import type { LessonImageLibrary } from './ImageAssetPicker.js';
import type { LessonSimulatorLibrary } from './LessonSimulatorLibrary.js';

type EditorHistory = Readonly<{
    label?: string;
    canUndo: boolean;
    canRedo: boolean;
    undo: () => void;
    redo: () => void;
}>;

/** One authoring surface; hosts own commands, draft persistence and metadata policies. */
export function LessonEditor({
    title,
    text,
    onChange,
    history,
    properties,
    workflow,
    draftState,
    disabled = false,
    imageAssets,
    simulatorLibrary,
    toolbarActions,
    siteTheme,
}: Readonly<{
    title: string;
    text: string;
    onChange: (text: string, label?: string, group?: string) => void;
    history: EditorHistory;
    properties: ReactNode;
    workflow: Readonly<{
        saveDraft: () => void;
        cancel: () => void;
    }>;
    draftState: LessonDraftState;
    disabled?: boolean;
    imageAssets?: LessonImageLibrary;
    simulatorLibrary?: LessonSimulatorLibrary;
    toolbarActions?: ReactNode;
    siteTheme?: EditorSiteTheme;
}>) {
    const { editorTheme: hostTheme } = useLearningAppearance();
    const editorTheme = siteTheme ?? hostTheme;
    const { page, setPage } = useContentEditorPage('properties', 'slides');
    const editingSlides = page === 'slides';
    const [preview, setPreview] = useState(false);
    const [slidesVisited, setSlidesVisited] = useState(editingSlides);
    if (editingSlides && !slidesVisited) setSlidesVisited(true);
    const previewing = editingSlides && preview;
    const [controlsTarget, setControlsTarget] = useState<HTMLSpanElement | null>(null);
    function shortcut(event: KeyboardEvent<HTMLDivElement>) {
        if (disabled || previewing) return;
        const command = contentHistoryCommand(event, event.target);
        if (!command) return;
        event.preventDefault();
        event.stopPropagation();
        if (command === 'redo') history.redo();
        else history.undo();
    }
    return (
        <InspectorDraftProvider>
            <div className="lesson-editor" data-editor-page={page} onKeyDownCapture={shortcut}>
                <EditorCommandBar
                    title={title || 'Untitled lesson'}
                    label={editingSlides ? 'Slide editor actions' : 'Lesson actions'}
                >
                    {!editingSlides && (
                        <button
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            aria-label="Edit lesson slides"
                            title="Edit lesson slides"
                            disabled={disabled}
                            onClick={() => setPage('slides')}
                        >
                            <EditorActionIcon action="slides" />
                        </button>
                    )}
                    {toolbarActions}
                    <span
                        ref={setControlsTarget}
                        hidden={!editingSlides}
                        style={editingSlides ? undefined : { display: 'none' }}
                        className={
                            editingSlides ? 'd-flex flex-wrap align-items-center gap-2' : undefined
                        }
                    />
                    <EditorHistoryControls
                        canUndo={history.canUndo}
                        canRedo={history.canRedo}
                        disabled={disabled || previewing}
                        undo={history.undo}
                        redo={history.redo}
                    />
                    <LessonWorkflowActions
                        editingSlides={editingSlides}
                        onRevealSlides={() => setPage('slides')}
                        reviewType="submit"
                        reviewDisabled={disabled || draftState.saving || draftState.failed}
                        saveDisabled={disabled || draftState.saving}
                        cancelDisabled={disabled}
                        saving={draftState.saving}
                        failed={draftState.failed}
                        onSave={workflow.saveDraft}
                        onCancel={() =>
                            leaveLesson(
                                draftState.dirty || draftState.saving || draftState.failed,
                                workflow.cancel,
                            )
                        }
                    />
                </EditorCommandBar>
                <LessonDraftStatus state={draftState} />
                {history.label?.endsWith('deleted') && (
                    <output className="alert alert-info py-2 d-block">
                        {history.label}.{' '}
                        <button
                            type="button"
                            className="btn btn-link btn-sm"
                            disabled={disabled}
                            onClick={history.undo}
                        >
                            Undo deletion
                        </button>
                    </output>
                )}
                {slidesVisited && (
                    <div
                        hidden={!editingSlides}
                        style={editingSlides ? undefined : { display: 'none' }}
                    >
                        <LessonDocumentEditor
                            active={editingSlides}
                            onPreviewChange={setPreview}
                            text={text}
                            onChange={onChange}
                            controlsTarget={controlsTarget}
                            {...(editorTheme === undefined ? {} : { siteTheme: editorTheme })}
                            properties={null}
                            disabled={disabled}
                            {...(imageAssets === undefined ? {} : { imageAssets: imageAssets })}
                            {...(simulatorLibrary === undefined
                                ? {}
                                : { simulatorLibrary: simulatorLibrary })}
                        />
                    </div>
                )}
                {!editingSlides && (
                    <section aria-label="Lesson settings" className="lesson-metadata-editor">
                        <h2 className="h5">Lesson editor</h2>
                        {properties}
                    </section>
                )}
            </div>
        </InspectorDraftProvider>
    );
}

function LessonWorkflowActions({
    editingSlides,
    onRevealSlides,
    ...actions
}: ComponentProps<typeof EditorWorkflowActions> &
    Readonly<{
        editingSlides: boolean;
        onRevealSlides: () => void;
    }>) {
    const commit = useCommitInspectorDrafts();
    const focusPending = useRef(false);
    useLayoutEffect(() => {
        if (editingSlides && focusPending.current) {
            const frame = requestAnimationFrame(() => {
                focusPending.current = false;
                commit();
            });
            return () => cancelAnimationFrame(frame);
        }
        return undefined;
    }, [editingSlides, commit]);
    return (
        <EditorWorkflowActions
            {...actions}
            onCommitBlocked={() => {
                if (!editingSlides) {
                    focusPending.current = true;
                    onRevealSlides();
                }
            }}
        />
    );
}
