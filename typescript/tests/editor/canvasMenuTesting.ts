import { fireEvent, screen, within } from '@testing-library/react';
export function chooseCanvasWidth(label: string) {
    fireEvent.click(screen.getByRole('button', { name: 'Canvas settings' }));
    const field = screen.getByRole('combobox', { name: 'Canvas width' });
    const option = within(field).getByRole('option', { name: label });
    fireEvent.change(field, { target: { value: option.getAttribute('value') } });
    fireEvent.click(screen.getByRole('button', { name: 'Canvas settings' }));
}
