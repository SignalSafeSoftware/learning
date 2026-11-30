import { vi } from 'vitest';
import type { StaffDraftRecord } from '@signalsafe/learning-core/contracts/authoring/types';
import type { ContentClient } from '../../src/authoring/client.js';
import { contentClientFixture } from './contentClientFixture.js';
import { receipt } from './staffCourseFixture.js';
export function coursePorts() {
    let record: StaffDraftRecord | undefined;
    const save = vi
        .fn<ContentClient['saveAuthoringDraft']>()
        .mockImplementation(async (id, body) => {
            record = {
                draft_id: id,
                actor_id: receipt.actor_id,
                state: 'editing',
                document: body.document,
                command: null,
                receipt: null,
                created_at: '2026-01-01T00:00:00Z',
                updated_at: '2026-01-01T00:00:00Z',
            };
            return record;
        });
    const freeze = vi
        .fn<ContentClient['freezeAuthoringDraft']>()
        .mockImplementation(async (_id, body) => {
            if (!record) throw new Error('Missing saved draft');
            record = { ...record, state: 'pending', command: body.command };
            return record;
        });
    const execute = vi.fn<ContentClient['executeAuthoringDraft']>().mockImplementation(async () => {
        if (!record || record.command?.kind !== 'course_publish')
            throw new Error('Missing reviewed course');
        record = {
            ...record,
            state: 'resolved',
            receipt: {
                ...receipt,
                release_id: record.command.body.release_id,
                course_id: record.command.body.course_id,
                version: record.command.body.version,
            },
        };
        return record;
    });
    const read = vi.fn<ContentClient['authoringDraft']>().mockImplementation(async () => {
        if (!record) throw new Error('Missing saved draft');
        return record;
    });
    const api = contentClientFixture({
        saveAuthoringDraft: save,
        freezeAuthoringDraft: freeze,
        executeAuthoringDraft: execute,
        authoringDraft: read,
        categories: vi.fn<ContentClient['categories']>().mockResolvedValue({
            items: [],
            total: 0,
            page: 0,
            pageSize: 100,
            links: {
                first: '/categories',
                self: '/categories',
                last: '/categories',
                next: null,
                previous: null,
            },
        }),
        contentPage: vi
            .fn<ContentClient['contentPage']>()
            .mockResolvedValue({ items: [], total: 0, page: 0, pageSize: 100 }),
    });
    return { api, save, freeze, execute, read };
}
