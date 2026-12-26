import type {
    CanvasConfig,
    CanvasData,
    CanvasSlot,
} from '@signalsafe/content-editor-react/ContentEditor';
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
export type PuckSlideData = CanvasData<SlideCanvasComponents, SlideCanvasRootProps>;

/** Editor-only recursive slots; persisted slide props remain flat and unchanged. */
type ComponentProps<Kind extends keyof SlideCanvasComponents, Slot> = SlideCanvasComponents[Kind] &
    (Kind extends 'Row' | 'Column' ? { childBlocks: Slot } : { childBlocks?: Slot });
type RootProps<Slot> = Omit<SlideCanvasRootProps, 'simulator'> & {
    simulator?: Omit<NonNullable<SlideCanvasRootProps['simulator']>, 'snapshot'> | undefined;
    slideBlocks: Slot;
};
export type SlideCanvasSlotComponents = {
    [Type in keyof SlideCanvasComponents]: ComponentProps<
        Type,
        CanvasSlot<SlideCanvasSlotComponents>
    >;
};
export type SlideCanvasSlotRootProps = RootProps<CanvasSlot<SlideCanvasSlotComponents>>;
export type PuckSlideSlotData = CanvasData<SlideCanvasSlotComponents, SlideCanvasSlotRootProps>;

/** Renderers receive slot functions. Only the wire projection needs recursive document types. */
export type SlideCanvasConfig = CanvasConfig<{
    shallow: true;
    components: { [Type in keyof SlideCanvasComponents]: ComponentProps<Type, CanvasSlot> };
    root: RootProps<CanvasSlot>;
}>;
