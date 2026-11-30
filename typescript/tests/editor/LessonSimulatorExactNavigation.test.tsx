import { requiredFixture } from './requiredFixture.js';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { SimulatorEntryPoint } from '@signalsafe/simulator-core/devicePayload';
import { SlideSimulator } from '../../src/lessons/editor/SlideSimulator.js';
import { createLessonSimulatorSnapshot } from '../../src/lessons/editor/LessonSimulatorLibrary.js';
import {
    lessonSimulatorDestinations,
    resolveLessonSimulatorDestination,
} from '../../src/lessons/editor/LessonSimulatorNavigation.js';
import type { SlideTimelineEvent } from '@signalsafe/learning-core/content/lessonContracts/types';

afterEach(cleanup);
const source = {
    kind: 'staff-draft',
    draft_id: '48d1d49b-284c-4b81-bce4-8129e146c331',
    template_id: '48d1d49b-284c-4b81-bce4-8129e146c332',
    updated_at: '2026-11-15T12:00:00Z',
    name: 'Exact navigation',
};
function fixture() {
    return createLessonSimulatorSnapshot(
        {
            entry_point: { app: 'home', screen: 'home' },
            contacts: [
                { id: 'contact-A', display_name: 'First contact', number: '+15550101001' },
                { id: 'contact-B', display_name: 'Second contact', number: '+15550101002' },
            ],
            phone: {
                calls: [
                    { id: 'call-A', type: 'missed', name: 'First call', number: '+15550101001' },
                    {
                        id: 'call-B',
                        type: 'voicemail',
                        name: 'Second call',
                        number: '+15550101002',
                        transcript: 'Second voicemail transcript',
                    },
                ],
            },
            email: {
                messages: [
                    {
                        id: 'email-A',
                        folder_id: 'inbox',
                        subject: 'Same subject',
                        from: 'first@example.test',
                        body: 'First complete email body',
                        snippet: 'First short',
                    },
                    {
                        id: 'email-B',
                        folder_id: 'inbox',
                        subject: 'Same subject',
                        from: 'second@example.test',
                        body: 'Second complete email body',
                        snippet: 'Second short',
                    },
                ],
            },
            internet: {
                pages: [
                    {
                        id: 'PageA',
                        url: 'https://example.test/A',
                        title: 'Upper page',
                        content: 'Exact uppercase page',
                    },
                    {
                        id: 'pagea',
                        url: 'https://example.test/a',
                        title: 'Lower page',
                        content: 'Exact lowercase page',
                    },
                ],
            },
        },
        {
            simulator_home: {
                vault: {
                    folders: ['First folder', 'Second folder'],
                    items: [
                        {
                            id: 'secret-A',
                            title: 'First saved secret',
                            type: 'note',
                            folder: 'First folder',
                            username: '',
                            value: '',
                            site: '',
                            notes: 'First note',
                            createdAt: '2026-11-15T12:00:00Z',
                            updatedAt: '2026-11-15T12:00:00Z',
                        },
                        {
                            id: 'secret-B',
                            title: 'Second saved secret',
                            type: 'note',
                            folder: 'Second folder',
                            username: '',
                            value: '',
                            site: '',
                            notes: 'Second note',
                            createdAt: '2026-11-15T12:00:00Z',
                            updatedAt: '2026-11-15T12:00:00Z',
                        },
                    ],
                },
                photos: {
                    items: ['A', 'B'].map((id) => ({
                        id: `photo-${id}`,
                        title: `Saved photo ${id}`,
                        caption: `Photo ${id}`,
                        asset: {
                            name: `photo-${id}.png`,
                            mime: 'image/png',
                            data: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2ioAAAAASUVORK5CYII=',
                        },
                        original: { capturedAt: '', timeZone: '', latitude: null, longitude: null },
                        metadata: { capturedAt: '', timeZone: '', latitude: null, longitude: null },
                        createdAt: '2026-11-15T12:00:00Z',
                        updatedAt: '2026-11-15T12:00:00Z',
                    })),
                },
            },
            simulator_conversations: [
                {
                    id: 'thread-A',
                    contact_name: 'Same contact',
                    contact_number: '+15550101001',
                    last_at: '',
                    messages: [{ from: 'them', text: 'First complete conversation body' }],
                },
                {
                    id: 'thread-B',
                    contact_name: 'Same contact',
                    contact_number: '+15550101002',
                    last_at: '',
                    messages: [{ from: 'them', text: 'Second complete conversation body' }],
                },
            ],
        },
        source,
    );
}
function event(id: string, destination: SimulatorEntryPoint): SlideTimelineEvent {
    return { id, atMs: 0, command: 'navigate', destination };
}
const email = event('email', {
    app: 'email',
    screen: 'detail',
    target: { kind: 'email', id: 'email-B' },
});
const conversation = event('conversation', {
    app: 'messages',
    screen: 'thread_detail',
    target: { kind: 'conversation', id: 'thread-B' },
});
const home = event('home', { app: 'home', screen: 'home' });

