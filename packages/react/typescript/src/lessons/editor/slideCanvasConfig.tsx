import { useMemo } from 'react';
import {
    CanvasText,
    textAppearance,
    TimedCallout,
    BootstrapCanvasBlock,
    CanvasColumn,
    rowFields,
    columnFields,
} from '@signalsafe/content-editor-react/ContentCanvasRendering';
import type { CanvasSlot, Fields } from '@signalsafe/content-editor-react/ContentEditor';
import { bootstrapCanvasConfig } from '@signalsafe/content-editor-react/bootstrapCanvasConfig';

import {
    slideAppearance,
    spacingStyles,
    headingAppearance,
} from '@signalsafe/content-editor-react/slideAppearance';
import { headingMarkdown } from '@signalsafe/content-editor-react/headingMarkdown';
import {
    isBootstrapBlockType,
    type BootstrapBlockType,
} from '@signalsafe/content-editor-react/bootstrapRegistry';
import { IMAGE_DEFAULT_PROPS } from '@signalsafe/content-editor-react/ContentImage';

import { MarkdownContent } from '@signalsafe/content-editor-react/MarkdownContent';
import { slideFields, markdownField, calloutTimingFields } from './puckFields.js';
import { slideContentPolicy } from './slideContentPolicy.js';
import { SlideRoot } from './SlideRoot.js';
import type { SlideCanvasConfig } from './slideCanvasTypes.js';
import { CanvasImage } from './CanvasLayoutTools.js';

type RootRenderer = NonNullable<NonNullable<SlideCanvasConfig['root']>['render']>;
// SlotComponent is a pure render prop. Calling it retains the returned element's
// identity when the canvas regenerates the slot function after an external data change.
const renderInteractiveSlideRoot: RootRenderer = (props) => (
    <SlideRoot {...props}>{props.slideBlocks()}</SlideRoot>
);

// Stable Markdown component identities keep a mounted heading clickable when
// the host refreshes unrelated sidebar or layout state.
function HeadingContent({
    level,
    className,
    text,
}: Readonly<{
    level: Parameters<typeof headingMarkdown>[0];
    className: string;
    text: string;
}>) {
    const components = useMemo(() => headingMarkdown(level, className), [level, className]);
    return <MarkdownContent components={components}>{text}</MarkdownContent>;
}

function childSlot(type: BootstrapBlockType) {
    return {
        type: 'slot' as const,
        allow: [...slideContentPolicy.definition(type).allowedChildren],
    };
}

export function authoringConfig(selectedId: string): SlideCanvasConfig {
    const config: SlideCanvasConfig = {
        root: {
            fields: {
                ...slideFields,
                slideBlocks: {
                    type: 'slot',
                    allow: slideContentPolicy.types.filter((type) =>
                        slideContentPolicy.canContain(undefined, type),
                    ),
                },
            },
            render: renderInteractiveSlideRoot,
        },
        components: {
            ...bootstrapCanvasConfig(BootstrapCanvasBlock),
            Row: {
                fields: { ...rowFields, childBlocks: childSlot('Row') },
                defaultProps: { gap: 3, alignment: 'stretch', childBlocks: [] },
                render: BootstrapCanvasBlock,
            },
            Column: {
                inline: true,
                fields: {
                    ...columnFields,
                    parentId: { type: 'text', label: 'Row' },
                    childBlocks: childSlot('Column'),
                },
                defaultProps: { parentId: '', width: 6, mobileWidth: 12, childBlocks: [] },
                render: CanvasColumn,
            },
            Heading: {
                fields: { text: markdownField },
                defaultProps: { text: 'Slide heading' },
                render: ({ id, text, level, alignment, spacing, ...appearance }) => (
                    <div
                        data-block-id={id}
                        data-selected={id === selectedId ? true : undefined}
                        data-narration-segment="intro"
                        aria-label={appearance.ariaLabel ?? undefined}
                        style={spacingStyles(appearance)}
                        className={`${textAppearance({ alignment, spacing })} ${slideAppearance(appearance)}`}
                    >
                        <CanvasText
                            id={id}
                            text={text}
                            type="Heading"
                            {...(level == null ? {} : { headingLevel: level })}
                        >
                            <HeadingContent
                                level={level}
                                className={headingAppearance(appearance)}
                                text={text}
                            />
                        </CanvasText>
                    </div>
                ),
            },
            Paragraph: {
                fields: { text: markdownField },
                defaultProps: { text: 'Add lesson content here.' },
                render: ({ id, text, alignment, spacing, ...appearance }) => (
                    <div
                        data-block-id={id}
                        data-selected={id === selectedId ? true : undefined}
                        aria-label={appearance.ariaLabel ?? undefined}
                        style={spacingStyles(appearance)}
                        className={`slide-paragraph ${textAppearance({ alignment, spacing })} ${slideAppearance(appearance)}`}
                        data-authoring-text-boundary
                        data-narration-segment="intro"
                    >
                        <CanvasText id={id} text={text} type="Paragraph">
                            <MarkdownContent>{text}</MarkdownContent>
                        </CanvasText>
                    </div>
                ),
            },
            Image: {
                fields: {
                    src: { type: 'text', label: 'Image URL' },
                    alt: { type: 'text', label: 'Alt text' },
                    caption: { type: 'text', label: 'Caption' },
                    size: {
                        type: 'select',
                        options: ['small', 'medium', 'large', 'full'].map((value) => ({
                            label: value,
                            value,
                        })),
                    },
                    alignment: {
                        type: 'select',
                        options: ['start', 'center', 'end'].map((value) => ({
                            label: value,
                            value,
                        })),
                    },
                },
                defaultProps: IMAGE_DEFAULT_PROPS,
                render: ({ id, ...props }) => (
                    <div data-block-id={id} data-selected={id === selectedId ? true : undefined}>
                        <CanvasImage id={id} {...props} />
                    </div>
                ),
            },
            Callout: {
                fields: {
                    text: markdownField,
                    ...calloutTimingFields,
                },
                defaultProps: {
                    text: 'Timed content',
                    showAfterSeconds: 6,
                    hideAfterSeconds: 13,
                },
                render: (props) => <TimedCallout {...props} editing selectedId={selectedId} />,
            },
        },
    };
    for (const type of slideContentPolicy.types) {
        if (!isBootstrapBlockType(type) || type === 'Row' || type === 'Column') continue;
        const slot = childSlot(type);
        if (slot.allow.length) {
            const component: { fields?: Fields<{ childBlocks?: CanvasSlot }> } =
                config.components[type];
            component.fields = { ...component.fields, childBlocks: slot };
        }
    }
    return config;
}
