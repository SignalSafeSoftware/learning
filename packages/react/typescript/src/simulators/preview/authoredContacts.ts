import {
    parseContactDetails,
    contactDetails,
    applyContactDetails,
} from '@signalsafe/simulator-editor-react/contactModel';
import type { ContactFormDetails } from '@signalsafe/simulator-react/views/contacts/contactFormModel';
const KEY = 'simulator_contact_details';
function object(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}
const text = (value: unknown) => (typeof value === 'string' ? value : '');
export function readContactDetails(document: unknown): Record<string, ContactFormDetails> {
    if (!object(document)) throw new Error('Enter a template object.');
    const metadata = object(document.content_json) ? document.content_json : {};
    if (metadata[KEY] === undefined) return {};
    const value: unknown = metadata[KEY];
    if (!object(value)) throw new Error('Enter contact details keyed by contact id.');
    return Object.fromEntries(
        Object.entries(value).map(([id, details]) => [id, parseContactDetails(details)]),
    );
}
export function readAuthoredContacts(document: Record<string, unknown>): Record<string, unknown>[] {
    const device = object(document.simulator_json) ? document.simulator_json : {};
    const details = readContactDetails(document);
    return Array.isArray(device.contacts)
        ? device.contacts
              .filter(object)
              .map((row) => ({ ...row, details: details[text(row.id)] ?? contactDetails(row) }))
        : [];
}
export function writeAuthoredContacts(
    document: Record<string, unknown>,
    value: unknown,
): Record<string, unknown> {
    if (
        !Array.isArray(value) ||
        value.some((row: unknown) => !object(row) || typeof row.id !== 'string')
    )
        throw new Error('Enter contacts with stable ids.');
    const metadata = object(document.content_json) ? document.content_json : {};
    const device = object(document.simulator_json) ? document.simulator_json : {};
    const details: Record<string, ContactFormDetails> = {};
    const contacts = value.map((row: Record<string, unknown>) => {
        const parsed = contactDetails(row);
        const projected = applyContactDetails(row, parsed);
        details[text(row.id)] = parsed;
        return Object.fromEntries(Object.entries(projected).filter(([key]) => key !== 'details'));
    });
    return {
        ...document,
        content_json: { ...metadata, [KEY]: details },
        simulator_json: { ...device, contacts },
    };
}
