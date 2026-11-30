import { createContext, useContext } from 'react';
import type { SlideImageProps } from '@signalsafe/learning-core/content/lessonContracts/types';
import type { PuckSlideData } from './slideCanvasTypes.js';
import { ImageAssetPicker } from './ImageAssetPicker.js';
import { ContentImage as LessonImage } from '@signalsafe/content-editor-react/ContentImage';

import {
    ColumnResizeHandle as ContentColumnResizeHandle,
    resizeColumns,
} from '@signalsafe/content-editor-react/ColumnResizeHandle';
export const CanvasToolsContext = createContext<{
    data: PuckSlideData;
    selectedId: string;
    change: (data: PuckSlideData, label: string) => void;
    inspectImage: () => void;
    addContent?: (id: string) => void;
} | null>(null);

export function ColumnResizeHandle({ id }: Readonly<{ id: string }>) {
    const tools = useContext(CanvasToolsContext);
    return tools ? (
        <ContentColumnResizeHandle
            id={id}
            content={tools.data.content}
            onResize={(left, right, width) =>
                tools.change(resizeColumns(tools.data, left, right, width), 'Columns resized')
            }
        />
    ) : null;
}
export function CanvasImage({ id, ...props }: Readonly<SlideImageProps>) {
    const tools = useContext(CanvasToolsContext);
    const active = tools?.selectedId === id;
    return (
        <>
            <LessonImage key={props.src} {...props} />
            {active && (
                <div
                    data-slide-canvas-tools
                    className="lesson-canvas-tools d-flex flex-wrap gap-2 p-2 border rounded bg-body"
                    data-puck-overlay-portal="true"
                    onPointerDown={(event) => event.stopPropagation()}
                >
                    <ImageAssetPicker
                        hasImage={Boolean(props.src)}
                        onSelect={(src) =>
                            tools.change(
                                {
                                    ...tools.data,
                                    content: tools.data.content.map((block) =>
                                        block.props.id === id && block.type === 'Image'
                                            ? { ...block, props: { ...block.props, src } }
                                            : block,
                                    ),
                                },
                                'Image replaced',
                            )
                        }
                    />
                    <button
                        className="btn btn-outline-secondary"
                        type="button"
                        onClickCapture={(event) => {
                            event.stopPropagation();
                            tools.inspectImage();
                        }}
                    >
                        Image properties
                    </button>
                </div>
            )}
        </>
    );
}
