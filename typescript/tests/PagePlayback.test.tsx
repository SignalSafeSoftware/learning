import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { PagePlayback } from '../showcase/PagePlayback.js';
it('routes composed and Markdown examples through the same local navigation capability', () => {
    render(<PagePlayback />);
    expect(screen.getByRole('status')).toHaveTextContent('0:');
    fireEvent.click(within(screen.getByRole('group', { name: 'Composed Page' })).getByRole('link'));
    expect(screen.getByRole('status')).toHaveTextContent('1: https://example.test/verify');
    fireEvent.click(screen.getByRole('button', { name: 'Verification guide' }));
    expect(screen.getByRole('status')).toHaveTextContent('2: https://example.test/verify');
});
