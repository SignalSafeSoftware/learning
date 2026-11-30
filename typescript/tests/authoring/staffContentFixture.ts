import { z } from 'zod';
import {
    zStaffCourseCollection,
    zStaffLessonPublicationPage,
} from '@signalsafe/learning-core/contracts/authoring/zod';

/** Convert established publication fixtures to the current combined content endpoint. */
export function withContentResponses(
    fetcher: typeof fetch,
    kind: 'course' | 'lesson',
): typeof fetch {
    return async (input, init) => {
        const response = await fetcher(input, init);
        if (!String(input).includes(`/content/${kind}/?`) || !response.ok) return response;
        const raw: unknown = await response.clone().json();
        const course =
            kind === 'course'
                ? zStaffCourseCollection
                      .omit({ page: true, links: true })
                      .extend({ page: z.number().int().nonnegative() })
                      .safeParse(raw)
                : undefined;
        const lesson = kind === 'lesson' ? zStaffLessonPublicationPage.safeParse(raw) : undefined;
        const page = course?.success ? course.data : lesson?.success ? lesson.data : undefined;
        if (!page) return response;
        return new Response(
            JSON.stringify({
                ...page,
                items: page.items.map((row) => ({
                    record_type: 'release',
                    record_id: row.release_id,
                    kind,
                    title: 'name' in row ? row.name : row.title,
                    category: 'category' in row ? row.category : '',
                    version: row.version,

                    status: row.withdrawn_at ? 'Withdrawn' : 'Published',
                    updated_at: row.published_at,
                })),
            }),
            { status: response.status, headers: response.headers },
        );
    };
}
