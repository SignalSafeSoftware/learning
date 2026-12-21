/** UI/domain refinements after generated transport validation; identifiers remain exact strings. */
export function validCategorySnapshots(
    category_snapshots: readonly { source_id: string; key: string; name: string }[],
): boolean {
    return (
        new Set(category_snapshots.map((topic) => topic.source_id)).size ===
            category_snapshots.length &&
        new Set(category_snapshots.map((topic) => topic.key)).size === category_snapshots.length &&
        category_snapshots.every(
            (topic) => topic.key.trim().length > 0 && topic.name.trim().length > 0,
        )
    );
}
export function matchesLessonSnapshot(
    expected: { release_id: string; lesson_id: string; version: number; digest: string },
    actual: { release_id: string; lesson_id: string; version: number; digest: string },
): boolean {
    return (
        expected.release_id === actual.release_id &&
        expected.lesson_id === actual.lesson_id &&
        expected.version === actual.version &&
        expected.digest === actual.digest
    );
}
