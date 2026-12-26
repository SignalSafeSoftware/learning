import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LessonStudy } from '../../src/delivery/LessonStudy.js';
import {
    deliveryClient,
    lessonDetail,
    lessonEntry,
    renderLearning,
} from './fixtures/deliveryFixture.js';
describe('standalone lesson study navigation', () => {
    it('loads the table through a typed page port and opens and closes the selected lesson', async () => {
        const api = deliveryClient(),
            onBack = vi.fn(),
            onFailure = vi.fn();
        renderLearning(<LessonStudy api={api} onBack={onBack} onFailure={onFailure} />);
        expect(await screen.findByText(lessonEntry.title)).toBeVisible();
        fireEvent.click(await screen.findByRole('button', { name: `Study ${lessonEntry.title}` }));
        await screen.findByRole('heading', { name: lessonDetail.title });
        expect(api.lessons.detail).toHaveBeenCalledWith(
            lessonEntry.lesson_id,
            expect.any(AbortSignal),
        );
        fireEvent.click(screen.getByRole('button', { name: 'Back to lessons' }));
        await screen.findByRole('heading', { name: 'Study a lesson' });
        fireEvent.click(screen.getByRole('button', { name: 'Back to your course' }));
        expect(onBack).toHaveBeenCalledOnce();
        expect(onFailure).not.toHaveBeenCalled();
    });
    it('keeps archived lesson study actions disabled', async () => {
        const api = deliveryClient();
        api.lessons.page.mockResolvedValue({
            items: [{ ...lessonEntry, is_active: false }],
            total: 1,
            page: 0,
            pageSize: 20,
        });
        renderLearning(<LessonStudy api={api} onBack={vi.fn()} onFailure={vi.fn()} />);
        const button = await screen.findByRole('button', { name: `Study ${lessonEntry.title}` });
        expect(button).toBeDisabled();
        fireEvent.click(button);
        expect(api.lessons.detail).not.toHaveBeenCalled();
    });
    it('provides a useful study action label for an untitled lesson', async () => {
        const api = deliveryClient();
        api.lessons.page.mockResolvedValue({
            items: [{ ...lessonEntry, title: '' }],
            total: 1,
            page: 0,
            pageSize: 20,
        });
        renderLearning(<LessonStudy api={api} onBack={vi.fn()} onFailure={vi.fn()} />);
        expect(await screen.findByRole('button', { name: 'Study lesson' })).toBeEnabled();
    });
    it('forwards table request failures to the host', async () => {
        const api = deliveryClient(),
            onFailure = vi.fn(),
            error = new Error('offline');
        api.lessons.page.mockRejectedValue(error);
        renderLearning(<LessonStudy api={api} onBack={vi.fn()} onFailure={onFailure} />);
        await waitFor(() => expect(onFailure).toHaveBeenCalledWith(error));
    });
});
