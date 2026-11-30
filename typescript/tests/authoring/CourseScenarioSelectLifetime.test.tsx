import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { CourseScenarioSelect } from '../../src/courses/CourseScenarioSelect.js';
import { ContentFixtureClient } from './ContentFixtureClient.js';

it.each(['unmount', 'replace'] as const)(
    'does not start a queued Select2 search after its owner %s',
    async (departure) => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        try {
            const api = new ContentFixtureClient(vi.fn<typeof fetch>());
            const read = vi
                .spyOn(api, 'contentPage')
                .mockResolvedValue({ items: [], page: 0, pageSize: 20, total: 0 });
            const next = new ContentFixtureClient(vi.fn<typeof fetch>());
            const nextRead = vi
                .spyOn(next, 'contentPage')
                .mockResolvedValue({ items: [], page: 0, pageSize: 20, total: 0 });
            const onChange = vi.fn(),
                onFailure = vi.fn();
            const props = {
                kind: 'baseline_test' as const,
                label: 'Baseline scenario',
                value: null,
                disabled: false,
                onChange,
                onFailure,
            };
            const view = render(<CourseScenarioSelect {...props} api={api} />);
            await act(async () => {
                fireEvent.mouseDown(screen.getByRole('combobox', { name: props.label }), {
                    which: 1,
                });
            });
            expect(read).toHaveBeenCalledTimes(1);
            fireEvent.input(screen.getByRole('searchbox'), { target: { value: 'queued bank' } });
            expect(read).toHaveBeenCalledTimes(1);
            if (departure === 'unmount') view.unmount();
            else view.rerender(<CourseScenarioSelect {...props} api={next} />);
            await act(async () => {
                await vi.advanceTimersByTimeAsync(250);
            });
            expect(read).toHaveBeenCalledTimes(1);
            expect(onFailure).not.toHaveBeenCalled();
            expect(onChange).not.toHaveBeenCalled();
            if (departure === 'replace') {
                await act(async () => {
                    fireEvent.mouseDown(screen.getByRole('combobox', { name: props.label }), {
                        which: 1,
                    });
                });
                expect(nextRead).toHaveBeenCalledOnce();
            }
        } finally {
            cleanup();
            vi.useRealTimers();
            vi.restoreAllMocks();
        }
    },
);
