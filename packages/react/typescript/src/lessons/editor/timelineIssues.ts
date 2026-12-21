import type { LessonSlideDocumentInput } from '@signalsafe/learning-core/content/lessonContracts/types';
import { resolveSlideSimulator } from './LessonSimulatorLibrary.js';
import { lessonSimulatorAnchors } from './LessonSimulatorAnchors.js';
import { resolveLessonSimulatorDestination } from './LessonSimulatorNavigation.js';
import { componentAnchorReason, cursorTimingIssues, cursorAnchorId } from './timelineCursor.js';
import type { LessonQualityIssue } from './qualityIssues.js';

/** Reference diagnostics keep authored identities intact when source content or blocks change. */
export function lessonTimelineIssues(document: LessonSlideDocumentInput): LessonQualityIssue[] {
    return document.lesson.slides.flatMap((slide) => {
        const data = document.content[slide.id];
        if (!data) return [];
        const source = resolveSlideSimulator(document, slide.id);
        const anchors = lessonSimulatorAnchors(source.simulator, source.simulator_content);
        const timing = cursorTimingIssues(slide);
        return slide.events.flatMap((event, index): LessonQualityIssue[] => {
            const issue = (message: string, field = `Event ${index + 1} time`) => ({
                slideId: slide.id,
                blockId: '__simulator__',
                field,
                title: 'Timeline event',
                message,
            });
            if (event.command === 'navigate') {
                const result = resolveLessonSimulatorDestination(
                    source.simulator,
                    source.simulator_content,
                    event.destination,
                );
                return [
                    ...(!data.root.props.simulator.visible
                        ? [
                              issue(
                                  'The simulator is hidden on this slide.',
                                  `Event ${index + 1} destination`,
                              ),
                          ]
                        : []),
                    ...(!result.ok ? [issue(result.reason, `Event ${index + 1} destination`)] : []),
                ];
            }
            const issues = timing
                .filter((item) => item.eventId === event.id)
                .map((item) => issue(item.message));
            for (const field of ['from', 'to'] as const) {
                const anchor = event[field];
                const reason =
                    componentAnchorReason(anchor, data) ??
                    (anchor.kind === 'simulator' &&
                    !anchors.some(
                        (option) => cursorAnchorId(option.anchor) === cursorAnchorId(anchor),
                    )
                        ? 'The referenced simulator record is unavailable in this slide’s selected source.'
                        : undefined);
                if (reason) issues.push(issue(reason, `Event ${index + 1} cursor ${field}`));
            }
            return issues;
        });
    });
}
