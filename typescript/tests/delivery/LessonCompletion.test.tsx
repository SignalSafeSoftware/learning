import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type {
    LessonCompletionBody,
    LessonStudyProgressBody,
} from '@signalsafe/learning-core/contracts/delivery/types';
import { LessonCompletion } from '../../src/delivery/LessonCompletion.js';
import {
    completionReceipt,
    deferred,
    deliveryClient,
    DeliveryFailure,
    identity,
    renderLearning,
    studyProgress,
    studyTarget,
} from './fixtures/deliveryFixture.js';
function setup(canComplete = true) {
    const api = deliveryClient(),
        onFailure = vi.fn();
    const props = { api, target: studyTarget, canComplete, onFailure };
    return { api, onFailure, props };
}
describe('portable lesson completion confirmation and recovery', () => {
    it('writes once with the exact observed source and explicitly reads the completion record', async () => {
        const { api, props, onFailure } = setup();
        renderLearning(<LessonCompletion {...props} />);
        expect(api.lessonStudy.progress).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Mark lesson complete' }));
        await screen.findByText('Lesson completion confirmed.');
        expect(api.lessonStudy.complete).toHaveBeenCalledExactlyOnceWith(
            studyTarget,
            expect.any(AbortSignal),
        );
        expect(screen.getByText(completionReceipt.completed_at)).toBeVisible();
        fireEvent.click(screen.getByRole('button', { name: 'View completion record' }));
        await screen.findByText('A completion is recorded for this lesson source.');
        expect(screen.queryByText('Confirmed completion:')).not.toBeInTheDocument();
        expect(onFailure).not.toHaveBeenCalled();
    });
    it.each([true, false, null])(
        'shows precise source completion provenance %s',
        async (completed) => {
            const { api, props } = setup(false);
            api.lessonStudy.progress.mockResolvedValue({
                ...studyProgress,
                requested_source_completed: completed,
                completed_at: null,
                last_receipt: null,
            });
            renderLearning(<LessonCompletion {...props} />);
            expect(screen.getByRole('button', { name: /Mark lesson complete:/ })).toBeDisabled();
            fireEvent.click(screen.getByRole('button', { name: 'View completion record' }));
            await screen.findByText(
                completed === true
                    ? 'A completion is recorded for this lesson source.'
                    : completed === false
                      ? 'No completion is recorded for this lesson source.'
                      : 'Retained completion has no exact evidence for this lesson source.',
            );
            expect(screen.queryByText(/Last native completion/)).not.toBeInTheDocument();
            expect(api.lessonStudy.complete).not.toHaveBeenCalled();
        },
    );
    it('blocks duplicate submissions while an outcome is pending', async () => {
        const { api, props } = setup(),
            pending = deferred<LessonCompletionBody>();
        api.lessonStudy.complete.mockReturnValue(pending.promise);
        renderLearning(<LessonCompletion {...props} />);
        const button = screen.getByRole('button', { name: 'Mark lesson complete' });
        fireEvent.click(button);
        fireEvent.click(button);
        expect(button).toBeDisabled();
        expect(api.lessonStudy.complete).toHaveBeenCalledOnce();
        await act(async () => pending.resolve(completionReceipt));
        expect(button).toBeEnabled();
    });
    it.each([
        new Error('lost reply'),
        new DeliveryFailure(403, 'forbidden'),
        new DeliveryFailure(409, 'authentication_changed'),
    ])('requires an explicit read after a failed completion: %s', async (error) => {
        const { api, props, onFailure } = setup();
        api.lessonStudy.complete.mockRejectedValue(error);
        renderLearning(<LessonCompletion {...props} />);
        fireEvent.click(screen.getByRole('button', { name: 'Mark lesson complete' }));
        await screen.findByText(/Completion could not be confirmed/);
        expect(onFailure).toHaveBeenCalledExactlyOnceWith(error);
        expect(api.lessonStudy.complete).toHaveBeenCalledOnce();
        expect(api.lessonStudy.progress).not.toHaveBeenCalled();
    });
    it('reports an unavailable progress read and releases controls', async () => {
        const { api, props, onFailure } = setup();
        const error = new Error('read failed');
        api.lessonStudy.progress.mockRejectedValue(error);
        renderLearning(<LessonCompletion {...props} />);
        fireEvent.click(screen.getByRole('button', { name: 'View completion record' }));
        await screen.findByText('The completion record could not be loaded.');
        expect(onFailure).toHaveBeenCalledExactlyOnceWith(error);
        expect(screen.getByRole('button', { name: 'View completion record' })).toBeEnabled();
    });
    it('blocks writes if no authenticated identity can be recovered', async () => {
        const { api, props, onFailure } = setup();
        const error = new Error('signed out');
        api.recoveryIdentity.mockImplementation(() => {
            throw error;
        });
        renderLearning(<LessonCompletion {...props} />);
        expect(
            screen.getByText('Completion access is unavailable for the current account.'),
        ).toBeVisible();
        expect(screen.getByRole('button', { name: 'Mark lesson complete' })).toBeDisabled();
        expect(onFailure).toHaveBeenCalledWith(error);
        fireEvent.click(screen.getByRole('button', { name: 'View completion record' }));
        await screen.findByText('The completion record could not be loaded.');
        expect(api.lessonStudy.progress).not.toHaveBeenCalled();
    });
    it('rejects account changes before a completion is dispatched', async () => {
        const { api, props, onFailure } = setup();
        renderLearning(<LessonCompletion {...props} />);
        api.recoveryIdentity.mockReturnValue({
            ...identity,
            tenant_id: '00000000-0000-4000-8000-000000000999',
        });
        fireEvent.click(screen.getByRole('button', { name: 'Mark lesson complete' }));
        await screen.findByText(/Completion could not be confirmed/);
        expect(onFailure).toHaveBeenCalledWith(
            expect.objectContaining({ code: 'authentication_changed' }),
        );
        expect(api.lessonStudy.complete).not.toHaveBeenCalled();
    });
    it.each(['complete', 'progress'] as const)(
        'discards a %s result if the account changes during the request',
        async (method) => {
            const { api, props, onFailure } = setup();
            const completion = deferred<LessonCompletionBody>(),
                progress = deferred<LessonStudyProgressBody>();
            api.lessonStudy.complete.mockReturnValue(completion.promise);
            api.lessonStudy.progress.mockReturnValue(progress.promise);
            renderLearning(<LessonCompletion {...props} />);
            fireEvent.click(
                screen.getByRole('button', {
                    name: method === 'complete' ? 'Mark lesson complete' : 'View completion record',
                }),
            );
            api.recoveryIdentity.mockReturnValue({ ...identity, profile_id: '2' });
            await act(async () => {
                completion.resolve(completionReceipt);
                progress.resolve(studyProgress);
            });
            expect(onFailure).toHaveBeenCalledWith(
                expect.objectContaining({ code: 'authentication_changed' }),
            );
            expect(screen.queryByText(completionReceipt.completed_at)).not.toBeInTheDocument();
        },
    );
    it.each(['complete', 'progress'] as const)(
        'aborts old %s work and ignores a late reply after changing the client',
        async (method) => {
            const first = setup(),
                next = deliveryClient(),
                completion = deferred<LessonCompletionBody>(),
                progress = deferred<LessonStudyProgressBody>();
            first.api.lessonStudy.complete.mockReturnValue(completion.promise);
            first.api.lessonStudy.progress.mockReturnValue(progress.promise);
            next.lessonStudy.progress.mockResolvedValue({
                ...studyProgress,
                requested_source_completed: false,
            });
            const view = renderLearning(<LessonCompletion {...first.props} />);
            fireEvent.click(
                screen.getByRole('button', {
                    name: method === 'complete' ? 'Mark lesson complete' : 'View completion record',
                }),
            );
            const calls =
                method === 'complete'
                    ? first.api.lessonStudy.complete.mock.calls
                    : first.api.lessonStudy.progress.mock.calls;
            const signal = calls[0]?.[1];
            view.rerender(<LessonCompletion {...first.props} api={next} />);
            expect(signal?.aborted).toBe(true);
            await act(async () => {
                completion.resolve(completionReceipt);
                progress.resolve(studyProgress);
            });
            fireEvent.click(screen.getByRole('button', { name: 'View completion record' }));
            await screen.findByText('No completion is recorded for this lesson source.');
            expect(
                screen.queryByText('A completion is recorded for this lesson source.'),
            ).not.toBeInTheDocument();
            expect(first.onFailure).not.toHaveBeenCalled();
        },
    );
    it.each(['complete', 'progress'] as const)(
        'suppresses an aborted %s failure on unmount',
        async (method) => {
            const { api, props, onFailure } = setup(),
                completion = deferred<LessonCompletionBody>(),
                progress = deferred<LessonStudyProgressBody>();
            api.lessonStudy.complete.mockReturnValue(completion.promise);
            api.lessonStudy.progress.mockReturnValue(progress.promise);
            const view = renderLearning(<LessonCompletion {...props} />);
            fireEvent.click(
                screen.getByRole('button', {
                    name: method === 'complete' ? 'Mark lesson complete' : 'View completion record',
                }),
            );
            view.unmount();
            await act(async () => {
                if (method === 'complete') completion.reject(new Error('aborted'));
                else progress.reject(new Error('aborted'));
            });
            expect(onFailure).not.toHaveBeenCalled();
        },
    );
    it('discards progress on a target revision change', async () => {
        const { props } = setup();
        const view = renderLearning(<LessonCompletion {...props} />);
        fireEvent.click(screen.getByRole('button', { name: 'View completion record' }));
        await screen.findByText('A completion is recorded for this lesson source.');
        view.rerender(
            <LessonCompletion
                {...props}
                target={{
                    ...studyTarget,
                    source: { ...studyTarget.source, editing_revision: '2' },
                }}
            />,
        );
        await waitFor(() =>
            expect(
                screen.queryByText('A completion is recorded for this lesson source.'),
            ).not.toBeInTheDocument(),
        );
    });
});
it.each(['complete', 'progress'] as const)(
    'blocks same-tick repeated %s commands before React paints disabled controls',
    async (method) => {
        const { api, props } = setup(),
            completion = deferred<LessonCompletionBody>(),
            progress = deferred<LessonStudyProgressBody>();
        api.lessonStudy.complete.mockReturnValue(completion.promise);
        api.lessonStudy.progress.mockReturnValue(progress.promise);
        renderLearning(<LessonCompletion {...props} />);
        const button = screen.getByRole('button', {
            name: method === 'complete' ? 'Mark lesson complete' : 'View completion record',
        });
        act(() => {
            fireEvent.click(button);
            fireEvent.click(button);
        });
        expect(
            method === 'complete' ? api.lessonStudy.complete : api.lessonStudy.progress,
        ).toHaveBeenCalledOnce();
        await act(async () => {
            completion.resolve(completionReceipt);
            progress.resolve(studyProgress);
        });
    },
);
