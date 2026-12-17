import { act, fireEvent, screen } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { CourseLearning } from '../../src/delivery/CourseLearning.js';
import { SimulationPlayer, type SimulationSession } from '../../src/delivery/SimulationPlayer.js';
import type {
    CourseEnrollmentBody,
    RunPlaybackBody,
} from '@signalsafe/learning-core/contracts/delivery/types';
import {
    deliveryClient,
    enrollment,
    renderLearning,
    playback,
} from './fixtures/deliveryFixture.js';
it('prevents duplicate same-tick course completion commands', async () => {
    const api = deliveryClient();
    api.courseLearning.complete.mockReturnValue(new Promise<CourseEnrollmentBody>(() => {}));
    await act(async () => {
        renderLearning(<CourseLearning api={api} enrollmentId="3" onFailure={vi.fn()} />);
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Review lesson completion' }));
    const button = screen.getByRole('button', { name: 'Confirm lesson complete' });
    act(() => {
        fireEvent.click(button);
        fireEvent.click(button);
    });
    expect(api.courseLearning.complete).toHaveBeenCalledOnce();
});
it('prevents duplicate same-tick course restart commands', async () => {
    const api = deliveryClient();
    api.courseLearning.detail.mockResolvedValue({ ...enrollment, status: 'completed' });
    api.courseLearning.restart.mockReturnValue(new Promise<unknown>(() => {}));
    await act(async () => {
        renderLearning(<CourseLearning api={api} enrollmentId="3" onFailure={vi.fn()} />);
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Restart course' }));
    const button = screen.getByRole('button', { name: 'Confirm course restart' });
    act(() => {
        fireEvent.click(button);
        fireEvent.click(button);
    });
    expect(api.courseLearning.restart).toHaveBeenCalledOnce();
});
it('prevents duplicate same-tick simulator starts', () => {
    const session = {
        load: vi
            .fn<SimulationSession<RunPlaybackBody>['load']>()
            .mockReturnValue(new Promise<RunPlaybackBody>(() => {})),
        event: vi
            .fn<SimulationSession<RunPlaybackBody>['event']>()
            .mockResolvedValue({ simulation: playback() }),
    };
    renderLearning(
        <SimulationPlayer
            session={session}
            title="Probe"
            label="Probe"
            backLabel="Back"
            canStart
            onBack={vi.fn()}
            onFailure={vi.fn()}
        />,
    );
    const button = screen.getByRole('button', { name: 'Start simulation' });
    act(() => {
        fireEvent.click(button);
        fireEvent.click(button);
    });
    expect(session.load).toHaveBeenCalledOnce();
});
