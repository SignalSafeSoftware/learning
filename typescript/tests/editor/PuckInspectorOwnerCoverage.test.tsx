import { useState } from 'react';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { PuckSlideEditor } from '../../src/lessons/editor/PuckSlideEditor.js';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import type { PuckSlideData } from '../../src/lessons/editor/slideCanvasTypes.js';

afterEach(cleanup);

function setup(initial: PuckSlideData, editing = true, issueId?: string) {
    const provided: PuckSlideData = editing
        ? {
              ...initial,
              root: {
                  props: {
                      title: '',
                      simulator: { visible: false, size: 'medium', position: 'right' },
                      ...initial.root.props,
                  },
              },
          }
        : initial;
    let current = provided;
    const changes = vi.fn();
    let issueTarget = issueId ? { id: issueId, revision: 1 } : undefined;
    function Host() {
        const [data, setData] = useState(provided);
        const [inspector, setInspector] = useState<HTMLDivElement | null>(null);
        const [tree, setTree] = useState<HTMLDivElement | null>(null);
        return (
            <>
                <div ref={setInspector} />
                <div ref={setTree} />
                <PuckSlideEditor
                    data={data}
                    slideId="owner-coverage"
                    editing={editing}
                    timeMs={0}
                    transition="none"
                    simulator={null}
                    addOpen={false}
                    onCloseAdd={() => {}}
                    onChange={(next, label) => {
                        current = next;
                        changes(next, label);
                        setData(next);
                    }}
                    inspectorTarget={inspector}
                    treeTarget={tree}
                    settings={null}
                    narrationSettingsRef={() => {}}
                    simulatorEventsRef={() => {}}
                    slideSelectionKey={0}
                    {...(issueTarget === undefined ? {} : { issueTarget })}
                />
            </>
        );
    }
    const view = render(<Host />);
    return {
        view,
        changes,
        current: () => current,
        clearIssue: () => {
            issueTarget = undefined;
            view.rerender(<Host />);
        },
    };
}
function outline(id: string) {
    const item = document.querySelector<HTMLButtonElement>(`[data-outline-block="${id}"]`);
    if (!item) throw new Error(`Missing outline item ${id}`);
    return item;
}

it('retains empty-root defaults and rejects cleared container/background choices without saving', () => {
    const host = setup({ root: { props: {} }, content: [] });
    expect(screen.getByRole('textbox', { name: 'Slide name' })).toHaveValue('');
    expect(
        within(screen.getByRole('navigation', { name: 'Component selection' })).getByRole(
            'button',
            {
                name: 'Slide',
            },
        ),
    ).toBeVisible();
    fireEvent.change(screen.getByRole('combobox', { name: 'Slide container' }), {
        target: { value: '' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Slide background' }), {
        target: { value: '' },
    });
    expect(host.changes).not.toHaveBeenCalled();
    expect(host.current().root.props?.container).toBeUndefined();
    fireEvent.change(screen.getByRole('combobox', { name: 'Slide background' }), {
        target: { value: 'body' },
    });
    expect(host.current().root.props?.container).toMatchObject({
        fluid: true,
        padding: 3,
        background: 'body',
    });
});

it('clears optional callout styles and rejects out-of-range appearance values while retaining the selected model', () => {
    const host = setup({
        root: { props: { title: '' } },
        content: [
            {
                type: 'Callout',
                props: {
                    id: 'callout-owner',
                    text: '',
                    alignment: 'center',
                    variant: 'warning',
                    opacity: 50,
                    showAfterSeconds: 6,
                    hideAfterSeconds: 13,
                },
            },
        ],
    });
    fireEvent.click(outline('callout-owner'));
    expect(screen.getByLabelText('Component location')).toHaveTextContent('Slide / Callout');
    fireEvent.change(screen.getByRole('combobox', { name: 'Text alignment' }), {
        target: { value: '' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Callout style' }), {
        target: { value: '' },
    });
    expect(host.current().content[0]?.props).toMatchObject({
        alignment: null,
        variant: null,
        opacity: 50,
    });
    const before = host.changes.mock.calls.length;
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Opacity (%)' }), {
        target: { value: '101' },
    });
    expect(host.changes).toHaveBeenCalledTimes(before);
    expect(host.current().content[0]?.props).toMatchObject({ opacity: 50 });
});

