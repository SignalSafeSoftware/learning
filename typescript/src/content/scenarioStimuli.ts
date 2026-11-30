import { isRecord } from '@signalsafe/tree-spec';
import { validateDeviceJson } from '@signalsafe/simulator-core/validateDeviceJson';
import { zScenarioSimulatorSnapshot } from '../contracts/authoring/zod.gen.js';
import { portableTemplateJson } from './portableJson.js';

/** New publications require exact released snapshots. Retained old key hints may still be edited. */
export function validScenarioStimuli(value: unknown): boolean {
    if (!portableTemplateJson(value) || !isRecord(value) || !isRecord(value.nodes)) return false;
    for (const node of Object.values(value.nodes)) {
        if (
            !isRecord(node) ||
            !isRecord(node.render_hints) ||
            !Object.prototype.hasOwnProperty.call(node.render_hints, 'simulator')
        )
            continue;
        try {
            const snapshot = zScenarioSimulatorSnapshot.parse(node.render_hints.simulator);
            validateDeviceJson(snapshot.payload);
        } catch {
            return false;
        }
    }
    return true;
}
