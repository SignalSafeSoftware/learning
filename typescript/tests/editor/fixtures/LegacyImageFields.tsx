// Retained behavior fixture for the former standalone image form; the live inspector uses BootstrapProperties.
import { imageSource } from '@signalsafe/content-editor-react/ContentImage';
import { ImageAssetPicker } from '../../../src/lessons/editor/ImageAssetPicker.js';
import type { SlideImageProps } from '@signalsafe/learning-core/content/lessonContracts/types';

export function ImageFields({
    props,
    onChange,
}: Readonly<{
    props: SlideImageProps;
    onChange: (name: string, value: string) => void;
}>) {
    const invalidSource = Boolean(props.src) && !imageSource(props.src);
    return (
        <>
            <ImageAssetPicker
                hasImage={Boolean(props.src)}
                onSelect={(url) => onChange('src', url)}
            />
            <label>
                Image URL{' '}
                <input
                    className={`form-control${invalidSource ? ' is-invalid' : ''}`}
                    type="text"
                    inputMode="url"
                    value={props.src}
                    maxLength={2048}
                    placeholder="https://example.com/image.jpg"
                    aria-invalid={invalidSource}
                    onChange={(event) => onChange('src', event.target.value)}
                />
                {invalidSource && (
                    <span className="invalid-feedback" role="alert">
                        Use an HTTP(S) URL or a site-relative path such as /images/photo.jpg.
                    </span>
                )}
            </label>
            <label>
                Alt text{' '}
                <input
                    className="form-control"
                    value={props.alt}
                    maxLength={1000}
                    onChange={(event) => onChange('alt', event.target.value)}
                />
                <small className="text-muted">
                    Describe the image; leave blank for a decorative image.
                </small>
            </label>
            <label>
                Caption{' '}
                <textarea
                    className="form-control"
                    rows={2}
                    value={props.caption}
                    maxLength={2000}
                    onChange={(event) => onChange('caption', event.target.value)}
                />
            </label>
            <label>
                Image size{' '}
                <select
                    className="form-select"
                    value={props.size}
                    onChange={(event) => onChange('size', event.target.value)}
                >
                    <option value="small">Small (25%)</option>
                    <option value="medium">Medium (50%)</option>
                    <option value="large">Large (75%)</option>
                    <option value="full">Full width</option>
                </select>
            </label>
            <label>
                Image alignment{' '}
                <select
                    className="form-select"
                    value={props.alignment}
                    onChange={(event) => onChange('alignment', event.target.value)}
                >
                    <option value="start">Start</option>
                    <option value="center">Center</option>
                    <option value="end">End</option>
                </select>
            </label>
        </>
    );
}
