import { contentObject } from '@signalsafe/simulator-editor-react/SimulatorContentFields';
import {
    homeContentSchema,
    readHomeContent,
} from '@signalsafe/simulator-editor-react/simulatorHomeContent';
/** Authoring metadata is separate from the legacy scenario Home payload. */
export function simulatorHomeContentValue(document: Record<string, unknown>): unknown {
    const metadata = contentObject(document.content_json) ? document.content_json : {};
    return metadata.simulator_home ?? {};
}
export function simulatorHomeContent(document: Record<string, unknown>) {
    const parsed = homeContentSchema.safeParse(simulatorHomeContentValue(document));
    return parsed.success ? parsed.data : readHomeContent({});
}
