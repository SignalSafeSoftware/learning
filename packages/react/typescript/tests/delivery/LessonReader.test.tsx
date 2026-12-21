import { act, fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { LessonDetail } from '@signalsafe/learning-core/contracts/delivery/types';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import { LessonReader } from '../../src/delivery/LessonReader.js';
import {
    deferred,
    deliveryClient,
    DeliveryFailure,
    lessonDetail,
    lessonEntry,
    lessonId,
    renderLearning,
} from './fixtures/deliveryFixture.js';
function setup() {
    const api = deliveryClient(),
        onBack = vi.fn(),
        onFailure = vi.fn();
    return { api, onBack, onFailure, entry: lessonEntry };
}
describe('native lesson reader through package ports', () => {
    it('renders the observed markdown revision, host history and separate source completion', async () => {
        const props = setup();
        renderLearning(<LessonReader {...props} />);
        await screen.findByRole('heading', { name: lessonDetail.title });
        expect(screen.getByText('Local Markdown')).toBeVisible();
        expect(screen.getByText('A practical lesson')).toBeVisible();
        expect(screen.getByText('A short summary')).toBeVisible();
        expect(screen.getByText('Check independently')).toBeVisible();
        expect(screen.getByText(`History for ${lessonId}`)).toBeVisible();
        fireEvent.click(screen.getByRole('button', { name: 'Back to lessons' }));
        expect(props.onBack).toHaveBeenCalledOnce();
        fireEvent.click(screen.getByRole('button', { name: 'Reload lesson' }));
        await screen.findByRole('heading', { name: lessonDetail.title });
        expect(props.api.lessons.detail).toHaveBeenCalledTimes(2);
    });
    it('derives a source revision from a direct course lesson link', async () => {
        const props = setup();
        renderLearning(<LessonReader {...props} entry={{ lesson_id: lessonId }} />);
        await screen.findByRole('heading', { name: lessonDetail.title });
        fireEvent.click(screen.getByRole('button', { name: 'Mark lesson complete' }));
        await screen.findByText('Lesson completion confirmed.');
        expect(props.api.lessonStudy.complete).toHaveBeenCalledWith(
            expect.objectContaining({
                source: { kind: 'lesson', lesson_id: lessonId, editing_revision: '1' },
            }),
            expect.any(AbortSignal),
        );
    });
    it.each([{ editing_revision: '2' }, { is_active: false }])(
        'hides changed or archived source %j',
        async (change) => {
            const props = setup();
            props.api.lessons.detail.mockResolvedValue({
                ...lessonDetail,
                ...change,
                title: 'Unreviewed replacement',
            });
            renderLearning(<LessonReader {...props} />);
            await screen.findByRole('heading', { name: 'lesson unavailable' });
            expect(screen.queryByText('Unreviewed replacement')).not.toBeInTheDocument();
            expect(screen.getByRole('button', { name: /Mark lesson complete:/ })).toBeDisabled();
            expect(props.onFailure).toHaveBeenCalledWith(expect.objectContaining({ status: 409 }));
        },
    );
    it.each([
        new DeliveryFailure(401, 'signed_out'),
        new DeliveryFailure(403, 'forbidden'),
        new DeliveryFailure(409, 'conflict'),
        new DeliveryFailure(500, 'authentication_changed'),
        new Error('offline'),
    ])('reports detail failures without leaking stale lesson text: %s', async (error) => {
        const props = setup();
        props.api.lessons.detail.mockRejectedValue(error);
        renderLearning(<LessonReader {...props} />);
        await screen.findByRole('heading', { name: 'lesson unavailable' });
        expect(props.onFailure).toHaveBeenCalledExactlyOnceWith(error);
        expect(screen.queryByText('Local Markdown')).not.toBeInTheDocument();
    });
    it('renders an untitled lesson and suppresses duplicate description/summary/takeaway copy', async () => {
        const props = setup();
        props.api.lessons.detail.mockResolvedValue({
            ...lessonDetail,
            title: '',
            description: 'Same content',
            summary: 'Same content',
            short_takeaway: 'Same content',
        });
        renderLearning(<LessonReader {...props} />);
        await screen.findByRole('heading', { name: 'Untitled lesson' });
        expect(screen.getAllByText('Same content')).toHaveLength(2);
    });
    it('omits empty supplemental fields', async () => {
        const props = setup();
        props.api.lessons.detail.mockResolvedValue({
            ...lessonDetail,
            description: '',
            summary: '',
            short_takeaway: '',
        });
        renderLearning(<LessonReader {...props} />);
        await screen.findByRole('heading', { name: lessonDetail.title });
        expect(screen.queryByText(/Takeaway:/)).not.toBeInTheDocument();
    });
    it('ignores an old source reply after switching to another lesson', async () => {
        const props = setup(),
            pending = deferred<LessonDetail>();
        props.api.lessons.detail.mockReturnValueOnce(pending.promise);
        const view = renderLearning(<LessonReader {...props} />);
        const signal = props.api.lessons.detail.mock.calls[0]?.[1];
        view.rerender(
            <LessonReader
                {...props}
                entry={{ ...lessonEntry, lesson_id: '00000000-0000-4000-8000-000000000999' }}
            />,
        );
        await screen.findByRole('heading', { name: lessonDetail.title });
        expect(signal?.aborted).toBe(true);
        await act(async () => pending.resolve({ ...lessonDetail, title: 'Old private lesson' }));
        expect(screen.queryByText('Old private lesson')).not.toBeInTheDocument();
    });
    it('does not report a rejected request after unmount', async () => {
        const props = setup(),
            pending = deferred<LessonDetail>();
        props.api.lessons.detail.mockReturnValue(pending.promise);
        const view = renderLearning(<LessonReader {...props} />);
        view.unmount();
        await act(async () => pending.reject(new Error('aborted')));
        expect(props.onFailure).not.toHaveBeenCalled();
    });
    it('submits checkpoint commands through the typed lesson-study port', async () => {
        const props = setup();
        props.api.lessons.detail.mockResolvedValue({
            ...lessonDetail,
            content_markdown:
                ':::checkpoint id="check" question="Verify?" options="Yes|No" answer="Yes" :::',
        });
        renderLearning(<LessonReader {...props} />);
        fireEvent.click(await screen.findByDisplayValue('No'));
        fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
        await screen.findByText(/Incorrect/);
        expect(props.api.lessonStudy.checkpoint).toHaveBeenCalledWith(
            expect.objectContaining({ lesson_id: lessonId }),
            expect.objectContaining({
                checkpoint_id: 'check',
                selected_answer: 'No',
                correct: false,
            }),
        );
    });
    it('reports a rejected checkpoint and revokes content on an authorization failure', async () => {
        const props = setup();
        props.api.lessons.detail.mockResolvedValue({
            ...lessonDetail,
            content_markdown:
                ':::checkpoint id="check" question="Verify?" options="Yes|No" answer="Yes" :::',
        });
        const error = new DeliveryFailure(403, 'forbidden');
        props.api.lessonStudy.checkpoint.mockRejectedValue(error);
        renderLearning(<LessonReader {...props} />);
        fireEvent.click(await screen.findByDisplayValue('Yes'));
        fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
        await screen.findByRole('heading', { name: 'lesson unavailable' });
        expect(props.onFailure).toHaveBeenCalledWith(error);
    });
});

it('renders a native slide document using the package reader', async () => {
    const props = setup();
    props.api.lessons.detail.mockResolvedValue({
        ...lessonDetail,
        content_json: createSlideDocument('', 'Authored slides', [
            { name: 'Verify carefully', description: 'Read the authored slide.' },
        ]),
    });
    renderLearning(<LessonReader {...props} />);
    await screen.findByRole('heading', { name: lessonDetail.title });
    expect(screen.getByText('Read the authored slide.')).toBeVisible();
    expect(screen.queryByText('Local Markdown')).not.toBeInTheDocument();
});
