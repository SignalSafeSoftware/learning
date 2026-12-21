import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LessonSlidePreview } from '../../src/lessons/editor/PuckSlideEditor.js';
import { SlideSimulator } from '../../src/lessons/editor/SlideSimulator.js';
import { createLessonSimulatorSnapshot } from '../../src/lessons/editor/LessonSimulatorLibrary.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import type { SlideTimelineEvent } from '@signalsafe/learning-core/content/lessonContracts/types';

afterEach(cleanup);

it('keeps the real preview phone and local mailbox mutations across clock ticks while callout timing updates', async () => {
    const document = createSlideDocument('Lifecycle callout');
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing preview slide');
    const data = document.content[slide.id];
    if (!data) throw new Error('Missing preview content');
    data.root.props.simulator = { visible: true, size: 'medium', position: 'right' };
    const callout = data.content.find((block) => block.type === 'Callout');
    if (!callout || callout.type !== 'Callout') throw new Error('Missing timed callout');
    callout.props.text = 'Lifecycle callout';
    callout.props.showAfterSeconds = 1;
    callout.props.hideAfterSeconds = 3;
    const saved = createLessonSimulatorSnapshot(
        {
            entry_point: { app: 'home', screen: 'home' },
            email: {
                messages: [
                    {
                        id: 'mail-A',
                        folder_id: 'inbox',
                        subject: 'First email',
                        from: 'first@example.test',
                        body: 'First complete body',
                    },
                    {
                        id: 'mail-B',
                        folder_id: 'inbox',
                        subject: 'Second email',
                        from: 'second@example.test',
                        body: 'Second complete body',
                    },
                ],
            },
        },
        {},
        {
            kind: 'staff-draft',
            draft_id: '48d1d49b-284c-4b81-bce4-8129e146c331',
            template_id: '48d1d49b-284c-4b81-bce4-8129e146c332',
            updated_at: '2026-11-15T12:00:00Z',
            name: 'Preview lifecycle',
        },
    );
    const open: SlideTimelineEvent = {
        id: 'open-B',
        atMs: 1000,
        command: 'navigate',
        destination: { app: 'email', screen: 'detail', target: { kind: 'email', id: 'mail-B' } },
    };
    const trash: SlideTimelineEvent = {
        id: 'show-trash',
        atMs: 3500,
        command: 'navigate',
        destination: { app: 'email', screen: 'trash' },
    };
    const view = (timeMs: number, events: readonly SlideTimelineEvent[] = [open]) => (
        <LessonSlidePreview
            data={data}
            timeMs={timeMs}
            simulator={
                <SlideSimulator
                    device={saved.simulator}
                    content={saved.simulator_content}
                    events={events}
                    revision={0}
                    onInteract={vi.fn()}
                />
            }
        />
    );
    const { container, rerender } = render(view(1500));
    expect(await screen.findByText('Second complete body')).toBeVisible();
    const phone = container.querySelector('.lesson-slide-device');
    if (!(phone instanceof HTMLElement)) throw new Error('Missing actual preview phone');
    expect(screen.getByText('Lifecycle callout')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Move to trash' }));
    await waitFor(() => expect(phone.querySelector('.prototype-message-body')).toBeNull());
    for (const timeMs of [1600, 2000, 2500, 3100]) {
        rerender(view(timeMs));
        expect(container.querySelector('.lesson-slide-device')).toBe(phone);
        expect(phone.dataset.lessonNavigationReady).toBe('true');
        expect(phone.querySelector('.prototype-message-body')).toBeNull();
    }
    expect(screen.getByText('Lifecycle callout')).not.toBeVisible();
    rerender(view(3500, [open, trash]));
    expect(container.querySelector('.lesson-slide-device')).toBe(phone);
    expect(await screen.findByText('second@example.test')).toBeVisible();
    expect(screen.queryByText('first@example.test')).toBeNull();
});

it('keeps nested row and column preview elements mounted while their timed content changes visibility', () => {
    const document = createSlideDocument('Nested lifecycle');
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing nested slide');
    const data = document.content[slide.id];
    if (!data) throw new Error('Missing nested content');
    data.root.props.simulator = { visible: false, size: 'medium', position: 'right' };
    data.content = [
        { type: 'Row', props: { id: 'row', gap: 3, alignment: 'stretch' } },
        { type: 'Column', props: { id: 'column', parentId: 'row', width: 6, mobileWidth: 12 } },
        {
            type: 'Callout',
            props: {
                id: 'nested-callout',
                parentId: 'column',
                text: 'Nested timed content',
                showAfterSeconds: 1,
                hideAfterSeconds: 3,
            },
        },
    ];
    const { container, rerender } = render(<LessonSlidePreview data={data} timeMs={1500} />);
    const callout = container.querySelector('[data-block-id="nested-callout"]');
    expect(screen.getByText('Nested timed content')).toBeVisible();
    rerender(<LessonSlidePreview data={data} timeMs={2000} />);
    expect(container.querySelector('[data-block-id="nested-callout"]')).toBe(callout);
    expect(screen.getByText('Nested timed content')).toBeVisible();
    rerender(<LessonSlidePreview data={data} timeMs={3500} />);
    expect(container.querySelector('[data-block-id="nested-callout"]')).toBe(callout);
    expect(screen.getByText('Nested timed content')).not.toBeVisible();
});
