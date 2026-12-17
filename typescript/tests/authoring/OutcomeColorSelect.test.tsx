import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { OutcomeColorSelect } from '../../src/authoring/OutcomeColorSelect.js';
import { selectOutcomeColor } from './selectOutcomeColor.js';

it('offers Bootstrap names with color swatches and allows a custom hex value', async () => {
    const onChange = vi.fn();
    render(
        <OutcomeColorSelect
            id="background"
            label="Background color"
            value="success"
            onChange={onChange}
        />,
    );
    expect(screen.getByLabelText('Background color', { selector: 'select' })).toHaveValue(
        'success',
    );
    await selectOutcomeColor('Background color', '#a1b2c3');
    expect(onChange).toHaveBeenCalledWith('#a1b2c3');
    expect(document.querySelector('input[type=color]')).toBeNull();
    expect(document.querySelector('[style*=background]')).toHaveStyle({
        backgroundColor: '#198754',
    });
});
it('does not create an invalid color or dispatch an update while disabled', async () => {
    const onChange = vi.fn();
    const view = render(
        <OutcomeColorSelect
            id="background"
            label="Background color"
            value="danger"
            onChange={onChange}
        />,
    );
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Background color' }), { which: 1 });
    fireEvent.input(await screen.findByRole('searchbox'), { target: { value: '#not-a-color' } });
    expect(screen.queryByText('#not-a-color', { selector: '.select2-results__option' })).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
    view.rerender(
        <OutcomeColorSelect
            id="background"
            label="Background color"
            value="danger"
            onChange={onChange}
            disabled
        />,
    );
    fireEvent.change(screen.getByLabelText('Background color', { selector: 'select' }), {
        target: { value: 'success' },
    });
    expect(onChange).not.toHaveBeenCalled();
});

it('ignores a programmatically injected invalid option', () => {
    const changed = vi.fn();
    render(<OutcomeColorSelect id="invalid" label="Color" value="success" onChange={changed} />);
    const select = screen.getByLabelText('Color', { selector: 'select' });
    if (!(select instanceof HTMLSelectElement)) throw new Error('Missing color select');
    select.append(new Option('Invalid', 'not-a-color'));
    fireEvent.change(select, { target: { value: 'not-a-color' } });
    expect(changed).not.toHaveBeenCalled();
});
