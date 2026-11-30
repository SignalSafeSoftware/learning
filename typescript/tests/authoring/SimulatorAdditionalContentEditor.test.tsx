import {
    applyContactDetails,
    contactDetails,
} from '@signalsafe/simulator-editor-react/contactModel';
import { writeAuthoredContacts } from '../../src/simulators/preview/authoredContacts.js';
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { validateDeviceJson } from '@signalsafe/simulator-core/validateDeviceJson';
import { SimulatorAdditionalContentEditor } from '@signalsafe/simulator-editor-react/SimulatorAdditionalContentEditor';

it('edits contact values directly with administration fields and no simulator form', () => {
    let saved: unknown;
    function Editor() {
        const [value, setValue] = useState<unknown>([]);
        saved = value;
        return (
            <SimulatorAdditionalContentEditor
                section="contacts"
                value={value}
                onChange={setValue}
            />
        );
    }
    render(<Editor />);
    fireEvent.click(screen.getByRole('button', { name: 'Add contacts item' }));
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Bank' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add phone numbers item' }));
    fireEvent.change(screen.getByLabelText('Phone number'), {
        target: { value: '+1-202-555-0100' },
    });
    expect(screen.queryByLabelText('Contact name')).not.toBeInTheDocument();
    expect(document.querySelector('.simulator-root')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save contact' })).not.toBeInTheDocument();
    expect(saved).toEqual([
        expect.objectContaining({
            display_name: 'Bank',
            phone_numbers: [{ label: 'Mobile', value: '+1-202-555-0100' }],
        }),
    ]);
    const device = writeAuthoredContacts({}, saved).simulator_json;
    if (typeof device !== 'object' || device === null || !('contacts' in device))
        throw new Error('Expected saved simulator contacts');
    expect(() =>
        validateDeviceJson({
            entry_point: { app: 'phone', screen: 'contacts' },
            contacts: device.contacts,
        }),
    ).not.toThrow();
});

it('retains rich contact details when preparing an immutable publication', async () => {
    const { prepareTemplatePublication, newTemplateDraft } =
        await import('../../src/simulators/templateDraft.js');
    const { templateBody } = await import('./staffTemplateFixture.js');
    const { readAuthoredContacts, readContactDetails } =
        await import('../../src/simulators/preview/authoredContacts.js');
    const document = {
        ...templateBody(),
        simulator_json: {
            ...templateBody().simulator_json,
            contacts: [{ id: 'one', display_name: 'Alice Example' }],
        },
    };
    const contact = readAuthoredContacts(document)[0];
    if (!contact) throw new Error('Expected the authored contact');
    const enriched = writeAuthoredContacts(document, [
        applyContactDetails(contact, {
            ...contactDetails(contact),
            identity: { firstName: 'Alice', lastName: 'Example', company: 'Published company' },
        }),
    ]);
    const body = prepareTemplatePublication({
        ...newTemplateDraft(templateBody().device_contract),
        name: 'Published contacts',
        content_json_text: JSON.stringify(enriched),
    });
    const details = readContactDetails(body).one;
    if (!details) throw new Error('Expected retained contact details');
    expect(details.identity?.company).toBe('Published company');
    expect(() => validateDeviceJson(body.simulator_json)).not.toThrow();
});
