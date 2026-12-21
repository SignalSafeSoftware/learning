import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { ContactFormDetails } from '@signalsafe/simulator-react/views/contacts/contactFormModel';
import type { SimulatorSessionContact } from '@signalsafe/simulator-react/types/session';
import { useSimulatorContactEdits } from '../../src/simulators/preview/SimulatorContactFormAdapter.js';

afterEach(cleanup);
const alice: SimulatorSessionContact = {
    id: 'alice',
    displayName: 'Alice Example',
    number: '111',
    phoneNumbers: [{ label: 'Mobile', value: '111' }],
    emailAddresses: [],
};
const details: ContactFormDetails = {
    identity: { firstName: 'Alice', lastName: 'Example', company: '' },
    phones: [{ id: 'mobile', label: 'Mobile', value: '111' }],
    emails: [],
    addresses: [],
    preferredPhone: 'mobile',
    preferredEmail: null,
    preferredAddress: null,
};
it('keeps stable session handlers across unrelated rerenders while applying saves, additions and deletions', () => {
    const view = renderHook(() => useSimulatorContactEdits());
    const initial = view.result.current;
    view.rerender();
    expect(view.result.current).toBe(initial);
    const updated = { ...alice, displayName: 'Updated Example' };
    act(() => view.result.current.save(alice, updated, details));
    expect(view.result.current.resolve(alice)).toEqual(updated);
    expect(view.result.current.resolve(updated)).toEqual(updated);
    expect(view.result.current.detailsFor(updated)).toEqual(details);
    expect(
        view.result.current.resolve({ ...alice, displayName: 'Authored change' }).displayName,
    ).toBe('Authored change');
    const second = { ...alice, id: 'second', displayName: 'Second contact' };
    act(() => {
        view.result.current.add(second, details);
        view.result.current.add({ ...second, displayName: 'Replacement' }, details);
    });
    expect(view.result.current.apply([alice]).map((contact) => contact.id)).toEqual([
        'alice',
        'second',
    ]);
    expect(view.result.current.apply([alice, second])).toHaveLength(2);
    act(() => view.result.current.remove(updated));
    expect(view.result.current.apply([alice]).map((contact) => contact.id)).toEqual(['second']);
    expect(view.result.current.apply([{ ...alice, displayName: 'Authored change' }])).toHaveLength(
        2,
    );
    expect(alice.displayName).toBe('Alice Example');
});
it('reprojects authored identity/details and follows new authored detail inputs', () => {
    const view = renderHook(({ authored }) => useSimulatorContactEdits(authored), {
        initialProps: { authored: { alice: details } },
    });
    expect(view.result.current.detailsFor(alice)).toEqual(details);
    expect(view.result.current.resolve(alice).phoneNumbers).toEqual([
        { label: 'Mobile', value: '111' },
    ]);
    const changed = {
        ...details,
        identity: { firstName: 'New', lastName: 'Name', company: 'Company' },
    };
    view.rerender({ authored: { alice: changed } });
    expect(view.result.current.detailsFor(alice)).toEqual(changed);
    expect(view.result.current.resolve(alice).displayName).toBe('Alice Example');
});
it('notifies optional commit/remove callbacks from real contact forms without changing the authored contact', () => {
    const back = vi.fn(),
        commit = vi.fn(),
        remove = vi.fn();
    function Host() {
        const contacts = useSimulatorContactEdits();
        return contacts.render(contacts.resolve(alice), back, commit, remove);
    }
    render(<Host />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit contact' }));
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Edited' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save contact' }));
    expect(commit).toHaveBeenCalledWith(expect.objectContaining({ displayName: 'Edited Example' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete contact' }));
    expect(remove).toHaveBeenCalledWith(expect.objectContaining({ displayName: 'Edited Example' }));
    expect(back).toHaveBeenCalledTimes(1);
    expect(alice.displayName).toBe('Alice Example');
});
