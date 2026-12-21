import { leaveLesson } from './lessonDeparture.js';
import type { SyntheticEvent } from 'react';

export function LessonReviewActions({
    busy,
    attempted,
    blocked = false,
    unsaved = false,
    publish,
    edit,
    cancel,
}: Readonly<{
    busy: boolean;
    attempted: boolean;
    blocked?: boolean;
    unsaved?: boolean;
    publish: (event: SyntheticEvent<HTMLFormElement>) => void;
    edit: () => void;
    cancel: () => void;
}>) {
    let publishLabel = 'Publish lesson';
    if (busy) publishLabel = 'Publishing…';
    else if (attempted) publishLabel = 'Retry same publication';
    return (
        <div className="mt-3">
            <form aria-label="Confirm lesson publication" onSubmit={publish}>
                <fieldset disabled={busy || blocked}>
                    <legend className="text-break">Publish this exact lesson?</legend>
                    <button className="btn btn-primary" type="submit">
                        {publishLabel}
                    </button>
                </fieldset>
            </form>
            <button
                type="button"
                className="btn btn-outline-secondary mt-2"
                disabled={busy || attempted}
                onClick={edit}
            >
                Edit lesson draft
            </button>
            <button
                type="button"
                className="btn btn-outline-secondary mt-2 ms-2"
                disabled={busy}
                onClick={() => leaveLesson(unsaved, cancel)}
            >
                Cancel
            </button>
        </div>
    );
}
