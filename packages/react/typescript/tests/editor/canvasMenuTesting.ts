import { act, fireEvent, screen, within } from '@testing-library/react';
export async function chooseCanvasWidth(label: string) {
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Canvas settings' }));
    });
    const field = screen.getByRole('combobox', { name: 'Canvas width' });
    const option = within(field).getByRole('option', { name: label });
    await act(async () => {
        fireEvent.change(field, { target: { value: option.getAttribute('value') } });
    });
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Canvas settings' }));
    });
}
