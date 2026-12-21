/** Exact-source self learning; checkpoint feedback never becomes a trusted assessment. */
import {
    zLessonCompletionBody,
    zLessonSelfCheckRequest,
    zLessonStudySource,
} from '../contracts/delivery/zod.gen.js';
import { nativeText } from '@signalsafe/platform-core/nativeText';
import { z } from 'zod';
export const lessonStudyTarget = z
    .object({
        lesson_id: zLessonCompletionBody.shape.lesson_id,
        source: zLessonStudySource,
    })
    .strict()
    .refine(
        (value) => value.source.kind === 'lesson' && value.source.lesson_id === value.lesson_id,
    );
export type LessonStudyTarget = z.infer<typeof lessonStudyTarget>;
export const lessonSelfCheckRequest = zLessonSelfCheckRequest
    .omit({ lesson_id: true })
    .refine((value) => nativeText(value.checkpoint_id) && nativeText(value.selected_answer));
export function sameLessonStudy(left: LessonStudyTarget, right: LessonStudyTarget): boolean {
    if (left.lesson_id !== right.lesson_id || left.source.kind !== right.source.kind) return false;
    return (
        left.source.kind === 'lesson' &&
        right.source.kind === 'lesson' &&
        left.source.lesson_id === right.source.lesson_id &&
        left.source.editing_revision === right.source.editing_revision
    );
}
