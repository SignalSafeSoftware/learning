import { createContext } from 'react';
import type { SimulatorDevicePayload } from '@signalsafe/simulator-core/devicePayload';
import { validateDeviceJson } from '@signalsafe/simulator-core/validateDeviceJson';
import { homeContentSchema } from '@signalsafe/simulator-editor-react/simulatorHomeContent';
import { readContactDetails } from '../../simulators/preview/authoredContacts.js';
import { conversationDevice } from '../../simulators/preview/simulatorConversationsAdapter.js';
import { migrateDeviceEmailLinks } from '../../simulators/preview/simulatorEmailBody.js';
import type {
    JsonObjectInput,
    LessonSimulatorSource,
    LessonSlideDocumentInput,
    SlideSimulatorSnapshotInput,
} from '@signalsafe/learning-core/content/lessonContracts/types';
import {
    zJsonObjectInput,
    zLessonSimulatorSource,
} from '@signalsafe/learning-core/content/lessonContracts/zod';

export interface LessonSimulatorOption {
    id: string;
    label: string;
}
export interface LessonSimulatorPage {
    options: readonly LessonSimulatorOption[];
    nextPage?: number;
}
export interface LessonSimulatorSnapshot {
    simulator: SimulatorDevicePayload & JsonObjectInput;
    simulator_content: JsonObjectInput;
    simulator_source: LessonSimulatorSource;
}
/** Host adapters retain source scopes and use their existing authenticated library APIs. */
export interface LessonSimulatorLibrary {
    list: (page: number, signal: AbortSignal) => Promise<LessonSimulatorPage>;
    load: (option: LessonSimulatorOption, signal: AbortSignal) => Promise<LessonSimulatorSnapshot>;
}
export const LessonSimulatorLibraryContext = createContext<LessonSimulatorLibrary | null>(null);

/** A self-contained snapshot, never a runtime dependency on its library record. */
export function createLessonSimulatorSnapshot(
    payload: unknown,
    metadata: unknown,
    provenance: unknown,
): LessonSimulatorSnapshot {
    const content = zJsonObjectInput.parse(metadata);
    const simulator = lessonSimulatorPayload(payload, content);
    return {
        simulator: structuredClone(simulator),
        simulator_content: structuredClone(content),
        simulator_source: zLessonSimulatorSource.parse(provenance),
    };
}
/** Validate all known saved-editor metadata before a canvas or reader mounts it. */
export function lessonSimulatorPayload(payload: unknown, metadata: unknown) {
    validateDeviceJson(payload);
    const content = zJsonObjectInput.parse(metadata);
    const document = { simulator_json: payload, content_json: content };
    readContactDetails(document);
    if (content.simulator_home !== undefined) homeContentSchema.parse(content.simulator_home);
    const simulator = zJsonObjectInput.parse(migrateDeviceEmailLinks(conversationDevice(document)));
    validateDeviceJson(simulator);
    return simulator;
}

export function lessonSimulatorSourceId(source: LessonSimulatorSource): string {
    if (source.kind === 'workspace-template')
        return `${source.kind}:${source.tenant_id}:${source.template_id}`;
    return `${source.kind}:${source.kind === 'staff-release' ? source.release_id : source.draft_id}`;
}
export function lessonSimulatorSourceLabel(source: LessonSimulatorSource): string {
    if (source.kind === 'staff-release') return `${source.name} · v${source.version}`;
    if (source.kind === 'staff-draft') return `${source.name} · Draft`;
    return source.name;
}

/** Untouched slides retain their published lesson-wide snapshot without rewriting it. */
export function resolveSlideSimulator(
    document: LessonSlideDocumentInput,
    slideId: string,
): SlideSimulatorSnapshotInput {
    return (
        document.content[slideId]?.root.props.simulator?.snapshot ?? {
            simulator: document.simulator,
            simulator_content: document.simulator_content,
            simulator_source: document.simulator_source,
        }
    );
}

/** The current one-phone slide model uses its stable slide identity as the target. */
export function setSlideSimulatorSnapshot(
    document: LessonSlideDocumentInput,
    slideId: string,
    snapshot: SlideSimulatorSnapshotInput,
): LessonSlideDocumentInput | undefined {
    const content = document.content[slideId];
    if (!content || !document.lesson.slides.some((slide) => slide.id === slideId)) return;
    return {
        ...document,
        content: {
            ...document.content,
            [slideId]: {
                ...content,
                root: {
                    ...content.root,
                    props: {
                        ...content.root.props,
                        simulator: {
                            ...content.root.props.simulator,
                            snapshot: structuredClone(snapshot),
                        },
                    },
                },
            },
        },
    };
}
