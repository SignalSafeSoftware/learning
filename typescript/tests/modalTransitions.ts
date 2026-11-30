import { fireEvent, waitFor } from '@testing-library/react';
import { expect } from 'vitest';

/** Complete the actual Bootstrap exit after the component has removed its shown state. */
export async function finishModalExit(dialog: HTMLElement) {
    await waitFor(() => expect(dialog).not.toHaveClass('show'));
    fireEvent.transitionEnd(dialog);
}
