import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { ToolbarItem } from '@signalsafe/tree-spec-editor';
import {
    ScenarioLayoutActions,
    ScenarioToolbarActions,
} from '../../src/scenarios/ScenarioToolbarActions.js';

it('keeps view commands in Layout and moves prompt creation beneath template commands', async () => {
    const reset = vi.fn();
    const add = vi.fn();
    const template = vi.fn();
    const items: ToolbarItem[] = [
        { kind: 'button', id: 'reset-view', label: 'Reset view', onClick: reset },
        { kind: 'button', label: 'Other layout command', onClick: vi.fn() },
        {
            kind: 'button',
            id: 'auto-layout',
            label: 'Auto layout',
            disabled: true,
            onClick: vi.fn(),
        },
        {
            kind: 'dropdown',
            id: 'add',
            label: 'Add',
            entries: [{ id: 'prompt', label: 'Add prompt', onClick: add }],
        },
        {
            kind: 'dropdown',
            id: 'templates',
            label: 'Templates',
            entries: [
                { label: 'Blank', onClick: template },
                { divider: true, label: '' },
                { label: 'Unavailable', disabled: true },
            ],
        },
        { kind: 'button', id: 'save-draft', label: 'Save draft', onClick: vi.fn() },
    ];
    const view = render(
        <>
            <div data-testid="layout">
                <ScenarioLayoutActions items={items} />
            </div>
            <ScenarioToolbarActions items={items} workflow={<button>Host save</button>} />
        </>,
    );
    await act(async () =>
        fireEvent.click(within(screen.getByTestId('layout')).getByText('Reset view')),
    );
    expect(reset).toHaveBeenCalledOnce();
    expect(screen.getByText('Auto layout')).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByRole('button', { name: 'Save draft' })).toBeNull();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Templates' })));
    await act(async () => fireEvent.click(screen.getByText('Blank')));
    expect(template).toHaveBeenCalledOnce();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Templates' })));
    await act(async () => fireEvent.click(screen.getByText('Add prompt')));
    expect(add).toHaveBeenCalledOnce();
    view.rerender(
        <ScenarioToolbarActions
            items={[
                {
                    kind: 'dropdown',
                    id: 'add',
                    label: 'Add',
                    disabled: true,
                    entries: [{ id: 'prompt', label: 'Add prompt' }],
                },
                items[4]!,
            ]}
        />,
    );
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Templates' })));
    expect(screen.getByText('Add prompt')).toHaveAttribute('aria-disabled', 'true');
});
it('renders SDK buttons, custom slots and fallback accessible labels', async () => {
    const action = vi.fn();
    const items: ToolbarItem[] = [
        ...['undo', 'redo', 'save-draft', 'validate', 'other'].map((id) => ({
            kind: 'button' as const,
            id,
            label: id,
            onClick: action,
        })),
        { kind: 'button', label: <i />, title: 'Titled action', onClick: action },
        { kind: 'button', label: <i />, onClick: action },
        { kind: 'custom', render: () => <span>Custom slot</span> },
        { kind: 'badge', label: 'Not a command' },
        { kind: 'dropdown', label: <i />, entries: [{ label: 'No callback' }] },
    ];
    render(<ScenarioToolbarActions items={items} />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Titled action' })));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Scenario action' })));
    expect(action).toHaveBeenCalledTimes(2);
    expect(screen.getByText('Custom slot')).toBeVisible();
    expect(screen.queryByText('Not a command')).toBeNull();
    await act(async () =>
        fireEvent.click(screen.getByRole('button', { name: 'Scenario actions' })),
    );
    await act(async () => fireEvent.click(screen.getByText('No callback')));
});
