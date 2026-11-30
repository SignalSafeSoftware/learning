import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SimulatorCapabilitiesContext } from '@signalsafe/simulator-react/contract/capabilities';
import { SimulatorContactFormAdapter } from '../../src/simulators/preview/SimulatorContactFormAdapter.js';
import { SlideSimulator } from '../../src/lessons/editor/SlideSimulator.js';
import { createLessonSimulatorSnapshot } from '../../src/lessons/editor/LessonSimulatorLibrary.js';

afterEach(cleanup);
it('keeps capability-disabled contact submission inert even if a host submits the form', () => {
    const save = vi.fn(),
        back = vi.fn();
    const view = render(
        <SimulatorCapabilitiesContext.Provider
            value={{
                editContact: {
                    state: 'unavailable',
                    reason: 'Read-only training contact',
                },
            }}
        >
            <SimulatorContactFormAdapter
                contact={{ id: 'one', displayName: 'Alice', number: '123' }}
                onSave={save}
                onBack={back}
            />
        </SimulatorCapabilitiesContext.Provider>,
    );
    expect(screen.getByRole('button', { name: 'Save contact' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('Read-only training contact');
    const form = view.container.querySelector('form');
    if (!form) throw new Error('Missing shared contact form');
    fireEvent.submit(form);
    expect(save).not.toHaveBeenCalled();
    expect(back).not.toHaveBeenCalled();
});
it('ignores a timeline destination whose referenced email is no longer available', async () => {
    const snapshot = createLessonSimulatorSnapshot(
        { entry_point: { app: 'home', screen: 'home' } },
        {},
        {
            kind: 'staff-draft',
            draft_id: '48d1d49b-284c-4b81-bce4-8129e146c331',
            template_id: '48d1d49b-284c-4b81-bce4-8129e146c332',
            updated_at: '2026-11-22T12:00:00Z',
            name: 'Saved',
        },
    );
    const source = JSON.stringify(snapshot);
    const interact = vi.fn();
    render(
        <SlideSimulator
            device={snapshot.simulator}
            content={snapshot.simulator_content}
            events={[
                {
                    id: 'missing',
                    atMs: 0,
                    command: 'navigate',
                    destination: {
                        app: 'email',
                        screen: 'detail',
                        target: { kind: 'email', id: 'removed' },
                    },
                },
            ]}
            revision={0}
            onInteract={interact}
        />,
    );
    expect(await screen.findByRole('button', { name: 'Settings' })).toBeInTheDocument();
    expect(JSON.stringify(snapshot)).toBe(source);
    expect(interact).not.toHaveBeenCalled();
});
