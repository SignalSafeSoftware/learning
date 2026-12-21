export type LessonDraftState = Readonly<{
    failed: boolean;
    failureMessage: string;
    saving: boolean;
    dirty: boolean;
    savedAt: Date | null;
}>;

export function LessonDraftStatus({ state }: Readonly<{ state: LessonDraftState }>) {
    if (!state.failed) return null;
    return (
        <div role="alert" className="small mb-3">
            {state.failureMessage}
        </div>
    );
}
