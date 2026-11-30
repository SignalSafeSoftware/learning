import { fireEvent, screen, within } from '@testing-library/react';
export function chooseCanvasWidth(label: string) {
    const editing = screen.queryByRole('button', { name: 'Back to editing' }) === null;
    if (editing) fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    const field = screen.getByRole('combobox', { name: 'Canvas width' });
    const option = within(field).getByRole('option', { name: label });
    fireEvent.change(field, { target: { value: option.getAttribute('value') } });
    if (editing) fireEvent.click(screen.getByRole('tab', { name: 'Canvas' }));
}
