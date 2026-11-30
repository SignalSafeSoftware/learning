import type { StaffLessonTopics } from '@signalsafe/learning-core/contracts/authoring/types';
import { zStaffLessonPublishWithTopicsInput } from '@signalsafe/learning-core/contracts/authoring/zod';
import { entry, preview, OP } from './staffLessonFixture.js';
export const topic = {
    topic_id: '9223372036854775001',
    key: 'verify',
    name: 'Verify requests',
    description: 'Exact topic description.  \n',
};
export const manifest = {
    release_id: entry.release_id,
    lesson_id: entry.lesson_id,
    version: entry.version,
    digest: entry.digest,
    topics: [topic],
} satisfies StaffLessonTopics;
export const publication = zStaffLessonPublishWithTopicsInput.parse({
    ...Object.fromEntries(
        Object.entries(preview).filter(([key]) => key !== 'digest' && key !== 'withdrawn_at'),
    ),
    topics: [topic],
});
export const receipt = {
    operation_id: OP,
    actor_id: '43001',
    release_id: publication.release_id,
    lesson_id: publication.lesson_id,
    version: publication.version,
    digest: manifest.digest,
    action: 'publish',
    created_at: publication.published_at,
};
