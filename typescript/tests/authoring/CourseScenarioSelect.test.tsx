import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CourseScenarioSelect } from '../../src/courses/CourseScenarioSelect.js';
import { ContentFixtureClient as StaffClient } from './ContentFixtureClient.js';
import { dependency, LESSON_RELEASE } from './staffCourseFixture.js';

function setup() {
    const api = new StaffClient(vi.fn<typeof fetch>());
    vi.spyOn(api, 'contentPage').mockResolvedValue({
        items: [
            {
                kind: 'scenario',
                record_id: LESSON_RELEASE,
                record_type: 'release',
                status: 'Published',
                title: 'Verify a bank alert',
                version: 2,
                category: '',
                updated_at: '2026-10-16T00:00:00Z',
            },
        ],
        page: 0,
        pageSize: 100,
        total: 1,
    });
    vi.spyOn(api, 'courseDependency').mockResolvedValue({
        ...dependency,
        step_type: 'baseline_test',
    });
    return api;
}

describe('Select2 course scenario selection', () => {
    it('searches scenario names and selects the exact published version without a release-ID form', async () => {
        const api = setup();
        const onChange = vi.fn();
        render(
            <CourseScenarioSelect
                api={api}
                kind="baseline_test"
                label="Baseline scenario"
                value={null}
                disabled={false}
                onChange={onChange}
                onFailure={vi.fn()}
            />,
        );
        await waitFor(() =>
            expect(
                screen.getByLabelText('Baseline scenario', { selector: 'select' }),
            ).toBeEnabled(),
        );
        fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Baseline scenario' }), {
            which: 1,
        });
        expect(await screen.findByRole('searchbox')).toBeVisible();
        fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'bank' } });
        await waitFor(() =>
            expect(api.contentPage).toHaveBeenCalledWith(
                'scenario',
                expect.objectContaining({
                    filters: expect.arrayContaining([
                        { column: 'title', operator: 'contains', value: 'bank' },
                    ]),
                }),
                expect.any(AbortSignal),
            ),
        );
        expect(
            await screen.findByText('Verify a bank alert · version 2', {
                selector: '.select2-results__option',
            }),
        ).toBeVisible();
        fireEvent.mouseUp(
            screen.getByText('Verify a bank alert · version 2', {
                selector: '.select2-results__option',
            }),
        );
        await waitFor(() =>
            expect(onChange).toHaveBeenCalledWith(
                expect.objectContaining({
                    required: false,
                    step_type: 'baseline_test',
                    content: dependency.content,
                }),
            ),
        );
        expect(screen.queryByLabelText('Published release ID')).not.toBeInTheDocument();
    });

    it('rejects a withdrawn selection without replacing the saved value', async () => {
        const api = setup();
        vi.mocked(api.courseDependency).mockResolvedValue({
            ...dependency,
            step_type: 'baseline_test',
            withdrawn_at: '2026-10-16T00:00:00Z',
        });
        const onChange = vi.fn();
        render(
            <CourseScenarioSelect
                api={api}
                kind="baseline_test"
                label="Baseline scenario"
                value={null}
                disabled={false}
                onChange={onChange}
                onFailure={vi.fn()}
            />,
        );
        const select = screen.getByLabelText('Baseline scenario', { selector: 'select' });
        await waitFor(() => expect(select).toBeEnabled());
        fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Baseline scenario' }), {
            which: 1,
        });
        fireEvent.mouseUp(
            await screen.findByText('Verify a bank alert · version 2', {
                selector: '.select2-results__option',
            }),
        );
        expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');
        expect(onChange).not.toHaveBeenCalled();
        expect(select).toHaveValue('');
    });
});
