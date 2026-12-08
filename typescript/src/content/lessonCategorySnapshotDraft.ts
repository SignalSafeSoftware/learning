import { operationId } from '@signalsafe/platform-core/operationId';
import type { CategorySnapshotWire } from '../contracts/authoring/types.gen.js';
import { zCategorySnapshotWire } from '../contracts/authoring/zod.gen.js';
import { validCategorySnapshots } from './categorySnapshots.js';

export type LessonCategorySnapshotDraft = {
    editorId: string;
    identity: string;
    key: string;
    name: string;
    description: string;
};
export function categorySnapshotDrafts(
    category_snapshots: readonly CategorySnapshotWire[],
): LessonCategorySnapshotDraft[] {
    return category_snapshots.map((topic) => ({
        editorId: operationId(),
        identity: topic.source_id,
        key: topic.key,
        name: topic.name,
        description: topic.description,
    }));
}
export function categorySnapshotCommand(
    drafts: readonly LessonCategorySnapshotDraft[],
): CategorySnapshotWire[] {
    if (drafts.length > 100) throw new Error('A release supports at most 100 category snapshots.');
    const category_snapshots = drafts.map((draft) =>
        zCategorySnapshotWire.parse({
            source_id: draft.identity,
            key: draft.key,
            name: draft.name,
            description: draft.description,
        }),
    );
    if (!validCategorySnapshots(category_snapshots))
        throw new Error(
            'Category source identities and keys must be unique and names must contain text.',
        );
    return category_snapshots;
}
