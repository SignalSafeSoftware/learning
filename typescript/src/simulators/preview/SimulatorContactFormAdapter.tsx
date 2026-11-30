import { ContactDetailPanel } from '@signalsafe/simulator-react/views/contacts/ContactDetailPanel';
import ContactDetailActions from '@signalsafe/simulator-react/views/contacts/ContactDetailActions';
import { createContext, useContext, useState, useCallback, useMemo } from 'react';
import type { SimulatorScreenOverrideProps } from '@signalsafe/simulator-react/contract/screenOverrides';
import ContactEditorForm from '@signalsafe/simulator-react/views/contacts/ContactEditorForm';
import ContactEditorScreen from '@signalsafe/simulator-react/views/contacts/ContactEditorScreen';
import {
    contactFormValues,
    type ContactFormDetails,
    type ContactFormSource,
    type ContactFormValue,
} from '@signalsafe/simulator-react/views/contacts/contactFormModel';
import type { SimulatorSessionContact } from '@signalsafe/simulator-react/types/session';
import { useSimulatorLocale } from '@signalsafe/simulator-react/i18n/SimulatorLocale';
import { useSimulatorCapabilities } from '@signalsafe/simulator-react/contract/capabilities';
import { createSimulatorId } from '@signalsafe/simulator-core/apps/id';

interface EditedContact {
    source: string;
    contact: SimulatorSessionContact;
    details: ContactFormDetails;
}
function contactSource(
    contact: SimulatorSessionContact,
    details?: ContactFormDetails,
): ContactFormSource {
    const values = (
        kind: string,
        rows: readonly { label: string; value: string; number?: string }[],
    ) => rows.map((row, index) => ({ ...row, id: `${contact.id}-${kind}-${index}` }));
    const phones = values(
        'phone',
        contact.phoneNumbers ?? (contact.number ? [{ label: '', value: contact.number }] : []),
    );
    const emails = values(
        'email',
        contact.emailAddresses ?? (contact.email ? [{ label: '', value: contact.email }] : []),
    );
    const addresses = values('address', contact.postalAddresses ?? []);
    return {
        name: contact.displayName,
        details: details ?? {
            phones,
            emails,
            addresses,
            preferredPhone:
                phones.find((row) => row.value === contact.number || row.number === contact.number)
                    ?.id ??
                phones[0]?.id ??
                null,
            preferredEmail:
                emails.find((row) => row.value === contact.email)?.id ?? emails[0]?.id ?? null,
            preferredAddress: addresses[0]?.id ?? null,
        },
    };
}
function updatedContact(
    original: SimulatorSessionContact,
    name: string,
    details: ContactFormDetails,
): SimulatorSessionContact {
    const rows = (items: ContactFormValue[]) =>
        items.map(({ label, value, number }) => ({ label, value, ...(number ? { number } : {}) }));
    const preferred = (items: ContactFormValue[], id: string | null) =>
        items.find((item) => item.id === id) ?? items[0];
    const phone = preferred(details.phones, details.preferredPhone);
    return {
        ...original,
        displayName: name,
        phoneNumbers: rows(details.phones),
        emailAddresses: rows(details.emails),
        postalAddresses: rows(details.addresses),
        number: phone?.number ?? phone?.value ?? '',
        email: preferred(details.emails, details.preferredEmail)?.value ?? '',
    };
}
/** Host data adapter around the exact shared form/frame used by the public device demo. */
export function SimulatorContactFormAdapter({
    contact,
    details,
    onSave,
    onBack,
    adding = false,
}: Readonly<{
    adding?: boolean;
    contact: SimulatorSessionContact;
    details?: ContactFormDetails;
    onSave: (contact: SimulatorSessionContact, details: ContactFormDetails) => void;
    onBack: () => void;
}>) {
    const { t } = useSimulatorLocale();
    const capability = useSimulatorCapabilities().editContact;
    const unavailable = capability && capability.state !== 'enabled' ? capability.reason : '';
    return (
        <ContactEditorScreen title={t(adding ? 'contact.add' : 'contact.edit')}>
            <ContactEditorForm
                contact={contactSource(contact, details)}
                createId={createSimulatorId}
                onCancel={onBack}
                saveDisabled={Boolean(unavailable)}
                notice={unavailable ? <output>{unavailable}</output> : undefined}
                onSubmit={(event) => {
                    event.preventDefault();
                    const result = contactFormValues(new FormData(event.currentTarget));
                    if (!result.name || !result.details) return;
                    onSave(updatedContact(contact, result.name, result.details), result.details);
                    onBack();
                }}
            />
        </ContactEditorScreen>
    );
}
export const SimulatorContactCreationContext = createContext<
    ((contact: SimulatorSessionContact, details: ContactFormDetails) => void) | null
>(null);

/** Stable device route; the host supplies data persistence through context. */
export function SimulatorAddContact({ onBack }: Readonly<SimulatorScreenOverrideProps>) {
    const save = useContext(SimulatorContactCreationContext);
    const [contact] = useState<SimulatorSessionContact>(() => ({
        id: createSimulatorId(),
        displayName: '',
        number: '',
        email: '',
    }));
    return (
        <SimulatorContactFormAdapter
            adding
            contact={contact}
            onBack={onBack}
            onSave={(next, details) => save?.(next, details)}
        />
    );
}

