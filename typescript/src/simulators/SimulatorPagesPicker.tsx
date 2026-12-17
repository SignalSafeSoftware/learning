import type {
    PageRecord,
    PageVersionRecord,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { createSimulatorId } from '@signalsafe/simulator-core/apps/id';
import ModalModule from '#bootstrap/Modal';
import { useLayoutEffect, useRef, useState } from 'react';
import { NativePagedTable } from '@signalsafe/platform-react/NativePagedTable';
import type { CollectionPage } from '@signalsafe/learning-core/content/collectionPage';
import type { TableConfig, TableQuery } from '@signalsafe/data-table/configuration';
import { contentObject } from '@signalsafe/simulator-editor-react/SimulatorContentFields';

const Modal = ModalModule.default ?? ModalModule;

export type SimulatorLibraryPage = Pick<PageRecord, 'id' | 'key' | 'name' | 'url' | 'content'>;
export interface SimulatorPageLibrary {
    pages(query: TableQuery, signal?: AbortSignal): Promise<CollectionPage<SimulatorLibraryPage>>;
    pinPage(page: SimulatorLibraryPage): Promise<Pick<PageVersionRecord, 'id' | 'key'>>;
}
function urlKey(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    try {
        const url = new URL(value);
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password)
            return null;
        url.hash = '';
        return url.href;
    } catch {
        return null;
    }
}
/** Default selection belongs to the Browser Pages settings, not the collection list. */
export function SimulatorDefaultPage({
    document,
    onChange,
    disabled,
}: Readonly<{
    document: Record<string, unknown>;
    onChange: (document: Record<string, unknown>) => void;
    disabled: boolean;
}>) {
    const device = contentObject(document.simulator_json) ? document.simulator_json : {};
    const internet = contentObject(device.internet) ? device.internet : {};
    const pages = Array.isArray(internet.pages) ? internet.pages.filter(contentObject) : [];
    return (
        <fieldset disabled={disabled}>
            <label className="form-label d-block">
                Default Internet page{' '}
                <select
                    className="form-select"
                    value={typeof pages[0]?.id === 'string' ? pages[0].id : ''}
                    onChange={(event) => {
                        const target = pages.find((item) => item.id === event.target.value);
                        if (target) {
                            const entry = contentObject(device.entry_point)
                                ? device.entry_point
                                : {};
                            const nextDocument = {
                                ...document,
                                simulator_json: {
                                    ...device,
                                    internet: {
                                        ...internet,
                                        pages: [target, ...pages.filter((item) => item !== target)],
                                    },
                                    ...(entry.app === 'internet'
                                        ? { entry_point: { ...entry, screen: target.id } }
                                        : {}),
                                },
                            };
                            onChange(nextDocument);
                        }
                    }}
                >
                    {!pages.length && <option value="">No pages included</option>}
                    {pages.map((item) => (
                        <option key={String(item.id)} value={String(item.id)}>
                            {String(item.title ?? item.url)}
                        </option>
                    ))}
                </select>
            </label>
        </fieldset>
    );
}

