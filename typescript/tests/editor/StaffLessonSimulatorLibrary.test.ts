import { expect, it, vi } from 'vitest';
import type {
    StaffContentEntry,
    StaffDraftRecord,
    StaffSimulatorPreview,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { createStaffLessonSimulatorLibrary } from '../../src/lessons/lessonSimulatorLibrary.js';
import { templateBody, templatePreview } from '../authoring/staffTemplateFixture.js';

type LibraryApi = Parameters<typeof createStaffLessonSimulatorLibrary>[0];
const DRAFT = '00000000-0000-0000-0000-000000000201';
const OTHER = '00000000-0000-0000-0000-000000000202';
const NOW = '2026-01-01T00:00:00Z';
function entry(overrides: Partial<StaffContentEntry> = {}): StaffContentEntry {
    return {
        kind: 'template',
        record_type: 'draft',
        record_id: DRAFT,
        title: 'Saved simulator',
        category: 'security',
        version: null,
        status: 'Draft',
        updated_at: NOW,
        ...overrides,
    };
}
function draft(overrides: Partial<StaffDraftRecord> = {}): StaffDraftRecord {
    const body = templateBody();
    return {
        draft_id: DRAFT,
        actor_id: '43001',
        state: 'editing',
        command: null,
        receipt: null,
        created_at: NOW,
        updated_at: NOW,
        document: {
            kind: 'template',
            template_id: body.template_id,
            source_release_id: null,
            name: body.name,
            content_json_text: JSON.stringify({ simulator_json: body.simulator_json }),
        },
        ...overrides,
    };
}
function fixture(rows = [entry()]) {
    const page = vi.fn<LibraryApi['contentPage']>().mockResolvedValue({
        items: rows,
        page: 0,
        pageSize: 100,
        total: rows.length,
    });
    const readDraft = vi.fn<LibraryApi['authoringDraft']>().mockResolvedValue(draft());
    const preview = vi
        .fn<LibraryApi['simulators']['preview']>()
        .mockResolvedValue(templatePreview());
    const api: LibraryApi = {
        contentPage: page,
        authoringDraft: readDraft,
        simulators: { preview },
    };
    return { page, readDraft, preview, library: createStaffLessonSimulatorLibrary(api) };
}
async function selected(f: ReturnType<typeof fixture>, signal = new AbortController().signal) {
    const page = await f.library.list(0, signal);
    const option = page.options[0];
    if (!option) throw new Error('Expected one saved simulator option');
    return option;
}
it('lists only reusable saved drafts/releases, exact source identities and stable page boundaries', async () => {
    const released = templatePreview();
    const f = fixture([
        entry({ title: '' }),
        entry({
            record_type: 'release',
            record_id: released.release_id,
            version: 1,
            status: 'Published',
        }),
        entry({ record_id: 'pending', status: 'Publication pending' }),
        entry({ record_id: 'withdrawn', status: 'Withdrawn' }),
    ]);
    f.page.mockResolvedValueOnce({
        items: [entry({ title: '' })],
        page: 0,
        pageSize: 100,
        total: 101,
    });
    const signal = new AbortController().signal;
    expect(await f.library.list(0, signal)).toEqual({
        options: [{ id: `staff-draft:${DRAFT}`, label: 'Untitled simulator · Draft' }],
        nextPage: 1,
    });
    expect(f.page).toHaveBeenCalledWith(
        'template',
        {
            page: 0,
            pageSize: 100,
            filters: [],
            sort: [{ column: 'title', direction: 'asc' }],
        },
        signal,
    );
    expect(await f.library.list(1, signal)).toEqual({
        options: [
            { id: `staff-draft:${DRAFT}`, label: 'Untitled simulator · Draft' },
            { id: `staff-release:${released.release_id}`, label: 'Saved simulator · v1' },
        ],
    });
});
it('clears stale source identities on page zero while retaining previous pages during pagination', async () => {
    const f = fixture();
    const first = await selected(f);
    f.page.mockResolvedValueOnce({
        items: [entry({ record_id: OTHER })],
        page: 1,
        pageSize: 100,
        total: 101,
    });
    await f.library.list(1, new AbortController().signal);
    await expect(f.library.load(first, new AbortController().signal)).resolves.toMatchObject({
        simulator_source: { kind: 'staff-draft', draft_id: DRAFT },
    });
    f.page.mockResolvedValueOnce({ items: [], page: 0, pageSize: 100, total: 0 });
    await f.library.list(0, new AbortController().signal);
    await expect(f.library.load(first, new AbortController().signal)).rejects.toThrow(
        'Reload the simulator list',
    );
});
it.each([false, true])(
    'copies a self-contained saved draft, with explicit metadata=%s',
    async (metadata) => {
        const f = fixture(),
            body = templateBody();
        const record = draft();
        if (record.document.kind !== 'template') throw new Error('Expected template draft');
        record.document.content_json_text = JSON.stringify({
            simulator_json: body.simulator_json,
            ...(metadata ? { content_json: { subject: 'Saved subject' } } : {}),
        });
        f.readDraft.mockResolvedValue(record);
        const option = await selected(f),
            signal = new AbortController().signal;
        const result = await f.library.load(option, signal);
        expect(f.readDraft).toHaveBeenCalledWith(DRAFT, signal);
        expect(result).toMatchObject({
            simulator: body.simulator_json,
            simulator_content: metadata ? { subject: 'Saved subject' } : {},
            simulator_source: {
                kind: 'staff-draft',
                draft_id: DRAFT,
                template_id: body.template_id,
                name: body.name,
                updated_at: NOW,
            },
        });
        expect(f.preview).not.toHaveBeenCalled();
    },
);
it.each(['identity', 'state', 'kind'] as const)(
    'refuses a changed saved draft %s',
    async (change) => {
        const f = fixture(),
            record = draft();
        if (change === 'identity') record.draft_id = OTHER;
        if (change === 'state') record.state = 'pending';
        if (change === 'kind')
            record.document = {
                kind: 'course',
                source_release_id: null,
                course_id: OTHER,
                name: 'Course',
                version: '1',
                steps: [],
            };
        f.readDraft.mockResolvedValue(record);
        await expect(
            f.library.load(await selected(f), new AbortController().signal),
        ).rejects.toThrow('draft is no longer available');
    },
);
it.each(['null', '[]', '1', '{unfinished'])(
    'refuses saved draft JSON that is not a simulator document: %s',
    async (value) => {
        const f = fixture(),
            record = draft();
        if (record.document.kind !== 'template') throw new Error('Expected template draft');
        record.document.content_json_text = value;
        f.readDraft.mockResolvedValue(record);
        await expect(
            f.library.load(await selected(f), new AbortController().signal),
        ).rejects.toThrow();
    },
);
it('copies the exact published version and provenance without resolving its draft', async () => {
    const release = templatePreview();
    const f = fixture([
        entry({
            record_type: 'release',
            record_id: release.release_id,
            version: release.version,
            status: 'Published',
        }),
    ]);
    const signal = new AbortController().signal;
    const result = await f.library.load(await selected(f), signal);
    expect(f.preview).toHaveBeenCalledWith(release.release_id, signal);
    expect(result).toMatchObject({
        simulator: release.simulator_json,
        simulator_content: release.content_json,
        simulator_source: {
            kind: 'staff-release',
            release_id: release.release_id,
            template_id: release.template_id,
            version: release.version,
            digest: release.digest,
            name: release.name,
        },
    });
    expect(result.simulator).not.toBe(release.simulator_json);
    expect(f.readDraft).not.toHaveBeenCalled();
});
it.each(['identity', 'withdrawn', 'version'] as const)(
    'refuses a stale published simulator %s',
    async (change) => {
        const release = templatePreview();
        const f = fixture([
            entry({
                record_type: 'release',
                record_id: release.release_id,
                version: release.version,
                status: 'Published',
            }),
        ]);
        const next: StaffSimulatorPreview = { ...release };
        if (change === 'identity') next.release_id = OTHER;
        if (change === 'withdrawn') next.withdrawn_at = NOW;
        if (change === 'version') next.version += 1;
        f.preview.mockResolvedValue(next);
        await expect(
            f.library.load(await selected(f), new AbortController().signal),
        ).rejects.toThrow('release is no longer available');
    },
);
it('refuses an unlisted source and rejects an already aborted list/load before calling the ports', async () => {
    const f = fixture(),
        control = new AbortController();
    control.abort();
    await expect(f.library.list(0, control.signal)).rejects.toThrow();
    await expect(
        f.library.load({ id: 'unknown', label: 'Unknown' }, control.signal),
    ).rejects.toThrow();
    await expect(
        f.library.load({ id: 'unknown', label: 'Unknown' }, new AbortController().signal),
    ).rejects.toThrow('Reload the simulator list');
    expect(f.page).not.toHaveBeenCalled();
    expect(f.readDraft).not.toHaveBeenCalled();
    expect(f.preview).not.toHaveBeenCalled();
});
it.each(['list', 'draft', 'release'] as const)(
    'does not expose a %s result cancelled while the port was reading',
    async (operation) => {
        const control = new AbortController(),
            release = templatePreview();
        const f = fixture([
            entry({
                record_type: operation === 'release' ? 'release' : 'draft',
                record_id: operation === 'release' ? release.release_id : DRAFT,
                version: operation === 'release' ? release.version : null,
            }),
        ]);
        if (operation === 'list') {
            f.page.mockImplementationOnce(async () => {
                control.abort();
                return { items: [], page: 0, pageSize: 100, total: 0 };
            });
            await expect(f.library.list(0, control.signal)).rejects.toThrow();
        } else {
            const option = await selected(f);
            if (operation === 'draft')
                f.readDraft.mockImplementationOnce(async () => {
                    control.abort();
                    return draft();
                });
            else
                f.preview.mockImplementationOnce(async () => {
                    control.abort();
                    return release;
                });
            await expect(f.library.load(option, control.signal)).rejects.toThrow();
        }
    },
);

it.each(['list', 'draft', 'release'] as const)(
    'propagates a failed %s source read without substituting another simulator',
    async (operation) => {
        const release = templatePreview();
        const f =
            operation === 'release'
                ? fixture([
                      entry({
                          record_type: 'release',
                          record_id: release.release_id,
                          version: release.version,
                          status: 'Published',
                      }),
                  ])
                : fixture();
        const signal = new AbortController().signal;
        const failure = new Error(`${operation} unavailable`);
        if (operation === 'list') {
            f.page.mockRejectedValueOnce(failure);
            await expect(f.library.list(0, signal)).rejects.toBe(failure);
            expect((await f.library.list(0, signal)).options).toEqual([
                { id: `staff-draft:${DRAFT}`, label: 'Saved simulator · Draft' },
            ]);
        } else {
            const option = await selected(f, signal);
            if (operation === 'draft') f.readDraft.mockRejectedValueOnce(failure);
            else f.preview.mockRejectedValueOnce(failure);
            await expect(f.library.load(option, signal)).rejects.toBe(failure);
        }
    },
);

it('rejects a saved draft whose JSON contains an invalid device', async () => {
    const f = fixture();
    const record = draft();
    if (record.document.kind !== 'template') throw new Error('Expected simulator draft');
    record.document.content_json_text = JSON.stringify({ simulator_json: {}, content_json: {} });
    f.readDraft.mockResolvedValue(record);
    await expect(f.library.load(await selected(f), new AbortController().signal)).rejects.toThrow();
});

it.each(['draft', 'release'] as const)(
    'keeps nested %s metadata independent from the source and other lesson copies',
    async (kind) => {
        const metadata = { annotation: 'Retained metadata', nested: { values: ['one'] } };
        const release = { ...templatePreview(), content_json: metadata };
        const f =
            kind === 'release'
                ? fixture([
                      entry({
                          record_type: 'release',
                          record_id: release.release_id,
                          version: release.version,
                          status: 'Published',
                      }),
                  ])
                : fixture();
        if (kind === 'release') f.preview.mockResolvedValue(release);
        else {
            const record = draft();
            if (record.document.kind !== 'template') throw new Error('Expected simulator draft');
            record.document.content_json_text = JSON.stringify({
                simulator_json: templateBody().simulator_json,
                content_json: metadata,
            });
            f.readDraft.mockResolvedValue(record);
        }
        const option = await selected(f);
        const signal = new AbortController().signal;
        const first = await f.library.load(option, signal);
        const nested = first.simulator_content.nested;
        if (typeof nested !== 'object' || nested === null || Array.isArray(nested))
            throw new Error('Expected copied nested metadata');
        const values = nested.values;
        if (!Array.isArray(values)) throw new Error('Expected copied metadata values');
        values.push('Lesson-only change');
        expect(metadata).toEqual({ annotation: 'Retained metadata', nested: { values: ['one'] } });
        const second = await f.library.load(option, signal);
        expect(second.simulator_content).toEqual(metadata);
        expect(second.simulator_content).not.toBe(first.simulator_content);
    },
);
