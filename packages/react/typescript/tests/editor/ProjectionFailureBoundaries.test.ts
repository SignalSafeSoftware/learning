import { expect, it } from 'vitest';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';
import { orderedSlideBlocks } from '@signalsafe/content-editor-react/layout';
import { slideNarration } from '../../src/lessons/editor/narration.js';

import { lessonSimulatorDestinations } from '../../src/lessons/editor/LessonSimulatorNavigation.js';
import { simulatorPreviewData } from '../../src/simulators/preview/simulatorPreviewData.js';
import type { SimulatorDevicePayload } from '@signalsafe/simulator-core/devicePayload';

it('retains detached and cyclic authored blocks while avoiding duplicate traversal identities', () => {
    const root = { props: { id: 'root' } };
    const duplicate = { props: { id: 'root' } };
    const child = { props: { id: 'child', parentId: 'root' } };
    const detached = { props: { id: 'detached', parentId: 'missing' } };
    const cycle = { props: { id: 'cycle', parentId: 'cycle' } };
    expect(orderedSlideBlocks([root, duplicate, child, detached, cycle])).toEqual([
        root,
        child,
        detached,
        cycle,
    ]);
});

it('omits hidden content and invalid draft pane owners from automatic narration', () => {
    const document = createSlideDocument('', 'Narration', [{ name: 'Slide', description: '' }]);
    const slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing fixture slide');
    expect(() => slideNarration(slide)).toThrow('Missing slide content for narration.');
    const hidden = createBootstrapBlock('Text', 'hidden');
    hidden.props.display = 'none';
    hidden.props.text = 'Never narrated';
    const orphan = createBootstrapBlock('Tab', 'orphan');
    const group = createBootstrapBlock('Group', 'group');
    const wrongOwner = createBootstrapBlock('Tab', 'wrong');
    wrongOwner.props.parentId = group.props.id;
    const visible = createBootstrapBlock('Text', 'visible');
    visible.props.text = 'Visible prose';
    expect(
        slideNarration(slide, {
            root: {
                props: {
                    title: 'Slide',
                    simulator: { visible: false, size: 'medium', position: 'right' },
                },
            },
            content: [hidden, orphan, group, wrongOwner, visible],
        }),
    ).toEqual([{ id: 'intro', atMs: 0, text: 'Visible prose' }]);
});

it('retains legacy selected email details and stable identity labels without display names', () => {
    const device: SimulatorDevicePayload = {
        entry_point: { app: 'home', screen: 'home' },
        messages: {
            threads: [{ id: 'thread', contact_name: '', contact_number: '', last_at: '' }],
        },
        email: {
            detail: { id: 'detail', from: 'sender@example.test', subject: '', body: 'Legacy body' },
        },
        phone: { history: [{ id: 'call', name: '', number: '', direction: 'in', timestamp: '' }] },
    };
    const before = structuredClone(device);
    const destinations = lessonSimulatorDestinations(device);
    expect(destinations).toEqual(
        expect.arrayContaining([
            expect.objectContaining({ label: 'Messages · thread (thread)' }),
            expect.objectContaining({ label: 'Email · detail (detail)' }),
            expect.objectContaining({ label: 'Phone · Call · call (call)' }),
        ]),
    );
    expect(simulatorPreviewData({ simulator_json: device }).mail).toMatchObject([
        { id: 'detail', body: 'Legacy body', folder: 'inbox' },
    ]);
    expect(device).toEqual(before);
});
