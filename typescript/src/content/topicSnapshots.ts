/** UI/domain refinements after generated transport validation; identifiers remain exact strings. */
export function validTopicSnapshots(
    topics: readonly { topic_id: string; key: string; name: string }[],
): boolean {
    return (
        new Set(topics.map((topic) => topic.topic_id)).size === topics.length &&
        new Set(topics.map((topic) => topic.key)).size === topics.length &&
        topics.every((topic) => topic.key.trim().length > 0 && topic.name.trim().length > 0)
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