it('navigates the actual phone to exact complete bodies while preserving authored starting data', async () => {
    const saved = fixture();
    const before = JSON.stringify(saved);
    const view = (events: readonly SlideTimelineEvent[], revision = 0) => (
        <SlideSimulator
            device={saved.simulator}
            content={saved.simulator_content}
            events={events}
            revision={revision}
            onInteract={vi.fn()}
        />
    );
    const { container, rerender } = render(view([]));
    expect(screen.getByRole('heading', { name: 'Home' })).toBeInTheDocument();
    rerender(view([email]));
    expect(await screen.findByText('Second complete email body')).toBeVisible();
    expect(screen.queryByText('First complete email body')).toBeNull();
    expect(
        container
            .querySelector('[data-simulator-anchor="email-body"]')
            ?.getAttribute('data-simulator-record-id'),
    ).toBe('email-B');
    rerender(view([email, conversation]));
    expect(await screen.findByText('Second complete conversation body')).toBeVisible();
    expect(screen.queryByText('First complete conversation body')).toBeNull();
    expect(
        container
            .querySelector('[data-simulator-anchor="conversation-body"]')
            ?.getAttribute('data-simulator-record-id'),
    ).toBe('thread-B');
    rerender(view([email, conversation, home]));
    expect(await screen.findByRole('heading', { name: 'Home' })).toBeVisible();
    rerender(view([], 1));
    expect(screen.getByRole('heading', { name: 'Home' })).toBeVisible();
    expect(JSON.stringify(saved)).toBe(before);
});

it('keeps live mailbox mutations across forward Home navigation and resets only for seek/restart', async () => {
    const saved = fixture();
    const trash = event('trash', { app: 'email', screen: 'trash' });
    const view = (events: readonly SlideTimelineEvent[], revision = 0) => (
        <SlideSimulator
            device={saved.simulator}
            content={saved.simulator_content}
            events={events}
            revision={revision}
            onInteract={vi.fn()}
        />
    );
    const { rerender } = render(view([email]));
    fireEvent.click(await screen.findByRole('button', { name: 'Move to trash' }));
    await waitFor(() => expect(screen.queryByText('Second complete email body')).toBeNull());
    rerender(view([email, home]));
    expect(await screen.findByRole('heading', { name: 'Home' })).toBeVisible();
    rerender(view([email, home, trash]));
    expect(await screen.findByText('second@example.test')).toBeVisible();
    rerender(view([trash], 1));
    await waitFor(() => expect(screen.queryByText('second@example.test')).toBeNull());
});

it('uses exact contact and case-sensitive browser identities without falling back on missing records', async () => {
    const saved = fixture();
    const contact = event('contact', {
        app: 'phone',
        screen: 'contacts',
        target: { kind: 'contact', id: 'contact-B' },
    });
    const page = event('page', { app: 'internet', screen: 'PageA' });
    const missing = event('missing', {
        app: 'email',
        screen: 'detail',
        target: { kind: 'email', id: 'missing' },
    });
    const view = (events: readonly SlideTimelineEvent[]) => (
        <SlideSimulator
            device={saved.simulator}
            content={saved.simulator_content}
            events={events}
            revision={0}
            onInteract={vi.fn()}
        />
    );
    const { container, rerender } = render(view([contact]));
    expect(await screen.findByRole('heading', { name: 'Second contact' })).toBeVisible();
    expect(
        container
            .querySelector('[data-simulator-anchor="contact-detail"]')
            ?.getAttribute('data-simulator-record-id'),
    ).toBe('contact-B');
    rerender(view([contact, page]));
    await waitFor(() =>
        expect(
            container
                .querySelector('iframe[data-simulator-anchor="browser-page"]')
                ?.getAttribute('data-simulator-record-id'),
        ).toBe('PageA'),
    );
    rerender(view([contact, page, missing]));
    expect(
        container
            .querySelector('iframe[data-simulator-anchor="browser-page"]')
            ?.getAttribute('data-simulator-record-id'),
    ).toBe('PageA');
    expect(screen.queryByText('First complete email body')).toBeNull();
    expect(
        resolveLessonSimulatorDestination(saved.simulator, saved.simulator_content, {
            app: 'internet',
            screen: 'PAGEA',
        }).ok,
    ).toBe(false);
    const emails = lessonSimulatorDestinations(saved.simulator, saved.simulator_content).filter(
        (option) => option.destination.target?.kind === 'email',
    );
    expect(new Set(emails.map((option) => option.id)).size).toBe(2);
});