/** Contact list entries open the shared read-only view; editing is an explicit action. */
export function SimulatorContactDetailsAdapter({
    contact,
    details,
    onSave,
    onBack,
    onDelete,
}: Readonly<{
    contact: SimulatorSessionContact;
    details?: ContactFormDetails;
    onSave: (contact: SimulatorSessionContact, details: ContactFormDetails) => void;
    onBack: () => void;
    onDelete: () => void;
}>) {
    const [editing, setEditing] = useState(false);
    const capabilities = useSimulatorCapabilities();
    if (editing)
        return (
            <SimulatorContactFormAdapter
                contact={contact}
                {...(details === undefined ? {} : { details: details })}
                onSave={onSave}
                onBack={() => setEditing(false)}
            />
        );
    return (
        <ContactDetailPanel
            titleOnly
            contact={contact}
            onBack={onBack}
            actions={
                <ContactDetailActions
                    onEdit={() => setEditing(true)}
                    onDelete={onDelete}
                    {...(capabilities.editContact === undefined
                        ? {}
                        : { deleteCapability: capabilities.editContact })}
                />
            }
        />
    );
}
const EMPTY_CONTACT_DETAILS: Readonly<Record<string, ContactFormDetails>> = {};
/** Preview/session edits never write the administration authoring document. */
export function useSimulatorContactEdits(
    authoredDetails: Readonly<Record<string, ContactFormDetails>> = EMPTY_CONTACT_DETAILS,
) {
    const [edits, setEdits] = useState<Record<string, EditedContact>>({});
    const [created, setCreated] = useState<SimulatorSessionContact[]>([]);
    const [deleted, setDeleted] = useState<Record<string, string>>({});
    const edited = useCallback(
        (contact: SimulatorSessionContact) => {
            const entry = edits[contact.id];
            const source = JSON.stringify(contact);
            return entry && (entry.source === source || JSON.stringify(entry.contact) === source)
                ? entry
                : undefined;
        },
        [edits],
    );
    const resolve = useCallback(
        (contact: SimulatorSessionContact) => {
            const details = authoredDetails[contact.id];
            const source = details
                ? updatedContact(contact, contact.displayName, details)
                : contact;
            return edited(source)?.contact ?? source;
        },
        [authoredDetails, edited],
    );
    const save = useCallback(
        (
            original: SimulatorSessionContact,
            next: SimulatorSessionContact,
            details: ContactFormDetails,
        ) => {
            setEdits((previous) => ({
                ...previous,
                [original.id]: {
                    source: edited(original)?.source ?? JSON.stringify(original),
                    contact: next,
                    details,
                },
            }));
        },
        [edited],
    );
    const add = useCallback((contact: SimulatorSessionContact, details: ContactFormDetails) => {
        setCreated((previous) => [...previous.filter((item) => item.id !== contact.id), contact]);
        setEdits((previous) => ({
            ...previous,
            [contact.id]: {
                source: JSON.stringify(contact),
                contact,
                details,
            },
        }));
    }, []);
    const detailsFor = useCallback(
        (contact: SimulatorSessionContact) =>
            edited(contact)?.details ?? authoredDetails[contact.id],
        [edited, authoredDetails],
    );
    const remove = useCallback(
        (contact: SimulatorSessionContact) =>
            setDeleted((previous) => ({ ...previous, [contact.id]: JSON.stringify(contact) })),
        [],
    );
    const apply = useCallback(
        (rows: readonly SimulatorSessionContact[]) =>
            [...rows, ...created.filter((contact) => !rows.some((row) => row.id === contact.id))]
                .map((contact) => resolve(contact))
                .filter((contact) => deleted[contact.id] !== JSON.stringify(contact)),
        [created, resolve, deleted],
    );
    const render = useCallback(
        (
            contact: SimulatorSessionContact,
            onBack: () => void,
            onCommit?: (contact: SimulatorSessionContact) => void,
            onRemove?: (contact: SimulatorSessionContact) => void,
        ) => (
            <SimulatorContactDetailsAdapter
                key={contact.id}
                contact={edited(contact)?.contact ?? contact}
                {...((edited(contact)?.details ?? authoredDetails[contact.id]) === undefined
                    ? {}
                    : { details: edited(contact)?.details ?? authoredDetails[contact.id] })}
                onBack={onBack}
                onDelete={() => {
                    onRemove?.(contact);
                    setDeleted((previous) => ({
                        ...previous,
                        [contact.id]: JSON.stringify(contact),
                    }));
                    onBack();
                }}
                onSave={(next, details) => {
                    onCommit?.(next);
                    save(contact, next, details);
                }}
            />
        ),
        [edited, authoredDetails, save],
    );
    return useMemo(
        () => ({ save, add, detailsFor, remove, apply, resolve, render }),
        [save, add, detailsFor, remove, apply, resolve, render],
    );
}
