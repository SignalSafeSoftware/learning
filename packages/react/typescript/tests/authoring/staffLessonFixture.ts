import type { StaffLessonPreview } from '@signalsafe/learning-core/contracts/authoring/types';
export const GROUP = '00000000-0000-0000-0000-000000000001';
export const OP = '00000000-0000-0000-0000-000000000004';
export const entry = {
    release_id: '00000000-0000-0000-0000-000000000002',
    lesson_id: '00000000-0000-0000-0000-000000000003',
    version: 1,
    key: 'verify',
    title: 'Verify requests',
    category: 'security',
    estimated_minutes: 0,
    published_at: '2026-01-01T00:00:00Z',
    withdrawn_at: null,
    digest: 'a'.repeat(64),
} satisfies Pick<
    StaffLessonPreview,
    | 'release_id'
    | 'lesson_id'
    | 'version'
    | 'key'
    | 'title'
    | 'category'
    | 'estimated_minutes'
    | 'published_at'
    | 'withdrawn_at'
    | 'digest'
>;
export const preview = {
    release_id: entry.release_id,
    lesson_id: entry.lesson_id,
    version: entry.version,
    key: entry.key,
    title: entry.title,
    category: entry.category,
    estimated_minutes: 0,
    published_at: entry.published_at,
    withdrawn_at: null,
    digest: entry.digest,
    description: 'Description',
    summary: 'Summary',
    short_takeaway: 'Check',
    content_markdown: '# Lesson body\n\nVerify before acting.\n\n<script>alert(1)</script>',
    content_updated_at: null,
} satisfies StaffLessonPreview;
export function json(value: unknown, status = 200, media = 'application/json') {
    return new Response(JSON.stringify(value), { status, headers: { 'Content-Type': media } });
}
