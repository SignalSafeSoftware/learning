import { LessonSlides } from '@signalsafe/learning-react/lessons/editor/LessonSlides';
import { slideDocumentSchema } from '@signalsafe/learning-react/lessons/editor/slideDocument';

export default function PreviewDemo({ text }: Readonly<{ text: string }>) {
    let value: unknown;
    try {
        value = JSON.parse(text);
    } catch {
        return (
            <p role="alert">
                Finish valid lesson JSON in the lesson editor before opening its preview.
            </p>
        );
    }
    const document = slideDocumentSchema.safeParse(value);
    if (!document.success)
        return (
            <p role="alert">
                The lesson needs valid slide content before it can be previewed. Return to the
                lesson editor to review it.
            </p>
        );
    return <LessonSlides document={document.data} readOnly />;
}
