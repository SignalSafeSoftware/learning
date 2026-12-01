import type { useContentHistory } from '@signalsafe/content-editor-react/useContentHistory';
import { LessonEditor } from '@signalsafe/learning-react/lessons/editor/LessonEditor';
import type { LessonDraftState } from '@signalsafe/learning-react/lessons/editor/LessonDraftStatus';

export default function LessonDemo({
    title,
    history,
    draftState,
    save,
    cancel,
    review,
}: Readonly<{
    title: string;
    history: ReturnType<typeof useContentHistory<string>>;
    draftState: LessonDraftState;
    save: () => void;
    cancel: () => void;
    review: () => void;
}>) {
    return (
        <form
            aria-label="Example lesson editor"
            onSubmit={(event) => {
                event.preventDefault();
                review();
            }}
        >
            <LessonEditor
                title={title}
                text={history.value}
                onChange={history.change}
                history={history}
                draftState={draftState}
                workflow={{ saveDraft: save, cancel }}
                properties={
                    <p className="mb-0">
                        Edit the three sample slides, try templates, duplicate a slide or inspect
                        its timeline. Save draft keeps a snapshot for this browser tab. Review opens
                        the learner preview.
                    </p>
                }
            />
        </form>
    );
}
