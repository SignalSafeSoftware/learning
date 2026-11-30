import type {
    StaffCoursePublish,
    StaffCoursePreview,
    StaffCourseEntry,
    StaffCourseCollection,
    StaffCourseReceipt,
    StaffCourseDependency,
    StaffCourseStep,
} from '@signalsafe/learning-core/contracts/authoring/types';

export const OP = '00000000-0000-0000-0000-000000000001';
export const RELEASE = '00000000-0000-0000-0000-000000000002';
export const COURSE = '00000000-0000-0000-0000-000000000003';
export const STEP = '00000000-0000-0000-0000-000000000004';
export const LESSON = '00000000-0000-0000-0000-000000000005';
export const LESSON_RELEASE = '00000000-0000-0000-0000-000000000006';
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
export const page = {
    items: [entry] satisfies [StaffCourseEntry],
    total: 1,
    page: 0,
    pageSize: 20,
} satisfies Omit<StaffCourseCollection, 'links'>;
export const receipt = {
    operation_id: OP,
    actor_id: '9223372036854775807',
    release_id: RELEASE,
    course_id: COURSE,
    version: 1,
    action: 'publish',
    digest,
    created_at: '2026-10-16T00:00:00Z',
} satisfies StaffCourseReceipt;
export const dependency = {
    step_type: 'lesson',
    content: publication.steps[0].content,
    name: publication.steps[0].name,
    published_at: publication.published_at,
    withdrawn_at: null,
} satisfies StaffCourseDependency;
export function json(value: unknown, status = 200, media = 'application/json') {
    return new Response(JSON.stringify(value), { status, headers: { 'Content-Type': media } });
}

export const collection = {
    items: [entry] satisfies [StaffCourseEntry],
    total: 1,
    page: 0,
    pageSize: 20,
    links: {
        self: '/api/courses/?page=0&pageSize=20&order%5Bid%5D=asc',
        first: '/api/courses/?page=0&pageSize=20&order%5Bid%5D=asc',
        previous: null,
        next: null,
        last: '/api/courses/?page=0&pageSize=20&order%5Bid%5D=asc',
    },
} satisfies StaffCourseCollection;
