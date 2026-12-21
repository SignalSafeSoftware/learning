import { expect, it } from 'vitest';
import {
    lessonStudyTarget,
    lessonSelfCheckRequest,
    sameLessonStudy,
} from '../../src/delivery/lessonStudy.js';
const id = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const target = lessonStudyTarget.parse({
    lesson_id: id,
    source: { kind: 'lesson', lesson_id: id, editing_revision: '1' },
});
it('requires the selected lesson and exact editable source revision', () => {
    expect(sameLessonStudy(target, structuredClone(target))).toBe(true);
    expect(sameLessonStudy(target, { ...target, lesson_id: other })).toBe(false);
    expect(
        sameLessonStudy(target, { ...target, source: { ...target.source, lesson_id: other } }),
    ).toBe(false);
    expect(
        sameLessonStudy(target, { ...target, source: { ...target.source, editing_revision: '2' } }),
    ).toBe(false);
    expect(
        lessonStudyTarget.safeParse({ ...target, source: { ...target.source, lesson_id: other } })
            .success,
    ).toBe(false);
    expect(lessonStudyTarget.safeParse({ ...target, extra: true }).success).toBe(false);
});
it('refuses retired granted study targets at both the parsed and opaque runtime boundary', () => {
    const granted = { ...target, source: { kind: 'granted', release_id: id } };
    expect(lessonStudyTarget.safeParse(granted).success).toBe(false);
    expect(Reflect.apply(sameLessonStudy, undefined, [target, granted])).toBe(false);
    expect(Reflect.apply(sameLessonStudy, undefined, [granted, granted])).toBe(false);
});
it('keeps checkpoint feedback local while rejecting non-native text', () => {
    const body = {
        checkpoint_id: 'check',
        selected_answer: 'Verify independently',
        correct: true,
        source_revision: '1',
    };
    expect(lessonSelfCheckRequest.safeParse(body).success).toBe(true);
    expect(lessonSelfCheckRequest.safeParse({ ...body, checkpoint_id: 'bad\u0000' }).success).toBe(
        false,
    );
    const invalidAnswer = `bad${String.fromCharCode(0xd800)}`;
    expect(invalidAnswer).toHaveLength(4);
    expect(invalidAnswer.charCodeAt(3)).toBe(0xd800);
    expect(
        lessonSelfCheckRequest.safeParse({ ...body, selected_answer: invalidAnswer }).success,
    ).toBe(false);
});
