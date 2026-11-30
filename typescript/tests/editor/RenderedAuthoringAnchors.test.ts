import { afterEach, expect, it, vi } from 'vitest';
import {
    lessonSimulatorAnchors,
    resolveLessonSimulatorAnchor,
} from '../../src/lessons/editor/LessonSimulatorAnchors.js';
import type { SimulatorDevicePayload } from '@signalsafe/simulator-core/devicePayload';

function geometry(element: HTMLElement, width = 20, height = 10): void {
    const rect = new DOMRect(0, 0, width, height);
    vi.spyOn(element, 'getBoundingClientRect').mockReturnValue(rect);
    vi.spyOn(element, 'getClientRects').mockReturnValue({
        0: rect,
        length: 1,
        item: (index) => (index === 0 ? rect : null),
        [Symbol.iterator]: () => [rect][Symbol.iterator](),
    });
}
afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
});
it('enumerates named email/contact/browser anchors once per exact record identity', () => {
    const device: SimulatorDevicePayload = {
        entry_point: { app: 'home', screen: 'home' },
        messages: {
            threads: [{ id: 'thread', contact_name: 'Friend', contact_number: '1' }],
            thread_detail: { id: 'thread', messages: [] },
        },
        contacts: [
            { id: 'contact', display_name: 'Contact', number: '1' },
            { id: 'contact', display_name: 'Repeated', number: '2' },
        ],
        email: {
            messages: [
                {
                    id: 'mail',
                    folder_id: 'inbox',
                    subject: 'Subject',
                    from: 'sender@example.test',
                    body: 'Mail body',
                },
            ],
        },
        internet: {
            pages: [{ id: 'login', url: 'https://example.test', title: 'Login', content: 'Page' }],
        },
    };
    const anchors = lessonSimulatorAnchors(device);
    expect(
        anchors.filter(
            (row) => row.anchor.kind === 'simulator' && row.anchor.anchor === 'contact-row',
        ),
    ).toHaveLength(1);
    expect(
        anchors.some(
            (row) =>
                row.anchor.kind === 'simulator' &&
                row.anchor.anchor === 'email-body' &&
                row.anchor.recordId === 'mail',
        ),
    ).toBe(true);
    expect(
        anchors.some(
            (row) =>
                row.anchor.kind === 'simulator' &&
                row.anchor.anchor === 'browser-page' &&
                row.anchor.recordId === 'login',
        ),
    ).toBe(true);
});
it('resolves one visible exact anchor and fails closed for absent, ambiguous or non-simulator targets', () => {
    const root = document.createElement('section');
    root.innerHTML =
        '<button data-simulator-anchor="email-row" data-simulator-record-id="mail">Exact mail</button><span data-simulator-anchor="screen">Screen</span>';
    document.body.append(root);
    const row = root.querySelector<HTMLElement>('button'),
        screen = root.querySelector<HTMLElement>('span');
    if (!row || !screen) throw new Error('Missing anchor fixture');
    geometry(row);
    geometry(screen);
    expect(
        resolveLessonSimulatorAnchor(root, {
            kind: 'simulator',
            anchor: 'email-row',
            recordId: 'mail',
        }),
    ).toBe(row);
    expect(resolveLessonSimulatorAnchor(root, { kind: 'simulator', anchor: 'screen' })).toBe(
        screen,
    );
    expect(
        resolveLessonSimulatorAnchor(root, {
            kind: 'simulator',
            anchor: 'email-row',
            recordId: 'missing',
        }),
    ).toBeUndefined();
    expect(
        resolveLessonSimulatorAnchor(root, { kind: 'component', componentId: 'component' }),
    ).toBeUndefined();
    const duplicate = row.cloneNode(true);
    if (!(duplicate instanceof HTMLElement)) throw new Error('Missing cloned element');
    root.append(duplicate);
    geometry(duplicate);
    expect(
        resolveLessonSimulatorAnchor(root, {
            kind: 'simulator',
            anchor: 'email-row',
            recordId: 'mail',
        }),
    ).toBeUndefined();
});
it.each([
    'hidden',
    'inert',
    'aria-hidden',
    'display',
    'visibility',
    'collapse',
    'width',
    'height',
] as const)('ignores %s anchors and ancestors', (mode) => {
    const root = document.createElement('section'),
        parent = document.createElement('div'),
        row = document.createElement('button');
    row.dataset.simulatorAnchor = 'screen';
    parent.append(row);
    root.append(parent);
    document.body.append(root);
    geometry(row, mode === 'width' ? 0 : 20, mode === 'height' ? 0 : 10);
    if (mode === 'hidden') parent.hidden = true;
    if (mode === 'inert') parent.setAttribute('inert', '');
    if (mode === 'aria-hidden') parent.setAttribute('aria-hidden', 'true');
    if (mode === 'display') parent.style.display = 'none';
    if (mode === 'visibility') parent.style.visibility = 'hidden';
    if (mode === 'collapse') parent.style.visibility = 'collapse';
    expect(
        resolveLessonSimulatorAnchor(root, { kind: 'simulator', anchor: 'screen' }),
    ).toBeUndefined();
});
it('resolves inert-document anchors without assuming a window is attached', () => {
    const detached = document.implementation.createHTMLDocument('Detached'),
        root = detached.createElement('section'),
        row = detached.createElement('span');
    row.dataset.simulatorAnchor = 'screen';
    root.append(row);
    geometry(row);
    expect(detached.defaultView).toBeNull();
    expect(resolveLessonSimulatorAnchor(root, { kind: 'simulator', anchor: 'screen' })).toBe(row);
});
