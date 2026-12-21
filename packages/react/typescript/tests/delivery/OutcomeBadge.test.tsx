import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { OutcomeBadge } from '../../src/delivery/OutcomeBadge.js';

it('uses the canonical label without appearance when a snapshot is absent or belongs to another outcome', () => {
    const view = render(<OutcomeBadge outcomeKey="safe" />);
    expect(screen.getByRole('status')).toHaveTextContent('Safe');
    expect(screen.getByRole('status')).toHaveStyle({ backgroundColor: '#198754' });
    view.rerender(
        <OutcomeBadge
            outcomeKey="safe"
            outcome={{
                key: 'at_risk',
                name: 'Other',
                color: 'danger',
                text_color: 'light',
                position: 0,
            }}
        />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Safe');
    expect(screen.getByRole('status')).toHaveAttribute('style', '');
});
