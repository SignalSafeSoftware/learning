export const LESSON_DEPARTURE_MESSAGE = 'Leave without saving your lesson changes?';

/** The shared editing and review actions use the same unsaved-change confirmation. */
export function leaveLesson(hasUnsavedChanges: boolean, leave: () => void): void {
    if (!hasUnsavedChanges || window.confirm(LESSON_DEPARTURE_MESSAGE)) leave();
}
