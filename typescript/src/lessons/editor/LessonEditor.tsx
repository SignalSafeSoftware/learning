import { InspectorDraftProvider } from '@signalsafe/content-editor-react/InspectorDrafts';
import { EditorCommandBar } from '@signalsafe/content-editor-react/EditorCommandBar';
import { EditorWorkflowActions } from '@signalsafe/content-editor-react/EditorWorkflowActions';
import type { EditorSiteTheme } from '@signalsafe/content-editor-react/EditorLayoutMenu';
import { EditorHistoryControls } from '@signalsafe/content-editor-react/EditorHistoryControls';
import { contentHistoryCommand } from '@signalsafe/content-editor-react/contentEditingCommands';
import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { LessonDraftStatus, type LessonDraftState } from './LessonDraftStatus.js';
import { leaveLesson } from './lessonDeparture.js';
import { LessonDocumentEditor } from './LessonDocumentEditor.js';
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
    const [preview, setPreview] = useState(false);
    const [controlsTarget, setControlsTarget] = useState<HTMLSpanElement | null>(null);
    function shortcut(event: KeyboardEvent<HTMLDivElement>) {
        if (disabled || preview) return;
        const command = contentHistoryCommand(event, event.target);
        if (!command) return;
        event.preventDefault();
        event.stopPropagation();
        if (command === 'redo') history.redo();
        else history.undo();
    }
    return (
        <InspectorDraftProvider>
            <div className="lesson-editor" onKeyDownCapture={shortcut}>
                <EditorCommandBar title={title || 'Untitled lesson'} label="Lesson actions">
                    {toolbarActions}
                    <span
                        ref={setControlsTarget}
                        className="d-flex flex-wrap align-items-center gap-2"
                    />
                    <EditorHistoryControls
                        canUndo={history.canUndo}
                        canRedo={history.canRedo}
                        disabled={disabled || preview}
                        undo={history.undo}
                        redo={history.redo}
                    />
                    <EditorWorkflowActions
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
                <LessonDocumentEditor
                    onPreviewChange={setPreview}
                    text={text}
                    onChange={onChange}
                    controlsTarget={controlsTarget}
                    {...(siteTheme === undefined ? {} : { siteTheme: siteTheme })}
                    properties={properties}
                    disabled={disabled}
                    {...(imageAssets === undefined ? {} : { imageAssets: imageAssets })}
                    {...(simulatorLibrary === undefined
                        ? {}
                        : { simulatorLibrary: simulatorLibrary })}
                />
            </div>
        </InspectorDraftProvider>
    );
}
