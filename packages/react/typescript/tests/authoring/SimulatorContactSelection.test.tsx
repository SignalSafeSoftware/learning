import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SimulatorContentEditor } from '../../src/simulators/SimulatorContentEditor.js';

it('opens selected authored contacts and reopens a contact after Back without changing saved data', async () => {
    const onChange = vi.fn();
    render(
        <SimulatorContentEditor
            disabled={false}
            onChange={onChange}
            text={JSON.stringify({
                simulator_json: {
                    entry_point: { app: 'phone', screen: 'contacts' },
                    contacts: [
                        {
                            id: 'one',
                            display_name: 'Alice Chen',
                            first_name: 'Alice',
                            last_name: 'Chen',
                            number: '+12025550110',
                        },
                        {
                            id: 'two',
                            display_name: 'Bob Martinez',
                            first_name: 'Bob',
                            last_name: 'Martinez',
                            number: '+12025550111',
                        },
                    ],
                },
            })}
        />,
    );
    fireEvent.click(
        within(screen.getByRole('navigation', { name: 'Simulator content sections' })).getByRole(
            'button',
            { name: 'Contacts' },
        ),
    );
    const list = within(await screen.findByRole('region', { name: 'Simulator collections' }));
    const preview = within(screen.getByRole('complementary', { name: 'Live simulator preview' }));
    fireEvent.click(list.getByText('Alice Chen'));
    expect(screen.getByLabelText('First name')).toHaveValue('Alice');
    await preview.findAllByRole('heading', { name: 'Alice Chen' });
    expect(preview.queryByRole('heading', { name: 'Contacts' })).not.toBeInTheDocument();
    fireEvent.click(list.getByText('Bob Martinez'));
    expect(screen.getByLabelText('First name')).toHaveValue('Bob');
    await preview.findAllByRole('heading', { name: 'Bob Martinez' });
    expect(preview.queryByText('Alice Chen')).not.toBeInTheDocument();
    fireEvent.click(preview.getByRole('button', { name: 'Back' }));
    await preview.findByRole('searchbox', { name: 'Search contacts' });
    fireEvent.click(list.getByText('Bob Martinez'));
    await preview.findAllByRole('heading', { name: 'Bob Martinez' });
    expect(preview.queryByRole('heading', { name: 'Contacts' })).not.toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
});
