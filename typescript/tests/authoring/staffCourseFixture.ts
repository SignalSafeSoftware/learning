import type {
    StaffCoursePublish,
    StaffCoursePreview,
    StaffCourseEntry,
    StaffCourseStep,
} from '../../src/contracts/authoring/types.gen.js';
export const OP = '00000000-0000-0000-0000-000000000001';
export const RELEASE = '00000000-0000-0000-0000-000000000002';
export const COURSE = '00000000-0000-0000-0000-000000000003';
export const STEP = '00000000-0000-0000-0000-000000000004';
const LESSON = '00000000-0000-0000-0000-000000000005';
const LESSON_RELEASE = '00000000-0000-0000-0000-000000000006';
export const digest = 'a'.repeat(64);
export const publication = {
    release_id: RELEASE,
    course_id: COURSE,
    version: 1,
    name: 'Security course',
    published_at: '2026-01-01T00:00:00Z',
    steps: [
        {
            step_id: STEP,
            order: 0,
            step_type: 'lesson',
            required: true,
            completion_mode: 'manual',
            name: 'Verify requests',
            description: 'Preserve exact text.  \n<script>window.courseInjected=true</script>',
            content: { content_id: LESSON, release_id: LESSON_RELEASE, version: 1, digest },
        },
    ] satisfies [StaffCourseStep],
} satisfies StaffCoursePublish;
export const entry = {
    release_id: RELEASE,
    course_id: COURSE,
    version: 1,
    name: publication.name,
    published_at: publication.published_at,
    withdrawn_at: null,
    digest,
    step_count: 1,
    dependencies_available: true,
} satisfies StaffCourseEntry;
export const preview = {
    release_id: RELEASE,
    course_id: COURSE,
    version: 1,
    name: publication.name,
    published_at: publication.published_at,
    steps: publication.steps,
    digest,
    withdrawn_at: null,
    dependencies_available: true,
} satisfies StaffCoursePreview;
