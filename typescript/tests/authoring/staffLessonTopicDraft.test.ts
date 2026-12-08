import { describe, expect, it } from 'vitest';
import {
    categorySnapshotDrafts,
    categorySnapshotCommand,
} from '../../src/content/lessonCategorySnapshotDraft.js';
import { topic } from './staffLessonTopicFixture.js';
describe('local topic snapshot draft adapter', () => {
    it('copies exact read snapshots and preserves large identity strings', () => {
        const drafts = categorySnapshotDrafts([topic]);
        expect(drafts[0]?.identity).toBe(topic.source_id);
        expect(categorySnapshotCommand(drafts)).toEqual([topic]);
        expect(drafts[0]?.editorId).not.toBe(topic.source_id);
    });
    it('retains authored order and uses distinct editor keys', () => {
        const drafts = categorySnapshotDrafts([topic, { ...topic, source_id: '2', key: 'other' }]);
        expect(new Set(drafts.map((item) => item.editorId)).size).toBe(2);
        expect(categorySnapshotCommand(drafts).map((item) => item.source_id)).toEqual([
            topic.source_id,
            '2',
        ]);
    });
    it.each([
        { identity: '01' },
        { identity: '0' },
        { identity: '9223372036854775808' },
        { identity: '1.0' },
        { identity: ' 1' },
        { key: '' },
        { key: ' ' },
        { key: 'x'.repeat(65) },
        { name: '' },
        { name: '\t' },
        { name: 'x'.repeat(121) },
        { description: 'x'.repeat(16001) },
    ])('rejects invalid local topic values: %j', (patch) => {
        expect(() =>
            categorySnapshotCommand(
                categorySnapshotDrafts([topic]).map((item) => ({ ...item, ...patch })),
            ),
        ).toThrow();
    });
    it('requires unique identities and keys without trimming or merging', () => {
        for (const items of [
            [topic, topic],
            [topic, { ...topic, source_id: '2' }],
            [topic, { ...topic, key: 'other' }],
        ])
            expect(() => categorySnapshotCommand(categorySnapshotDrafts(items))).toThrow();
    });
    it('keeps an explicit empty array and refuses more than 100 snapshots', () => {
        expect(categorySnapshotCommand([])).toEqual([]);
        expect(() =>
            categorySnapshotCommand(
                categorySnapshotDrafts(
                    Array.from({ length: 101 }, (_, index) => ({
                        ...topic,
                        source_id: String(index + 1),
                        key: 'topic-' + index,
                    })),
                ),
            ),
        ).toThrow();
    });
});
