import { useLayoutEffect, useRef } from 'react';
import { act, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { RunPlaybackBody } from '@signalsafe/learning-core/contracts/delivery/types';
import { LessonReader } from '../../src/delivery/LessonReader.js';
import { SimulationPlayer, type SimulationSession } from '../../src/delivery/SimulationPlayer.js';
import {
    deferred,
    deliveryClient,
    learningHost,
    lessonId,
    renderLearning,
    studyTarget,
} from './fixtures/deliveryFixture.js';

/** A committed enabled control must be usable before passive lifecycle work runs. */
function FirstCommittedAction({ name }: Readonly<{ name: string }>) {
    const clicked = useRef(false);
    useLayoutEffect(() => {
        const button = screen.queryByRole('button', { name });
        if (!clicked.current && button instanceof HTMLButtonElement && !button.disabled) {
            clicked.current = true;
            button.click();
        }
    });
    return null;
}

it.each(['complete', 'progress'] as const)(
    'accepts lesson %s from the first committed enabled action',
    async (method) => {
        const api = deliveryClient();
        const onFailure = vi.fn();
        const host = learningHost();
        host.renderLessonHistory = () => (
            <FirstCommittedAction
                name={method === 'complete' ? 'Mark lesson complete' : 'View completion record'}
            />
        );
        renderLearning(
            <LessonReader
                api={api}
                entry={{ lesson_id: lessonId }}
                onBack={() => undefined}
                onFailure={onFailure}
            />,
            host,
        );
        await screen.findByText(
            method === 'complete'
                ? 'Lesson completion confirmed.'
                : 'A completion is recorded for this lesson source.',
        );
        expect(api.lessonStudy[method]).toHaveBeenCalledExactlyOnceWith(
            studyTarget,
            expect.any(AbortSignal),
        );
        expect(onFailure).not.toHaveBeenCalled();
    },
);

it.each([false, true])(
    'aborts the first committed simulation load on departure and ignores its late failure: resume=%s',
    async (resume) => {
        const pending = deferred<RunPlaybackBody>();
        const session = {
            load: vi
                .fn<SimulationSession<RunPlaybackBody>['load']>()
                .mockReturnValue(pending.promise),
            event: vi.fn<SimulationSession<RunPlaybackBody>['event']>(),
        };
        const onFailure = vi.fn();
        const view = renderLearning(
            <>
                <SimulationPlayer
                    session={session}
                    title="Practice"
                    label="Practice"
                    backLabel="Back"
                    canStart
                    onBack={() => undefined}
                    onFailure={onFailure}
                />
                <FirstCommittedAction name={resume ? 'Resume simulation' : 'Start simulation'} />
            </>,
        );
        expect(session.load).toHaveBeenCalledExactlyOnceWith(resume, expect.any(AbortSignal));
        const signal = session.load.mock.calls[0]?.[1];
        if (!signal) throw new Error('Missing initial request signal');
        view.unmount();
        await act(async () => pending.reject(new Error('late first request failure')));
        expect(signal.aborted).toBe(true);
        expect(onFailure).not.toHaveBeenCalled();
    },
);
