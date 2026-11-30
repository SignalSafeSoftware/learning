import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { SimulatorContentEditor } from '../../src/simulators/SimulatorContentEditor.js';

it('opens authored browser pages on repeated sidebar selections without changing saved data', async () => {
    const onChange = vi.fn();
    render(
        <SimulatorContentEditor
            disabled={false}
            onChange={onChange}
            text={JSON.stringify({
                simulator_json: {
                    entry_point: { app: 'internet', screen: 'landing' },
                    internet: {
                        pages: [
                            {
                                id: 'landing',
                                title: 'Home',
                                url: 'https://device.example.test/',
                                content: 'Home body',
                            },
                            {
                                id: 'projects',
                                title: 'Project brief',
                                url: 'https://device.example.test/projects',
                                content: 'Project body',
                            },
                            {
                                id: 'support',
                                title: 'IT support',
                                url: 'https://device.example.test/support',
                                content: 'Support body',
                            },
                        ],
                    },
                },
            })}
        />,
    );
    fireEvent.click(
        within(screen.getByRole('navigation', { name: 'Simulator content sections' })).getByRole(
            'button',
            { name: 'Browser pages' },
        ),
    );
    const list = within(await screen.findByRole('region', { name: 'Simulator collections' }));
    const preview = within(screen.getByRole('complementary', { name: 'Live simulator preview' }));
    fireEvent.click(list.getByRole('button', { name: 'Project brief' }));
    expect(screen.getByLabelText('Title')).toHaveValue('Project brief');
    expect(preview.getByRole('searchbox', { name: 'Search or enter address' })).toHaveValue(
        'https://device.example.test/projects',
    );
    fireEvent.click(list.getByRole('button', { name: 'IT support' }));
    expect(screen.getByLabelText('Title')).toHaveValue('IT support');
    expect(preview.getByRole('searchbox', { name: 'Search or enter address' })).toHaveValue(
        'https://device.example.test/support',
    );
    fireEvent.click(list.getByRole('button', { name: 'Project brief' }));
    expect(preview.getByRole('searchbox', { name: 'Search or enter address' })).toHaveValue(
        'https://device.example.test/projects',
    );
    expect(onChange).not.toHaveBeenCalled();
});
