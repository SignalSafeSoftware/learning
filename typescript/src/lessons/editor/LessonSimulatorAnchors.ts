import { simulatorAnchorElements } from '@signalsafe/simulator-react/contract/semanticAnchors';
import type { SimulatorDevicePayload } from '@signalsafe/simulator-core/devicePayload';
import type {
    JsonObjectInput,
    SlideCursorAnchor,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import { lessonSimulatorDestinations } from './LessonSimulatorNavigation.js';

export interface LessonSimulatorAnchorOption {
    id: string;
    label: string;
    anchor: SlideCursorAnchor;
}

/** One source inventory keeps cursor records consistent with navigation destinations. */
export function lessonSimulatorAnchors(
    device: SimulatorDevicePayload,
    content?: JsonObjectInput | null,
): readonly LessonSimulatorAnchorOption[] {
    const options: LessonSimulatorAnchorOption[] = [];
    const add = (label: string, anchor: SlideCursorAnchor) => {
        const id = JSON.stringify(anchor);
        if (!options.some((option) => option.id === id)) options.push({ id, label, anchor });
    };
    add('Simulator screen', { kind: 'simulator', anchor: 'screen' });
    add('Home navigation button', { kind: 'simulator', anchor: 'home-control' });
    for (const { label, destination } of lessonSimulatorDestinations(device, content)) {
        const target = destination.target;
        if (target && 'id' in target) {
            const recordId = target.id;
            if (target.kind === 'conversation') {
                add(`${label} · Conversation row`, {
                    kind: 'simulator',
                    anchor: 'conversation-row',
                    recordId,
                });
                add(`${label} · Conversation body`, {
                    kind: 'simulator',
                    anchor: 'conversation-body',
                    recordId,
                });
            } else if (target.kind === 'email') {
                add(`${label} · Email row`, { kind: 'simulator', anchor: 'email-row', recordId });
                add(`${label} · Email body`, { kind: 'simulator', anchor: 'email-body', recordId });
            } else if (target.kind === 'contact') {
                add(`${label} · Contact row`, {
                    kind: 'simulator',
                    anchor: 'contact-row',
                    recordId,
                });
                add(`${label} · Contact detail`, {
                    kind: 'simulator',
                    anchor: 'contact-detail',
                    recordId,
                });
            }
        }
        if (destination.app === 'internet' && destination.screen !== 'pages')
            add(`${label} · Browser page`, {
                kind: 'simulator',
                anchor: 'browser-page',
                recordId: destination.screen,
            });
    }
    return options;
}

function visibleInPhone(element: HTMLElement, root: HTMLElement): boolean {
    const view = element.ownerDocument.defaultView;
    for (let current: HTMLElement | null = element; current; current = current.parentElement) {
        if (
            current.hidden ||
            current.hasAttribute('inert') ||
            current.getAttribute('aria-hidden') === 'true'
        )
            return false;
        const style = view?.getComputedStyle(current);
        if (
            style?.display === 'none' ||
            style?.visibility === 'hidden' ||
            style?.visibility === 'collapse'
        )
            return false;
        if (current === root) break;
    }
    const bounds = element.getBoundingClientRect();
    return bounds.width > 0 && bounds.height > 0;
}

/** Resolve only within this actual phone; unavailable or duplicate visible records have no fallback. */
export function resolveLessonSimulatorAnchor(
    root: HTMLElement,
    anchor: SlideCursorAnchor,
): HTMLElement | undefined {
    if (anchor.kind !== 'simulator') return undefined;
    const matches =
        'recordId' in anchor
            ? simulatorAnchorElements(root, {
                  kind: 'simulator',
                  anchor: anchor.anchor,
                  recordId: anchor.recordId,
              })
            : simulatorAnchorElements(root, { kind: 'simulator', anchor: anchor.anchor });
    const visible = matches.filter((element) => visibleInPhone(element, root));
    return visible.length === 1 ? visible[0] : undefined;
}
