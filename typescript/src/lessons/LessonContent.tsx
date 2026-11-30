import { contentCategories } from '@signalsafe/learning-core/content/categories';
import { LessonSlides } from './editor/LessonSlides.js';
import type { StaffLessonPreview } from '@signalsafe/learning-core/contracts/authoring/types';
import { useMemo } from 'react';
import { createSlideDocument } from './editor/slideDocument.js';

type Content = Pick<
    StaffLessonPreview,
    | 'title'
    | 'categories'
    | 'category'
    | 'description'
    | 'content_markdown'
    | 'short_takeaway'
    | 'content_json'
>;
export function LessonContent({
    data,
    showMetadata = true,
}: Readonly<{ data: Content; showMetadata?: boolean }>) {
    const document = useMemo(
        () => data.content_json ?? createSlideDocument(data.content_markdown, data.title),
        [data.content_json, data.content_markdown, data.title],
    );
    return (
        <article className="text-break">
            {showMetadata && (
                <>
                    <p>{contentCategories(data).join(', ')}</p>
                    <p>{data.description}</p>
                </>
            )}
            <LessonSlides document={document} readOnly />
            {showMetadata && <p>{data.short_takeaway}</p>}
        </article>
    );
}
