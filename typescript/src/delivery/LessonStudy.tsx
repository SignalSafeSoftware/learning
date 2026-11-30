import { useMemo, useState } from 'react';
import type { TableConfig } from '@signalsafe/data-table/configuration';
import type { LessonEntryBody } from '@signalsafe/learning-core/contracts/delivery/types';
import { zLessonEntryBody } from '@signalsafe/learning-core/contracts/delivery/zod';
import { textColumn } from '@signalsafe/platform-react/tableColumns';
import { NativePagedTable } from '@signalsafe/platform-react/NativePagedTable';
import { LessonReader } from './LessonReader.js';
import type { LearningDeliveryClient } from './ports.js';

export function LessonStudy({
    api,
    onBack,
    onFailure,
}: Readonly<{
    api: LearningDeliveryClient;
    onBack: () => void;
    onFailure: (error: unknown) => void;
}>) {
    const [entry, setEntry] = useState<LessonEntryBody>();
    const config = useMemo<TableConfig<LessonEntryBody>>(
        () => ({
            id: 'learner-lesson-study',
            caption: 'Lessons to study',
            getRowId: (row) => row.lesson_id,
            pageSize: 20,
            pageSizes: [10, 20, 50, 100],
            defaultSort: [{ column: 'title', direction: 'asc' }],
            columns: [
                textColumn('title', 'Title', (row) => row.title),
                textColumn('category', 'Category', (row) => row.category),
            ],
            actions: [
                {
                    id: 'study',
                    icon: 'view',
                    label: (row) => `Study ${row.title || 'lesson'}`,
                    permission: (row) => ({ visible: true, enabled: row.is_active }),
                    run: (row) => setEntry(row),
                },
            ],
        }),
        [],
    );
    if (entry)
        return (
            <LessonReader
                api={api}
                entry={entry}
                onBack={() => setEntry(undefined)}
                onFailure={onFailure}
            />
        );
    return (
        <section aria-labelledby="lesson-study-title">
            <h2 id="lesson-study-title">Study a lesson</h2>
            <p>Study lessons independently. Course step completion is recorded separately.</p>
            <button className="btn btn-outline-secondary mb-3" onClick={onBack}>
                Back to your course
            </button>
            <NativePagedTable
                config={config}
                queryControls
                read={(query, signal) => api.lessons.page(query, signal)}
                parseRow={zLessonEntryBody.parse}
                onFailure={onFailure}
            />
        </section>
    );
}