it('rejects cleared simulator layout selections and retains the actual configured layout', () => {
    const host = setup({
        root: { props: { simulator: { visible: true, size: 'large', position: 'left' } } },
        content: [],
    });
    fireEvent.click(screen.getByRole('button', { name: '1. Simulator' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Simulator size' }), {
        target: { value: '' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Simulator position' }), {
        target: { value: '' },
    });
    expect(host.changes).not.toHaveBeenCalled();
    expect(host.current().root.props?.simulator).toEqual({
        visible: true,
        size: 'large',
        position: 'left',
    });
});

it('keeps the progress model and distinguishes missing numeric values from invalid relationships', () => {
    const progress = createBootstrapBlock('Progress', 'progress-owner');
    const host = setup({ root: { props: {} }, content: [progress] });
    fireEvent.click(outline('progress-owner'));
    const min = screen.getByRole('spinbutton', { name: 'Min' });
    fireEvent.change(min, { target: { value: '' } });
    expect(screen.getByRole('alert')).not.toHaveTextContent('invalid component relationship');
    expect(host.changes).not.toHaveBeenCalled();
    expect(host.current().content[0]).toEqual(progress);
    fireEvent.change(min, { target: { value: '101' } });
    expect(screen.getByRole('alert')).toHaveTextContent(
        'This property would create an invalid component relationship.',
    );
    expect(host.changes).not.toHaveBeenCalled();
    fireEvent.change(min, { target: { value: '-1' } });
    expect(host.current().content[0]?.props).toMatchObject({ min: -1 });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('duplicates through Meta+D, ignores ordinary keys and returns selection to the slide on Escape', async () => {
    const host = setup({
        root: { props: {} },
        content: [{ type: 'Heading', props: { id: 'keyboard-owner', text: 'Keyboard owner' } }],
    });
    fireEvent.keyDown(outline('keyboard-owner'), { key: 'x' });
    expect(host.changes).not.toHaveBeenCalled();
    fireEvent.keyDown(outline('keyboard-owner'), { key: 'D', metaKey: true });
    expect(host.current().content).toHaveLength(2);
    const added = host.current().content[1];
    if (!added) throw new Error('Missing duplicated heading');
    await waitFor(() => expect(outline(added.props.id)).toHaveFocus());
    fireEvent.keyDown(outline(added.props.id), { key: 'Escape' });
    await waitFor(() =>
        expect(screen.getByRole('textbox', { name: 'Slide name' })).toBeInTheDocument(),
    );
    expect(screen.getByRole('navigation', { name: 'Component selection' })).toHaveTextContent(
        'Slide',
    );
});

it.each(['missing', 'cycle'] as const)(
    'terminates read-only diagnostic selection of a %s parent without modifying the external draft',
    (kind) => {
        const initial: PuckSlideData = {
            root: { props: {} },
            content:
                kind === 'missing'
                    ? [
                          {
                              type: 'Heading',
                              props: {
                                  id: 'diagnostic',
                                  parentId: 'missing-owner',
                                  text: 'Diagnostic draft',
                              },
                          },
                      ]
                    : [
                          {
                              type: 'Group',
                              props: { id: 'diagnostic', parentId: 'other', element: 'div' },
                          },
                          {
                              type: 'Group',
                              props: { id: 'other', parentId: 'diagnostic', element: 'div' },
                          },
                      ],
        };
        const original = JSON.stringify(initial);
        const host = setup(initial, false, 'diagnostic');
        expect(screen.getByRole('group', { name: 'Slide canvas' })).toBeInTheDocument();
        expect(host.changes).not.toHaveBeenCalled();
        expect(JSON.stringify(initial)).toBe(original);
    },
);

it('shows the root title fallback for a read-only draft with omitted root metadata', () => {
    const host = setup({ root: { props: {} }, content: [] }, false);
    expect(screen.getByRole('textbox', { name: 'Slide name' })).toHaveValue('');
    expect(host.changes).not.toHaveBeenCalled();
});

it('renders a read-only optional-text diagnostic draft without inventing stored text', () => {
    const button = createBootstrapBlock('Button', 'empty-button-owner');
    if (button.type !== 'Button') throw new Error('Missing button fixture');
    const host = setup(
        {
            root: { props: {} },
            content: [{ ...button, props: { ...button.props, text: undefined } }],
        },
        false,
    );
    expect(outline('empty-button-owner')).toBeInTheDocument();
    expect(host.current().content[0]?.props).toMatchObject({ text: undefined });
    expect(host.changes).not.toHaveBeenCalled();
});

it('applies shared row and mobile layout presets through the single document validator', () => {
    const row = createBootstrapBlock('Row', 'row');
    const first = {
        type: 'Column' as const,
        props: { id: 'first', parentId: 'row', width: 6, mobileWidth: 12 },
    };
    const second = {
        type: 'Column' as const,
        props: { id: 'second', parentId: 'row', width: 6, mobileWidth: 12 },
    };
    const host = setup({ root: { props: {} }, content: [row, first, second] });
    fireEvent.click(outline('row'));
    fireEvent.change(screen.getByRole('combobox', { name: 'Column layout' }), {
        target: { value: '1' },
    });
    expect(
        host
            .current()
            .content.filter((block) => block.type === 'Column')
            .map((block) => block.props.width),
    ).toEqual([8, 4]);
    fireEvent.click(outline('first'));
    fireEvent.change(screen.getByRole('combobox', { name: 'Mobile layout' }), {
        target: { value: 'keep' },
    });
    expect(host.current().content.find((block) => block.props.id === 'first')?.props).toMatchObject(
        {
            mobileWidth: 8,
        },
    );
});

it('clears an external issue request without reopening Canvas or changing the draft', async () => {
    const host = setup(
        {
            root: { props: {} },
            content: [{ type: 'Heading', props: { id: 'issue-clear', text: 'Issue target' } }],
        },
        true,
        'issue-clear',
    );
    await waitFor(() => expect(outline('issue-clear')).toHaveAttribute('aria-pressed', 'true'));
    fireEvent.click(screen.getByRole('tab', { name: 'Settings' }));
    host.clearIssue();
    expect(screen.getByRole('tab', { name: 'Settings' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Canvas' })).toHaveAttribute('aria-selected', 'false');
    expect(host.current().content[0]?.props).toMatchObject({
        id: 'issue-clear',
        text: 'Issue target',
    });
    expect(host.changes).not.toHaveBeenCalled();
});
