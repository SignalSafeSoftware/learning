import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SlideSimulator } from '../../src/lessons/editor/SlideSimulator.js';
import type { SlideTimelineEvent } from '@signalsafe/learning-core/content/lessonContracts/types';
afterEach(cleanup);
it('keeps cursor-only timeline entries out of simulator routing while preserving appended settings navigation', async () => {
    const onInteract = vi.fn();
    const device = { entry_point: { app: 'home', screen: 'home' } } as const;
    const cursor: SlideTimelineEvent = {
        id: 'cursor',
        command: 'cursor',
        atMs: 1000,
        durationMs: 1000,
        click: false,
        from: { kind: 'simulator', anchor: 'screen' },
        to: { kind: 'simulator', anchor: 'home-control' },
        color: '#000000',
        rotationDegrees: 0,
    };
    const settings: SlideTimelineEvent = {
        id: 'settings',
        command: 'navigate',
        atMs: 2000,
        destination: { app: 'home', screen: 'settings' },
    };
    const view = render(
        <SlideSimulator device={device} onInteract={onInteract} events={[cursor]} revision={0} />,
    );
    expect(screen.getByRole('heading', { name: 'Home' })).toBeInTheDocument();
    view.rerender(
        <SlideSimulator
            device={device}
            onInteract={onInteract}
            events={[cursor, settings]}
            revision={0}
        />,
    );
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    view.rerender(
        <SlideSimulator
            device={device}
            onInteract={onInteract}
            events={[cursor, settings, { ...cursor, id: 'second-cursor' }]}
            revision={0}
        />,
    );
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
});