it('invalidates cursor readiness for new navigation and reconstructs identical schedules on a source change', async () => {
    const saved = fixture();
    const view = (value: ReturnType<typeof fixture>, events: readonly SlideTimelineEvent[]) => (
        <SlideSimulator
            device={value.simulator}
            content={value.simulator_content}
            events={events}
            revision={0}
            onInteract={vi.fn()}
        />
    );
    const { container, rerender } = render(view(saved, []));
    const phone = container.querySelector('.lesson-slide-device');
    if (!(phone instanceof HTMLElement)) throw new Error('Missing actual phone');
    expect(phone.dataset.lessonNavigationReady).toBe('true');
    const readiness: (string | null)[] = [];
    const observer = new MutationObserver((changes) => {
        for (const change of changes) readiness.push(change.oldValue);
    });
    observer.observe(phone, {
        attributes: true,
        attributeFilter: ['data-lesson-navigation-ready'],
        attributeOldValue: true,
    });
    rerender(view(saved, [email]));
    expect(await screen.findByText('Second complete email body')).toBeVisible();
    await waitFor(() => expect(readiness).toContain('false'));
    expect(readiness).toContain('true');
    expect(phone.dataset.lessonNavigationReady).toBe('true');
    const replacement = fixture();
    const selected = replacement.simulator.email?.messages?.find(
        (message) => message.id === 'email-B',
    );
    if (!selected) throw new Error('Missing replacement record');
    replacement.simulator.email = {
        ...replacement.simulator.email,
        messages: requiredFixture(
            replacement.simulator.email?.messages,
            'replacement email messages',
        ).map((message) =>
            message.id === selected.id
                ? { ...message, body: 'Replacement source body with the same record ID' }
                : message,
        ),
    };
    rerender(view(replacement, [email]));
    expect(screen.queryByText('Second complete email body')).toBeNull();
    expect(
        await screen.findByText('Replacement source body with the same record ID'),
    ).toBeVisible();
    expect(phone.dataset.lessonNavigationReady).toBe('true');
    observer.disconnect();
});

it('opens exact saved call, photo, vault entry and folder targets through the shared device apps', async () => {
    const saved = fixture();
    const calls = event('calls', {
        app: 'phone',
        screen: 'history',
        target: { kind: 'call', id: 'call-B' },
    });
    const photo = event('photo', {
        app: 'home',
        screen: 'home',
        target: { kind: 'photo', id: 'photo-B' },
    });
    const secret = event('secret', {
        app: 'home',
        screen: 'home',
        target: { kind: 'vault-entry', id: 'secret-B' },
    });
    const folder = event('folder', {
        app: 'home',
        screen: 'home',
        target: { kind: 'vault-folder', folder: 'Second folder' },
    });
    const view = (events: readonly SlideTimelineEvent[]) => (
        <SlideSimulator
            device={saved.simulator}
            content={saved.simulator_content}
            events={events}
            revision={0}
            onInteract={vi.fn()}
        />
    );
    const { rerender } = render(view([calls]));
    expect(await screen.findByText('Second voicemail transcript')).toBeVisible();
    rerender(view([calls, photo]));
    await waitFor(() => {
        expect(screen.queryByAltText('Photo A')).toBeNull();
        expect(screen.getByAltText('Photo B')).toBeVisible();
    });
    rerender(view([calls, photo, secret]));
    expect(await screen.findByDisplayValue('Second saved secret')).toBeVisible();
    expect(screen.getByText('Second note')).toBeVisible();
    rerender(view([calls, photo, secret, folder]));
    expect(await screen.findByDisplayValue('Second folder')).toBeVisible();
    expect(screen.queryByDisplayValue('Second saved secret')).toBeNull();
    rerender(view([calls, photo, secret, folder, home]));
    expect(await screen.findByRole('heading', { name: 'Home' })).toBeVisible();
});

it('reconstructs paused active schedule edits and removals without requiring a manual seek', async () => {
    const saved = fixture();
    const first = event('edited-event', {
        app: 'email',
        screen: 'detail',
        target: { kind: 'email', id: 'email-A' },
    });
    const second = event('edited-event', {
        app: 'email',
        screen: 'detail',
        target: { kind: 'email', id: 'email-B' },
    });
    const view = (events: readonly SlideTimelineEvent[]) => (
        <SlideSimulator
            device={saved.simulator}
            content={saved.simulator_content}
            events={events}
            revision={0}
            onInteract={vi.fn()}
        />
    );
    const { container, rerender } = render(view([first]));
    expect(await screen.findByText('First complete email body')).toBeVisible();
    rerender(view([second]));
    expect(screen.queryByText('First complete email body')).toBeNull();
    expect(await screen.findByText('Second complete email body')).toBeVisible();
    expect(container.querySelector('.lesson-slide-device')).toHaveAttribute(
        'data-lesson-navigation-ready',
        'true',
    );
    rerender(view([second, conversation]));
    expect(await screen.findByText('Second complete conversation body')).toBeVisible();
    rerender(view([second]));
    expect(await screen.findByText('Second complete email body')).toBeVisible();
    expect(screen.queryByText('Second complete conversation body')).toBeNull();
    rerender(view([]));
    expect(await screen.findByRole('heading', { name: 'Home' })).toBeVisible();
    expect(container.querySelector('.lesson-slide-device')).toHaveAttribute(
        'data-lesson-navigation-ready',
        'true',
    );
});
