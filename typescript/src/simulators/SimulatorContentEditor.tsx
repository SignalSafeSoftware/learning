import {
    SimulatorDefaultPage,
    SimulatorPagesPicker,
    type SimulatorPageLibrary,
} from './SimulatorPagesPicker.js';
import JsonTextEditor from '@signalsafe/content-editor-react/JsonTextEditor';
import { simulatorHomeContentValue } from './preview/simulatorHomeContent.js';
import { migratePhoneCalls } from '@signalsafe/simulator-core/phoneCalls';
import { SimulatorEditor } from '@signalsafe/simulator-editor-react/SimulatorEditor';
import {
    SimulatorContentFields,
    contentObject,
    contentLabel,
} from '@signalsafe/simulator-editor-react/SimulatorContentFields';
import type {
    SimulatorEditorSectionValue,
    SimulatorEditorView,
    SimulatorEditorSection,
} from '@signalsafe/simulator-editor-react/editorTypes';
import { useMemo, useState, type ReactNode } from 'react';
import type { SimulatorContact } from '@signalsafe/simulator-core/devicePayload';
import { validateDeviceJson } from '@signalsafe/simulator-core/validateDeviceJson';
import { readAuthoredContacts, writeAuthoredContacts } from './preview/authoredContacts.js';
import { portableTemplateJson } from '@signalsafe/learning-core/content/portableJson';
import { migrateTemplateEmailLinks } from './preview/simulatorEmailBody.js';
import {
    conversationDevice,
    readConversations,
    writeConversations,
} from './preview/simulatorConversationsAdapter.js';
import { SimulatorContentPreview } from './SimulatorContentPreview.js';
function decode(text: string): Record<string, unknown> | undefined {
    try {
        const value: unknown = JSON.parse(text);
        if (!contentObject(value) || !portableTemplateJson(value)) return undefined;
        readConversations(value);
        readAuthoredContacts(value);
        const device = value.simulator_json;
        if (contentObject(device) && contentObject(device.phone)) {
            validateDeviceJson(device);
            return migrateTemplateEmailLinks({
                ...value,
                simulator_json: { ...device, phone: migratePhoneCalls(device.phone) },
            });
        }
        return migrateTemplateEmailLinks(value);
    } catch {
        return undefined;
    }
}
const PROPERTY_KEYS = ['key', 'description', 'channel', 'version'];
export function SimulatorContentEditor({
    text,
    pageLibrary,
    onChange,
    disabled,
    propertyHeader,
    view,
    onViewChange,
    onValidityChange,
    onJsonValidityChange,
}: Readonly<{
    text: string;
    pageLibrary?: SimulatorPageLibrary;
    onChange: (text: string) => void;
    disabled: boolean;
    propertyHeader?: ReactNode;
    view?: SimulatorEditorView;
    onViewChange?: (view: SimulatorEditorView) => void;
    onValidityChange?: (valid: boolean) => void;
    onJsonValidityChange?: (valid: boolean) => void;
}>) {
    const [pagesOpen, setPagesOpen] = useState(false);
    const document = useMemo(() => decode(text), [text]);
    const device = contentObject(document?.simulator_json) ? document.simulator_json : {};
    if (!document)
        return (
            <fieldset disabled={disabled}>
                <label className="form-label d-block">
                    Recover unfinished draft JSON{' '}
                    <textarea
                        aria-label="Template content JSON"
                        className="form-control font-monospace"
                        rows={24}
                        maxLength={4000000}
                        value={text}
                        onChange={(event) => onChange(event.target.value)}
                    />
                </label>
            </fieldset>
        );
    const update = (key: string, value: unknown) => {
        onChange(JSON.stringify({ ...document, [key]: value }, null, 2));
    };
    const authoredHome = simulatorHomeContentValue(document);
    const home = contentObject(authoredHome) ? authoredHome : {};
    const sections: SimulatorEditorSectionValue[] = [
        {
            key: 'entry_point',
            label: 'Starting screen',
            value: device.entry_point ?? { app: 'home', screen: 'home' },
        },
        { key: 'messages', label: 'Messages', value: readConversations(document) },
        { key: 'email', label: 'Email', value: device.email ?? {} },
        { key: 'contacts', label: 'Contacts', value: readAuthoredContacts(document) },
        { key: 'phone', label: 'Phone', value: device.phone ?? {} },
        { key: 'internet', label: 'Browser pages', value: device.internet ?? {} },
        { key: 'vault', label: 'Vault', value: home.vault ?? { folders: ['Unfiled'], items: [] } },
        { key: 'settings', label: 'Settings', value: home.settings ?? {} },
        { key: 'photos', label: 'Photos', value: home.photos ?? { items: [] } },
    ];
    const change = (key: SimulatorEditorSection, value: unknown) => {
        if (key === 'vault' || key === 'settings' || key === 'photos') {
            const metadata = contentObject(document.content_json) ? document.content_json : {};
            update('content_json', { ...metadata, simulator_home: { ...home, [key]: value } });
        } else if (key === 'home') {
            const metadata = contentObject(document.content_json) ? document.content_json : {};
            update('content_json', { ...metadata, simulator_home: value });
        } else if (key === 'messages')
            onChange(JSON.stringify(writeConversations(document, value), null, 2));
        else if (key === 'contacts')
            onChange(JSON.stringify(writeAuthoredContacts(document, value), null, 2));
        else if (key === 'entry_point') {
            const next = { ...document, simulator_json: { ...device, entry_point: value } };
            update('simulator_json', conversationDevice(next));
        } else update('simulator_json', { ...device, [key]: value });
    };
    let contacts: readonly SimulatorContact[];
    try {
        const payload: unknown = conversationDevice(document);
        validateDeviceJson(payload);
        contacts = payload.contacts ?? [];
    } catch {
        contacts = [];
    }
    return (
        <SimulatorEditor
            {...(view === undefined ? {} : { view: view })}
            {...(onViewChange === undefined ? {} : { onViewChange: onViewChange })}
            properties={
                propertyHeader === undefined ? undefined : (
                    <fieldset disabled={disabled}>
                        {propertyHeader}
                        {PROPERTY_KEYS.map((key) => (
                            <SimulatorContentFields
                                key={key}
                                label={contentLabel(key)}
                                value={document[key]}
                                onChange={(value) => update(key, value)}
                            />
                        ))}
                    </fieldset>
                )
            }
            {...(pageLibrary
                ? {
                      sectionExtras: {
                          internet: (
                              <SimulatorDefaultPage
                                  document={document}
                                  disabled={disabled}
                                  onChange={(next) => onChange(JSON.stringify(next, null, 2))}
                              />
                          ),
                      },
                      onAddCollection: { internet: () => setPagesOpen(true) },
                      sectionCollectionExtras: {
                          internet: (
                              <SimulatorPagesPicker
                                  open={pagesOpen}
                                  onClose={() => setPagesOpen(false)}
                                  api={pageLibrary}
                                  document={document}
                                  disabled={disabled}
                                  onChange={(next) => onChange(JSON.stringify(next, null, 2))}
                              />
                          ),
                      },
                  }
                : {})}
            sections={sections}
            contacts={contacts}
            disabled={disabled}
            onChange={change}
            validateJson={portableTemplateJson}
            {...(onValidityChange === undefined ? {} : { onValidityChange: onValidityChange })}
            {...(onJsonValidityChange === undefined
                ? {}
                : { onJsonValidityChange: onJsonValidityChange })}
            renderJsonEditor={(context) => <JsonTextEditor {...context} />}
            renderPreview={(context) => {
                try {
                    validateDeviceJson(conversationDevice(document, context.selectedId));
                } catch {
                    return (
                        <p>
                            <output>Complete valid device content to preview the simulator.</output>
                        </p>
                    );
                }
                return <SimulatorContentPreview document={document} {...context} />;
            }}
        />
    );
}
