import type { StaffContentEntry } from '@signalsafe/learning-core/contracts/authoring/types';
import {
    createLessonSimulatorSnapshot,
    type LessonSimulatorLibrary,
    type LessonSimulatorOption,
} from './editor/LessonSimulatorLibrary.js';
import { contentObject } from '@signalsafe/simulator-editor-react/SimulatorContentFields';
import type { ContentClient } from '../authoring/client.js';

type SimulatorLibraryApi = Pick<ContentClient, 'contentPage' | 'authoringDraft'> & {
    simulators: Pick<ContentClient['simulators'], 'preview'>;
};

const PAGE_SIZE = 100;
const AVAILABLE_STATUSES = new Set<StaffContentEntry['status']>(['Draft', 'Published']);

/** Copy an exact saved library record; lessons never resolve sources during playback. */
export function createStaffLessonSimulatorLibrary(
    api: SimulatorLibraryApi,
): LessonSimulatorLibrary {
    const sources = new Map<string, StaffContentEntry>();
    function sourceFor(option: LessonSimulatorOption): StaffContentEntry {
        const source = sources.get(option.id);
        if (!source) throw new Error('Reload the simulator list and choose a saved simulator.');
        return source;
    }
    return {
        async list(page, signal) {
            signal.throwIfAborted();
            const result = await api.contentPage(
                'template',
                {
                    page,
                    pageSize: PAGE_SIZE,
                    filters: [],
                    sort: [{ column: 'title', direction: 'asc' }],
                },
                signal,
            );
            signal.throwIfAborted();
            if (page === 0) sources.clear();
            const options = result.items
                .filter((row) => AVAILABLE_STATUSES.has(row.status))
                .map((row) => {
                    const versionLabel = row.record_type === 'draft' ? 'Draft' : `v${row.version}`;
                    const option = {
                        id: `staff-${row.record_type}:${row.record_id}`,
                        label: `${row.title || 'Untitled simulator'} · ${versionLabel}`,
                    };
                    sources.set(option.id, row);
                    return option;
                });
            return {
                options,
                ...((page + 1) * PAGE_SIZE < result.total ? { nextPage: page + 1 } : {}),
            };
        },
        async load(option, signal) {
            signal.throwIfAborted();
            const source = sourceFor(option);
            if (source.record_type === 'draft') {
                const record = await api.authoringDraft(source.record_id, signal);
                signal.throwIfAborted();
                if (
                    record.draft_id !== source.record_id ||
                    record.state !== 'editing' ||
                    record.document.kind !== 'template'
                )
                    throw new Error(
                        'This saved simulator draft is no longer available. Reload the list.',
                    );
                const document = record.document;
                const content: unknown = JSON.parse(document.content_json_text);
                if (!contentObject(content))
                    throw new Error(
                        'The saved simulator draft does not contain a valid simulator.',
                    );
                return createLessonSimulatorSnapshot(
                    content.simulator_json,
                    content.content_json ?? {},
                    {
                        kind: 'staff-draft',
                        draft_id: record.draft_id,
                        template_id: document.template_id,
                        updated_at: record.updated_at,
                        name: document.name,
                    },
                );
            }
            const record = await api.simulators.preview(source.record_id, signal);
            signal.throwIfAborted();
            if (
                record.release_id !== source.record_id ||
                record.withdrawn_at !== null ||
                record.version !== source.version
            )
                throw new Error('This simulator release is no longer available. Reload the list.');
            return createLessonSimulatorSnapshot(record.simulator_json, record.content_json, {
                kind: 'staff-release',
                release_id: record.release_id,
                template_id: record.template_id,
                version: record.version,
                digest: record.digest,
                name: record.name,
            });
        },
    };
}
