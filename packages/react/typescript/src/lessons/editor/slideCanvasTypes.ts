import type { Config, Data, Slot } from '@puckeditor/core';
import type {
    LessonSlide,
    PuckSlideContentInput,
} from '@signalsafe/learning-core/content/lessonContracts/types';

export type SlideCanvasBlock = PuckSlideContentInput['content'][number];
export type SlideCanvasComponents = {
    [Block in SlideCanvasBlock as Block['type']]: Omit<Block['props'], 'id'>;
};
/** Root fields come from the persisted domain contract; timing is an editor-only projection. */
type PersistedRootProps = PuckSlideContentInput['root']['props'];
export type SlideCanvasRootProps = {
    [Key in keyof Pick<PersistedRootProps, 'container' | 'simulator'>]?:
        | PersistedRootProps[Key]
        | undefined;
} & {
    title?: string;
    transition?: LessonSlide['transition'] | undefined;
    durationSeconds?: number | undefined;
};
export type PuckSlideData = Data<SlideCanvasComponents, SlideCanvasRootProps>;

/** Editor-only recursive slots; persisted slide props remain flat and unchanged. */
export type SlideCanvasSlotComponents = {
    [Type in keyof SlideCanvasComponents]: SlideCanvasComponents[Type] &
        (Type extends 'Row' | 'Column' ? { childBlocks: Slot } : { childBlocks?: Slot });
};
export type SlideCanvasSlotRootProps = Omit<SlideCanvasRootProps, 'simulator'> & {
    simulator?: Omit<NonNullable<SlideCanvasRootProps['simulator']>, 'snapshot'> | undefined;
    slideBlocks: Slot;
};
export type PuckSlideSlotData = Data<SlideCanvasSlotComponents, SlideCanvasSlotRootProps>;

/** Preserve the component and root generics through Puck's parameter-object API. */
export type SlideCanvasConfig = Config<{
    components: SlideCanvasSlotComponents;
    root: SlideCanvasSlotRootProps;
}>;
