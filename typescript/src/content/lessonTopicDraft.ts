import { operationId } from '@signalsafe/platform-core/operationId';
import type { LessonTopicSnapshotWire } from '../contracts/authoring/types.gen.js';
import { zLessonTopicSnapshotWire } from '../contracts/authoring/zod.gen.js';
import { validTopicSnapshots } from './topicSnapshots.js';

export type LessonTopicDraft = {
    editorId: string;
    identity: string;
    key: string;
    name: string;
    description: string;
};
export function topicDrafts(topics: readonly LessonTopicSnapshotWire[]): LessonTopicDraft[] {
    return topics.map((topic) => ({
        editorId: operationId(),
        identity: topic.topic_id,
        key: topic.key,
        name: topic.name,
        description: topic.description,
    }));
}
export function topicCommand(drafts: readonly LessonTopicDraft[]): LessonTopicSnapshotWire[] {
    if (drafts.length > 100) throw new Error('A release supports at most 100 topic snapshots.');
    const topics = drafts.map((draft) =>
        zLessonTopicSnapshotWire.parse({
            topic_id: draft.identity,
            key: draft.key,
            name: draft.name,
            description: draft.description,
        }),
    );
    if (!validTopicSnapshots(topics))
        throw new Error('Topic identities and keys must be unique and names must contain text.');
    return topics;
}