/** Library selection changes only authored browser pages, preserving other device content. */
export function SimulatorPagesPicker({
    api,
    document,
    onChange,
    disabled,
    open,
    onClose,
}: Readonly<{
    open: boolean;
    onClose: () => void;
    api: SimulatorPageLibrary;
    document: Record<string, unknown>;
    onChange: (document: Record<string, unknown>) => void;
    disabled: boolean;
}>) {
    const [error, setError] = useState('');
    const [lifetime, setLifetime] = useState({ document, open, disabled, revision: 0 });
    const active = useRef<typeof lifetime | null>(null);
    if (
        lifetime.document !== document ||
        lifetime.open !== open ||
        lifetime.disabled !== disabled
    ) {
        setLifetime({ document, open, disabled, revision: lifetime.revision + 1 });
        setError('');
    }
    useLayoutEffect(() => {
        active.current = lifetime.open && !lifetime.disabled ? lifetime : null;
        return () => {
            active.current = null;
        };
    }, [lifetime]);
    const close = () => {
        active.current = null;
        onClose();
    };
    const device = contentObject(document.simulator_json) ? document.simulator_json : {};
    const internet = contentObject(device.internet) ? device.internet : {};
    const pages = Array.isArray(internet.pages) ? internet.pages.filter(contentObject) : [];
    const metadata = contentObject(document.content_json) ? document.content_json : {};
    const sources = contentObject(metadata.simulator_page_sources)
        ? metadata.simulator_page_sources
        : {};
    const save = (next: Record<string, unknown>[], nextSources = sources) => {
        const entry = contentObject(device.entry_point) ? device.entry_point : {};
        const selected = next.some((item) => item.id === entry.screen);
        onChange({
            ...document,
            simulator_json: {
                ...device,
                internet: { ...internet, pages: next },
                ...(entry.app === 'internet' && !selected
                    ? { entry_point: { ...entry, screen: next[0]?.id ?? 'landing' } }
                    : {}),
            },
            content_json: { ...metadata, simulator_page_sources: nextSources },
        });
    };
    const include = async (item: SimulatorLibraryPage) => {
        if (active.current !== lifetime) return;
        const id = sources[item.id];
        const existing = pages.find((value) => value.id === id);
        const key = urlKey(item.url);
        if (!key || pages.some((value) => value !== existing && urlKey(value.url) === key)) {
            setError('Use a unique HTTP or HTTPS mocked URL for each included page.');
            return;
        }
        let version: { id: string; key: string };
        try {
            version = await api.pinPage(item);
        } catch {
            if (active.current === lifetime)
                setError('The Page version could not be retained. Try again.');
            return;
        }
        if (active.current !== lifetime) return;
        const nextId = existing ? existing.id : `page-${createSimulatorId()}`;
        const snapshot = {
            id: nextId,
            url: item.url,
            title: item.name,
            layout: 'html',
            content: `page:${version.key}@${version.id}`,
        };
        setError('');
        save(
            existing
                ? pages.map((value) => (value === existing ? snapshot : value))
                : [...pages, snapshot],
            { ...sources, [item.id]: nextId },
        );
    };
    const included = (item: SimulatorLibraryPage) =>
        pages.some((value) => value.id === sources[item.id]);
    const config: TableConfig<SimulatorLibraryPage> = {
        id: 'simulator-page-library',
        caption: 'Pages from Content',
        getRowId: (item) => item.id,
        pageSize: 20,
        pageSizes: [10, 20, 50],
        defaultSort: [{ column: 'name', direction: 'asc' }],
        columns: [
            { id: 'name', label: 'Name', kind: 'text', value: (item) => item.name },
            { id: 'url', label: 'URL', kind: 'text', value: (item) => item.url },
        ],
        actions: [
            {
                id: 'include-page',
                icon: 'add',
                label: (item) => `Include ${item.name}`,
                permission: (item) => ({ visible: !included(item), enabled: !disabled }),
                run: include,
            },
            {
                id: 'refresh-page',
                icon: 'refresh',
                label: (item) => `Refresh ${item.name}`,
                permission: (item) => ({ visible: included(item), enabled: !disabled }),
                run: include,
            },
        ],
    };
    return (
        <Modal show={open} onHide={close} size="xl" aria-label="Add Pages from Content">
            <Modal.Header closeButton>
                <Modal.Title>Add Pages from Content</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <p>
                    Included pages are saved copies. Refresh a copy to apply later changes from
                    Content.
                </p>
                {error && <p role="alert">{error}</p>}
                {/* A new lifetime owns its actions; old table cleanup cannot unlock it. */}
                {open && (
                    <NativePagedTable
                        key={lifetime.revision}
                        config={config}
                        queryControls
                        disabled={disabled}
                        read={(query, signal) => {
                            if (active.current === lifetime) setError('');
                            return api.pages(query, signal);
                        }}
                        parseRow={parseLibraryPage}
                        onFailure={() => {
                            if (active.current === lifetime) setError('Pages could not be loaded.');
                        }}
                    />
                )}
            </Modal.Body>
            <Modal.Footer>
                <button type="button" className="btn btn-secondary" onClick={close}>
                    Done
                </button>
            </Modal.Footer>
        </Modal>
    );
}

function parseLibraryPage(value: unknown): SimulatorLibraryPage {
    if (
        !contentObject(value) ||
        typeof value.id !== 'string' ||
        typeof value.key !== 'string' ||
        typeof value.name !== 'string' ||
        typeof value.url !== 'string' ||
        typeof value.content !== 'string'
    ) {
        throw new TypeError('Invalid Page library row.');
    }
    return {
        id: value.id,
        key: value.key,
        name: value.name,
        url: value.url,
        content: value.content,
    };
}
