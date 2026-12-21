import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ViewportSelect } from '@signalsafe/slide-editor-react/ResponsiveViewport';
afterEach(cleanup);
it('retains a saved custom canvas width until the author explicitly chooses a preset', () => {
    const change = vi.fn();
    const view = render(<ViewportSelect label="Preview width" value="713" onChange={change} />);
    expect(screen.getByRole('combobox')).toHaveValue('713');
    expect(screen.getByRole('option', { name: 'Custom (713px)' })).toBeInTheDocument();
    expect(change).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'mobile' } });
    expect(change).toHaveBeenCalledWith('mobile');
    view.rerender(<ViewportSelect label="Preview width" value="mobile" onChange={change} />);
    expect(screen.queryByRole('option', { name: 'Custom (713px)' })).not.toBeInTheDocument();
});
