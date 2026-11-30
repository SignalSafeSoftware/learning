import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
    IMAGE_DEFAULT_PROPS,
    ContentImage as LessonImage,
    imageSource,
} from '@signalsafe/content-editor-react/ContentImage';
import { ImageFields } from './fixtures/LegacyImageFields.js';
import {
    LessonImageLibraryContext,
    type LessonImageLibrary,
} from '../../src/lessons/editor/ImageAssetPicker.js';

afterEach(cleanup);
it('rejects executable, protocol-relative, malformed and credentialed sources while retaining exact safe URLs', () => {
    for (const url of [
        '',
        '//remote.test/image',
        'data:image/png,bad',
        'https://user@example.test/image',
        'https://:password@example.test/image',
        'http://[bad',
        'https://example.test/a b',
        '/bad\\file',
    ])
        expect(imageSource(url), url).toBeNull();
    for (const url of ['/images/exact.png?query=1', 'HTTPS://example.test/exact.png'])
        expect(imageSource(url)).toBe(url);
});
it('keeps failed images described and recovers when the author chooses another source', () => {
    const view = render(
        <LessonImage
            {...IMAGE_DEFAULT_PROPS}
            src="/first.png"
            alt="Description"
            caption="Caption"
            aspectRatio="4x3"
            thumbnail
        />,
    );
    const image = screen.getByRole('img', { name: 'Description' });
    expect(image).toHaveClass('img-thumbnail');
    expect(image).toHaveStyle({ aspectRatio: '4 / 3', objectFit: 'cover' });
    fireEvent.error(image);
    expect(screen.getByRole('img', { name: 'Description' })).toHaveTextContent(
        'Image could not be loaded',
    );
    view.rerender(
        <LessonImage
            {...IMAGE_DEFAULT_PROPS}
            src="/next.png"
            alt="New description"
            objectFit="contain"
            objectPosition="bottom"
        />,
    );
    expect(screen.getByRole('img', { name: 'New description' })).toHaveAttribute(
        'src',
        '/next.png',
    );
    view.rerender(<LessonImage {...IMAGE_DEFAULT_PROPS} src="javascript:unsafe" alt="" />);
    expect(screen.getByRole('img', { name: 'Image placeholder' })).toHaveTextContent(
        'Enter an HTTP(S) URL',
    );
    view.rerender(<LessonImage {...IMAGE_DEFAULT_PROPS} />);
    expect(screen.getByRole('img', { name: 'Image placeholder' })).toHaveTextContent(
        'Choose an image',
    );
});
it('forwards each image field and a real library selection without normalizing an incomplete draft', async () => {
    const change = vi.fn();
    const library: LessonImageLibrary = {
        list: vi.fn().mockResolvedValue({
            items: [
                {
                    id: 'image',
                    name: 'Chosen.png',
                    url: '/chosen.png',
                    width: 100,
                    height: 100,
                    bytes: 10,
                    created_at: '2026-01-01T00:00:00Z',
                },
            ],
            next_cursor: null,
        }),
        upload: vi.fn(),
    };
    const view = render(
        <LessonImageLibraryContext.Provider value={library}>
            <ImageFields
                props={{ ...IMAGE_DEFAULT_PROPS, id: 'image', src: 'incomplete' }}
                onChange={change}
            />
        </LessonImageLibraryContext.Provider>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('HTTP(S)');
    for (const [label, name, value] of [
        [/^Image URL/, 'src', 'https://example.test/raw'],
        [/^Alt text/, 'alt', 'Alt'],
        ['Caption', 'caption', 'Caption'],
        ['Image size', 'size', 'small'],
        ['Image alignment', 'alignment', 'end'],
    ] as const) {
        fireEvent.change(screen.getByLabelText(label), { target: { value } });
        expect(change).toHaveBeenLastCalledWith(name, value);
    }
    fireEvent.click(screen.getByRole('button', { name: 'Replace image' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Use Chosen.png' }));
    expect(change).toHaveBeenLastCalledWith('src', '/chosen.png');
    view.rerender(
        <LessonImageLibraryContext.Provider value={library}>
            <ImageFields
                props={{ ...IMAGE_DEFAULT_PROPS, id: 'image', src: '/chosen.png' }}
                onChange={change}
            />
        </LessonImageLibraryContext.Provider>,
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
