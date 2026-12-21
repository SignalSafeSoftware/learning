import { readContactDetails } from './preview/authoredContacts.js';
import { conversationDevice } from './preview/simulatorConversationsAdapter.js';
import { SimulatorContentPreview } from './SimulatorContentPreview.js';
import { useMemo, useState } from 'react';
import { validateDeviceJson } from '@signalsafe/simulator-core/validateDeviceJson';
import type { SimulatorDevicePayload } from '@signalsafe/simulator-core/devicePayload';
import type { StaffSimulatorPublishInput } from '@signalsafe/learning-core/contracts/authoring/types';

export function SimulatorDevicePreview({
    content,
}: Readonly<{
    content: Pick<StaffSimulatorPublishInput, 'simulator_json' | 'variants'> &
        Partial<Pick<StaffSimulatorPublishInput, 'content_json'>>;
}>) {
    const [variant, setVariant] = useState('');
    const value =
        content.variants.find((item) => item.variant_id === variant)?.simulator_json ??
        content.simulator_json;
    const document = useMemo(
        () => ({
            simulator_json: value,
            content_json: variant ? {} : (content.content_json ?? {}),
        }),
        [value, variant, content.content_json],
    );
    const payload = useMemo((): SimulatorDevicePayload | undefined => {
        try {
            readContactDetails(document);
            const adapted = conversationDevice(document);
            validateDeviceJson(adapted);
            return adapted;
        } catch {
            return undefined;
        }
    }, [document]);
    return (
        <section aria-label="Template device preview">
            <h3>Device preview</h3>
            <p>Preview changes are temporary. Use the editor to change saved content.</p>
            {content.variants.length > 0 && (
                <label className="form-label">
                    Preview variant{' '}
                    <select
                        className="form-select"
                        value={variant}
                        onChange={(event) => setVariant(event.target.value)}
                    >
                        <option value="">Base template</option>
                        {content.variants.map((item) => (
                            <option key={item.variant_id} value={item.variant_id}>
                                {item.key}
                            </option>
                        ))}
                    </select>
                </label>
            )}
            {payload === undefined ? (
                <p role="alert">The saved device content cannot be previewed.</p>
            ) : (
                <SimulatorContentPreview
                    key={`${variant}:${JSON.stringify(payload)}`}
                    document={document}
                />
            )}
        </section>
    );
}
