import { MAX_IMAGE_UPLOAD_BYTES, IMAGE_UPLOAD_TYPES } from './lessonImageUploads.js';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import ButtonModule from '#bootstrap/Button';
import ModalModule from '#bootstrap/Modal';
const Button = ButtonModule.default ?? ButtonModule;
const Modal = ModalModule.default ?? ModalModule;
import type {
    StaffImageAsset,
    StaffImagePage,
} from '@signalsafe/learning-core/content/lessonContracts/types';

export interface LessonImageLibrary {
    list: (cursor?: string, signal?: AbortSignal) => Promise<StaffImagePage>;
    upload: (file: File, signal?: AbortSignal) => Promise<StaffImageAsset>;
}
export const LessonImageLibraryContext = createContext<LessonImageLibrary | null>(null);

export function ImageAssetPicker({
    hasImage,
    onSelect,
    active = true,
}: Readonly<{ active?: boolean; hasImage: boolean; onSelect: (url: string) => void }>) {
    const library = useContext(LessonImageLibraryContext);
    const [open, setOpen] = useState(false);
    const [items, setItems] = useState<StaffImageAsset[]>([]);
    const [cursor, setCursor] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const controller = useRef<AbortController | null>(null);
    const requestInputs1 = [open, library] as const;
    const [previousRequestInputs1, setPreviousRequestInputs1] = useState<typeof requestInputs1>();
    if (
        !previousRequestInputs1 ||
        requestInputs1.some((value, index) => !Object.is(value, previousRequestInputs1[index]))
    ) {
        setPreviousRequestInputs1(requestInputs1);
        if (!(!open || !library)) {
            setLoading(true);
            setError('');
            setItems([]);
            setCursor(null);
            setSearch('');
        }
    }
    useEffect(() => {
        if (!open || !library) return;
        const request = new AbortController();
        controller.current = request;

        library
            .list(undefined, request.signal)
            .then((page) => {
                if (!request.signal.aborted) {
                    setItems(page.items);
                    setCursor(page.next_cursor);
                }
            })
            .catch(() => {
                if (!request.signal.aborted)
                    setError('Could not load images. Close this window and try again.');
            })
            .finally(() => {
                if (!request.signal.aborted) setLoading(false);
            });
        return () => {
            request.abort();
            controller.current = null;
        };
    }, [open, library]);
    if (!library) return null;
    const select = (asset: StaffImageAsset) => {
        onSelect(asset.url);
        setOpen(false);
    };
    const upload = async (file: File) => {
        const request = controller.current;
        if (!request) return;
        if (
            !IMAGE_UPLOAD_TYPES.includes(file.type) ||
            !file.size ||
            file.size > MAX_IMAGE_UPLOAD_BYTES
        ) {
            setError('Choose a PNG, JPEG, or WebP image up to 5 MB.');
            return;
        }
        setUploading(true);
        setError('');
        try {
            const asset = await library.upload(file, request.signal);
            if (!request.signal.aborted) select(asset);
        } catch {
            if (!request.signal.aborted)
                setError(
                    'Upload failed. Use a PNG, JPEG, or WebP up to 5 MB and 16 megapixels, then try again.',
                );
        } finally {
            if (!request.signal.aborted) setUploading(false);
        }
    };
    const more = async () => {
        const request = controller.current;
        if (!request || !cursor) return;
        setLoading(true);
        setError('');
        try {
            const page = await library.list(cursor, request.signal);
            if (!request.signal.aborted) {
                setItems((current) => [
                    ...current,
                    ...page.items.filter((asset) => !current.some((old) => old.id === asset.id)),
                ]);
                setCursor(page.next_cursor);
            }
        } catch {
            if (!request.signal.aborted) setError('Could not load more images. Try again.');
        } finally {
            if (!request.signal.aborted) setLoading(false);
        }
    };
    return (
        <>
            <Button
                type="button"
                variant="outline-primary"
                onClickCapture={(event) => {
                    // Puck uses native ancestor click listeners for selection. Handle the trigger
                    // in capture so opening this modal cannot select a containing row instead.
                    event.stopPropagation();
                    setUploading(false);
                    setOpen(true);
                }}
            >
                <i className="bi bi-images me-2" aria-hidden="true" />
                {hasImage ? 'Replace image' : 'Choose image'}
            </Button>
            <Modal
                show={active && open}
                restoreFocus={active}
                onHide={() => setOpen(false)}
                size="lg"
                aria-labelledby="lesson-image-library-title"
                centered
            >
                <Modal.Header closeButton>
                    <Modal.Title id="lesson-image-library-title">Image library</Modal.Title>
                </Modal.Header>
                <Modal.Body>
                    <label className="d-block mb-3">
                        Upload image{' '}
                        <input
                            className="form-control mt-1"
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            disabled={uploading}
                            onChange={(event) => {
                                const file = event.target.files?.[0];
                                event.target.value = '';
                                if (file) void upload(file);
                            }}
                        />
                        <small className="text-muted">
                            PNG, JPEG, or WebP · Up to 5 MB and 16 megapixels. Uploaded images can
                            be reused in other slides.
                        </small>
                    </label>
                    {uploading && (
                        <p>
                            <output>Uploading image…</output>
                        </p>
                    )}
                    {error && (
                        <div role="alert" className="alert alert-danger">
                            {error}
                        </div>
                    )}
                    <label className="d-block mb-3">
                        Find an image{' '}
                        <input
                            className="form-control mt-1"
                            type="search"
                            value={search}
                            onChange={(event) => setSearch(event.target.value)}
                        />
                    </label>
                    <div className="row row-cols-2 row-cols-md-3 g-3" aria-label="Available images">
                        {items
                            .filter((asset) =>
                                asset.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
                            )
                            .map((asset) => (
                                <div className="col" key={asset.id}>
                                    <button
                                        type="button"
                                        className="btn btn-outline-secondary w-100 h-100 text-start"
                                        disabled={uploading}
                                        onClick={() => select(asset)}
                                        aria-label={`Use ${asset.name}`}
                                    >
                                        <img
                                            className="img-fluid d-block mx-auto mb-2"
                                            style={{ height: '7rem', objectFit: 'contain' }}
                                            src={asset.url}
                                            alt=""
                                            loading="lazy"
                                            referrerPolicy="no-referrer"
                                        />
                                        <span className="d-block text-truncate">{asset.name}</span>
                                        <small className="d-block text-muted">
                                            {asset.width} × {asset.height}
                                        </small>
                                    </button>
                                </div>
                            ))}
                    </div>
                    {!loading && !items.length && !error && (
                        <p className="text-muted mt-3">
                            No images yet. Upload the first image above.
                        </p>
                    )}
                    {loading && (
                        <p className="mt-3">
                            <output>Loading images…</output>
                        </p>
                    )}
                    {cursor && (
                        <Button
                            className="mt-3"
                            type="button"
                            variant="outline-secondary"
                            disabled={loading || uploading}
                            onClick={() => void more()}
                        >
                            Load more
                        </Button>
                    )}
                </Modal.Body>
                <Modal.Footer>
                    <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                        Cancel
                    </Button>
                </Modal.Footer>
            </Modal>
        </>
    );
}
