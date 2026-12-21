// @vitest-environment node
import { requiredFixture } from './requiredFixture.js';
import {
    applyContactDetails,
    contactDetails,
} from '@signalsafe/simulator-editor-react/contactModel';
import { expect, it } from 'vitest';
import { validateDeviceJson } from '@signalsafe/simulator-core/validateDeviceJson';
import {
    readAuthoredContacts,
    readContactDetails,
    writeAuthoredContacts,
} from '../../src/simulators/preview/authoredContacts.js';

it('round-trips identity, preferred endpoints and structured addresses through template metadata', () => {
    const source = {
        content_json: { retained: true },
        simulator_json: {
            entry_point: { app: 'phone', screen: 'contacts' },
            contacts: [{ id: 'one', display_name: 'Alice Example', number: '111' }],
            phone: { dial: { digits: '123' } },
        },
    };
    const original = readAuthoredContacts(source)[0];
    const details = contactDetails(requiredFixture(original, 'authored contact'));
    const edited = {
        ...details,
        identity: { firstName: 'Alice', lastName: 'Smith', company: 'Example Ltd' },
        phones: [...details.phones, { id: 'work', label: 'Work', value: '222' }],
        preferredPhone: 'work',
        emails: [{ id: 'mail', label: 'Work', value: 'alice@example.test' }],
        preferredEmail: 'mail',
        addresses: [
            {
                id: 'home',
                label: 'Home',
                value: '1 Main St',
                address: {
                    line1: '1 Main St',
                    line2: 'Unit 2',
                    city: 'Denver',
                    region: 'CO',
                    postalCode: '80202',
                    country: 'US',
                },
            },
        ],
        preferredAddress: 'home',
    };
    const written = writeAuthoredContacts(source, [
        applyContactDetails(requiredFixture(original, 'authored contact'), edited),
    ]);
    const restored = JSON.parse(JSON.stringify(written));
    expect(readContactDetails(restored).one).toEqual(edited);
    expect(readAuthoredContacts(restored)[0]).toMatchObject({
        display_name: 'Alice Smith',
        number: '222',
        email: 'alice@example.test',
        details: edited,
    });
    expect(restored.content_json.retained).toBe(true);
    expect(restored.simulator_json.phone).toEqual(source.simulator_json.phone);
    expect(restored.simulator_json.contacts[0]).not.toHaveProperty('details');
    expect(() => validateDeviceJson(restored.simulator_json)).not.toThrow();
    expect(
        requiredFixture(source.simulator_json.contacts[0], 'source.simulator_json.contacts[0]')
            .display_name,
    ).toBe('Alice Example');
    expect(readContactDetails(writeAuthoredContacts(restored, []))).toEqual({});
});
it('infers existing identity without dropping names and rejects malformed rich contact metadata', () => {
    expect(contactDetails({ id: 'one', display_name: 'Alice Example' }).identity).toEqual({
        firstName: 'Alice',
        lastName: 'Example',
        company: '',
    });
    expect(() =>
        readContactDetails({
            content_json: { simulator_contact_details: { one: { identity: 'bad' } } },
        }),
    ).toThrow();
});
