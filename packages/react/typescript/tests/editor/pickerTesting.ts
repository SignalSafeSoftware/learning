import { expect } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';

/** Locate the category by its label, then check the action in the active tab panel. */
export function pickerButton(
    name: string,
    dialog = screen.getByRole('dialog', { name: 'Add element' }),
): HTMLElement {
    const label = within(dialog).getByText(name, { selector: 'button span' });
    const panel = label.closest('[role="tabpanel"]');
    const tabId = panel?.getAttribute('aria-labelledby');
    const tab = tabId ? document.getElementById(tabId) : null;
    if (!(panel instanceof HTMLElement) || !tab || !dialog.contains(tab))
        throw new Error(`Missing picker category for ${name}`);
    fireEvent.click(tab);
    expect(tab).toHaveAttribute('aria-selected', 'true');
    const item = within(panel).getByRole('button', { name });
    expect(item).toBeVisible();
    return item;
}
