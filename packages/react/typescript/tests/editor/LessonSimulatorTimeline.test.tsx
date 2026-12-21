import { requiredFixture } from './requiredFixture.js';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { SimulatorApp } from '@signalsafe/simulator-core/simulatorApp';
import { LessonSlides } from '../../src/lessons/editor/LessonSlides.js';
import {
    createSlideDocument,
    slideDocumentStructureSchema,
} from '../../src/lessons/editor/slideDocument.js';

afterEach(cleanup);

function conversationDocument() {
    const document = createSlideDocument();
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing fixture slide');
    requiredFixture(document.content[slide.id], 'document.content[slide.id]').root = {
        props: {
            title: slide.title,
            simulator: { visible: true, size: 'medium', position: 'right' },
        },
    };
    document.narration.enabled = false;
    document.simulator = {
        entry_point: { app: SimulatorApp.Home, screen: 'home' },
        messages: {
            threads: [{ id: 'conversation', contact_name: 'Verification contact' }],
            thread_detail: {
                id: 'conversation',
                sender_display_name: 'Verification contact',
                sender_number: '+15550101000',
                messages: [{ id: 'message', from: 'them', text: 'Authored conversation message' }],
            },
        },
    };
    slide.events = [
        {
            id: 'open-conversation',
            atMs: 2000,
            command: 'navigate',
            destination: {
                app: 'messages',
                screen: 'thread_detail',
                target: { kind: 'conversation', id: 'conversation' },
            },
        },
    ];
    return document;
}

it('opens a populated conversation from Home at its authored time and resets when seeking back', async () => {
    const document = conversationDocument();
    const { container } = render(<LessonSlides document={document} readOnly />);
    const device = () => {
        const element = container.querySelector('.lesson-slide-device');
        if (!(element instanceof HTMLElement)) throw new Error('Missing simulator');
        return element;
    };
    expect(within(device()).getByRole('heading', { name: 'Home' })).toBeVisible();
    fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
        target: { value: '1900' },
    });
    expect(within(device()).getByRole('heading', { name: 'Home' })).toBeVisible();
    fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
        target: { value: '2000' },
    });
    expect(await within(device()).findByText('Authored conversation message')).toBeVisible();
    fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
        target: { value: '0' },
    });
    expect(within(device()).getByRole('heading', { name: 'Home' })).toBeVisible();
    expect(within(device()).queryByText('Authored conversation message')).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
        target: { value: '16000' },
    });
    await waitFor(() =>
        expect(within(device()).getAllByText('Authored conversation message')).toHaveLength(1),
    );
});

it('keeps Home when a stored conversation event has no available thread', async () => {
    const document = conversationDocument();
    document.simulator.messages = { threads: [] };
    const { container } = render(<LessonSlides document={document} readOnly />);
    fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
        target: { value: '16000' },
    });
    expect(
        await within(container.querySelector('.lesson-slide-device')!).findByRole('heading', {
            name: 'Home',
        }),
    ).toBeVisible();
    expect(screen.queryByText('Authored conversation message')).not.toBeInTheDocument();
});

it('retains a saved email body when replaying the timeline after reopening JSON', async () => {
    const document = conversationDocument();
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing fixture slide');
    const body =
        'Full saved email body with a second paragraph.\nDo not replace this with a snippet.';
    document.simulator.email = {
        messages: [
            {
                id: 'saved-email',
                folder_id: 'inbox',
                subject: 'Saved email',
                from: 'sender@example.test',
                body,
                snippet: 'Short preview',
            },
        ],
    };
    slide.events = [
        {
            id: 'open-email',
            atMs: 3000,
            command: 'navigate',
            destination: {
                app: 'email',
                screen: 'detail',
                target: { kind: 'email', id: 'saved-email' },
            },
        },
    ];
    const reopened = slideDocumentStructureSchema.parse(JSON.parse(JSON.stringify(document)));
    const { container } = render(<LessonSlides document={reopened} readOnly />);
    for (const time of ['3000', '0', '3000']) {
        fireEvent.change(screen.getByRole('slider', { name: 'Slide time' }), {
            target: { value: time },
        });
        if (time === '0') {
            expect(container.querySelector('.prototype-message-body')).toBeNull();
        } else {
            await waitFor(() =>
                expect(container.querySelector('.prototype-message-body')?.textContent).toBe(body),
            );
        }
    }
});
