import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { CanvasImage, CanvasToolsContext } from '../../src/lessons/editor/CanvasLayoutTools.js';
import { LessonImageLibraryContext } from '../../src/lessons/editor/ImageAssetPicker.js';
import { IMAGE_DEFAULT_PROPS } from '@signalsafe/content-editor-react/ContentImage';

import type { PuckSlideData } from '../../src/lessons/editor/slideCanvasTypes.js';
afterEach(cleanup);
it('replaces only the active image, keeps child controls from selecting its parent and focuses image properties explicitly', async () => {
    const change = vi.fn(),
        inspect = vi.fn(),
        pointer = vi.fn();
    const image = {
        type: 'Image',
        props: { id: 'image', ...IMAGE_DEFAULT_PROPS, src: '/original.png' },
    } as const;
    const data: PuckSlideData = {
        root: { props: { title: 'Canvas' } },
        content: [image, { type: 'Heading', props: { id: 'heading', text: 'Keep heading' } }],
    };
    render(
        <div onPointerDown={pointer}>
            <LessonImageLibraryContext.Provider
                value={{
                    list: async () => ({
                        items: [
                            {
                                id: 'asset',
                                name: 'Replacement',
                                url: '/replacement.png',
                                width: 20,
                                height: 20,
                                bytes: 20,
                                created_at: '2026-11-23T00:00:00Z',
                            },
                        ],
                        next_cursor: null,
                    }),
                    upload: vi.fn(),
                }}
            >
                <CanvasToolsContext.Provider
                    value={{ data, selectedId: 'image', change, inspectImage: inspect }}
                >
                    <CanvasImage {...image.props} />
                </CanvasToolsContext.Provider>
            </LessonImageLibraryContext.Provider>
        </div>,
    );
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Image properties' }));
    expect(pointer).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Image properties' }));
    expect(inspect).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Replace image' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Use Replacement' }));
    expect(change).toHaveBeenCalledWith(
        expect.objectContaining({
            content: [
                expect.objectContaining({
                    type: 'Image',
                    props: expect.objectContaining({ src: '/replacement.png' }),
                }),
                data.content[1],
            ],
        }),
        'Image replaced',
    );
    expect(image.props.src).toBe('/original.png');
});
