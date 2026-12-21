import { useEffect, useRef } from 'react';

export function LessonReviewHeading() {
    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        heading.current?.focus();
    }, []);
    return (
        <h2 className="visually-hidden" ref={heading} tabIndex={-1}>
            Review lesson
        </h2>
    );
}
