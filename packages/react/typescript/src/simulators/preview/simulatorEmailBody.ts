import { migrateEmailLinks } from '@signalsafe/simulator-editor-react/emailBody';
import {
    emailMessages,
    updateEmailMessages,
} from '@signalsafe/simulator-editor-react/simulatorEmailContent';
import { contentObject } from '@signalsafe/simulator-editor-react/SimulatorContentFields';

export function migrateDeviceEmailLinks(device: Record<string, unknown>): Record<string, unknown> {
    return Object.hasOwn(device, 'email')
        ? { ...device, email: normalizeEmailContent(device.email) }
        : device;
}
/** Apply the same conversion when reading/editing drafts and preparing publication. */
export function migrateTemplateEmailLinks(
    document: Record<string, unknown>,
): Record<string, unknown> {
    return {
        ...document,
        ...(contentObject(document.simulator_json)
            ? { simulator_json: migrateDeviceEmailLinks(document.simulator_json) }
            : {}),
        ...(Array.isArray(document.variants)
            ? {
                  variants: document.variants.map((item: unknown) =>
                      contentObject(item) && contentObject(item.simulator_json)
                          ? {
                                ...item,
                                simulator_json: migrateDeviceEmailLinks(item.simulator_json),
                            }
                          : item,
                  ),
              }
            : {}),
    };
}

function normalizeEmailContent(value: unknown): unknown {
    const email = migrateEmailLinks(value);
    return contentObject(email) ? updateEmailMessages(email, emailMessages(email)) : email;
}
