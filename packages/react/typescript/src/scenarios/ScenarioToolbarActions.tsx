import type { ReactNode } from 'react';
import DropdownModule from '#bootstrap/Dropdown';
import { EditorActionIcon } from '@signalsafe/content-editor-react/EditorActionIcon';
import { ReadableButton } from '@signalsafe/content-editor-react/ReadableButton';
import { ReadableDropdownToggle } from '@signalsafe/content-editor-react/ReadableDropdownToggle';
import { ReadableDropdownSurface } from '@signalsafe/content-editor-react/ReadableDropdownSurface';
import { TOOLBAR_ITEM_KIND, type ToolbarPanelProps } from '@signalsafe/tree-spec-editor';
const Dropdown = DropdownModule.default ?? DropdownModule;
function Icon({ id }: Readonly<{ id?: string }>) {
    if (id === 'undo' || id === 'redo' || id === 'save-draft')
        return <EditorActionIcon action={id === 'save-draft' ? 'save' : id} />;
    if (id === 'validate') return <i className="bi bi-check2-circle" aria-hidden="true" />;
    if (id === 'templates') return <EditorActionIcon action="templates" />;
    return <i aria-hidden="true" className="bi bi-three-dots" />;
}
function isGraphViewAction(item: ToolbarPanelProps['items'][number]) {
    return (
        item.kind === TOOLBAR_ITEM_KIND.BUTTON &&
        (item.id === 'reset-view' || item.id === 'auto-layout')
    );
}

export function ScenarioLayoutActions({ items }: Readonly<{ items: ToolbarPanelProps['items'] }>) {
    return (
        <>
            {items.map((item) => {
                if (item.kind !== TOOLBAR_ITEM_KIND.BUTTON || !isGraphViewAction(item)) return null;
                return (
                    <Dropdown.Item
                        key={item.id}
                        as="button"
                        type="button"
                        role="menuitem"
                        disabled={item.disabled ?? false}
                        onClick={item.onClick}
                    >
                        {item.label}
                    </Dropdown.Item>
                );
            })}
        </>
    );
}

function hiddenToolbarItem(item: ToolbarPanelProps['items'][number], workflow: ReactNode): boolean {
    return (
        item.id === 'add' ||
        isGraphViewAction(item) ||
        (item.id === 'save-draft' && Boolean(workflow))
    );
}

export function ScenarioToolbarActions({
    items,
    workflow,
}: Readonly<{ items: ToolbarPanelProps['items']; workflow?: ReactNode }>) {
    const addItem = items.find((item) => item.id === 'add');
    const addMenu = addItem?.kind === TOOLBAR_ITEM_KIND.DROPDOWN ? addItem : undefined;
    const addEntries = addMenu?.entries ?? [];
    return (
        <>
            {items.map((item, index) => {
                if (hiddenToolbarItem(item, workflow)) return null;
                if (item.kind === TOOLBAR_ITEM_KIND.BUTTON) {
                    const label =
                        typeof item.label === 'string'
                            ? item.label
                            : (item.title ?? 'Scenario action');
                    return (
                        <ReadableButton
                            key={item.id ?? index}
                            type="button"
                            className="btn btn-outline-secondary btn-sm"
                            aria-label={label}
                            title={label}
                            disabled={item.disabled}
                            onClick={item.onClick}
                        >
                            <Icon {...(item.id === undefined ? {} : { id: item.id })} />
                        </ReadableButton>
                    );
                }
                if (item.kind === TOOLBAR_ITEM_KIND.DROPDOWN) {
                    const label = typeof item.label === 'string' ? item.label : 'Scenario actions';
                    return (
                        <Dropdown key={item.id ?? index}>
                            <Dropdown.Toggle
                                as={ReadableDropdownToggle}
                                className="editor-command-icon"
                                size="sm"
                                variant="outline-secondary"
                                aria-label={label}
                                title={label}
                                disabled={item.disabled}
                            >
                                <Icon {...(item.id === undefined ? {} : { id: item.id })} />
                            </Dropdown.Toggle>
                            <Dropdown.Menu
                                as={ReadableDropdownSurface}
                                role="menu"
                                aria-label={label}
                            >
                                {item.entries.map((entry, n) =>
                                    entry.divider ? (
                                        <Dropdown.Divider key={entry.id ?? n} />
                                    ) : (
                                        <Dropdown.Item
                                            key={entry.id ?? n}
                                            as="button"
                                            type="button"
                                            role="menuitem"
                                            disabled={entry.disabled ?? false}
                                            onClick={() => entry.onClick?.()}
                                        >
                                            {entry.label}
                                        </Dropdown.Item>
                                    ),
                                )}
                                {item.id === 'templates' && addEntries.length > 0 ? (
                                    <>
                                        <Dropdown.Divider />
                                        {addEntries.map((entry) => (
                                            <Dropdown.Item
                                                key={entry.id}
                                                as="button"
                                                type="button"
                                                role="menuitem"
                                                disabled={Boolean(
                                                    addMenu?.disabled || entry.disabled,
                                                )}
                                                onClick={() => entry.onClick?.()}
                                            >
                                                {entry.label}
                                            </Dropdown.Item>
                                        ))}
                                    </>
                                ) : null}
                            </Dropdown.Menu>
                        </Dropdown>
                    );
                }
                if (item.kind === TOOLBAR_ITEM_KIND.CUSTOM)
                    return <span key={item.id ?? index}>{item.render()}</span>;
                return null;
            })}
            {workflow}
        </>
    );
}
