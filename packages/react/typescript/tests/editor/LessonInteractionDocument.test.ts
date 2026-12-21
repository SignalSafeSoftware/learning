import { canContainContentBlock } from '@signalsafe/content-editor-react/contentContainment';
import { describe, expect, it } from 'vitest';
import { validateSlideContent } from '../../src/lessons/editor/slideDocument.js';
function block(type: string, id: string, props: Record<string, unknown> = {}) {
    return { type, props: { id, ...props } };
}
function valid(...blocks: ReturnType<typeof block>[]) {
    return validateSlideContent({
        root: {
            props: {
                title: 'Example',
                simulator: {
                    visible: false,
                    size: 'medium',
                    position: 'right',
                },
            },
        },
        content: blocks,
    }).success;
}
describe('portable interactive slide document policy', () => {
    it.each([
        'Group',
        'Ratio',
        'Accordion',
        'Tabs',
        'Button',
        'ButtonGroup',
        'Reveal',
        'Tooltip',
        'Popover',
        'Carousel',
        'Progress',
        'Modal',
        'Offcanvas',
        'Dropdown',
        'Toast',
        'PracticeInput',
        'PracticeSelect',
        'PracticeCheck',
        'PracticeRange',
        'Breadcrumb',
        'Video',
        'Audio',
        'Embed',
    ])('accepts default %s blocks', (type) => {
        expect(valid(block(type, 'example'))).toBe(true);
        expect(valid(block(type, 'example', { unexpected: true }))).toBe(false);
    });
    it('enforces semantic children and structural restrictions', () => {
        expect(canContainContentBlock('Accordion', 'AccordionItem')).toBe(true);
        expect(canContainContentBlock('Accordion', 'Paragraph')).toBe(false);
        expect(canContainContentBlock(undefined, 'Tab')).toBe(false);
        expect(canContainContentBlock('Group', 'Row')).toBe(true);
        expect(
            valid(
                block('Tabs', 'tabs'),
                block('Tab', 'tab', { parentId: 'tabs', eventKey: 'one' }),
            ),
        ).toBe(true);
        expect(valid(block('Tab', 'tab', { eventKey: 'one' }))).toBe(false);
    });
    it('validates local visibility targets and enabled direct tab keys', () => {
        expect(
            valid(
                block('Reveal', 'reveal'),
                block('Button', 'button', {
                    action: 'toggle',
                    targetId: 'reveal',
                }),
            ),
        ).toBe(true);
        expect(
            valid(
                block('Button', 'button', {
                    action: 'toggle',
                    targetId: 'missing',
                }),
            ),
        ).toBe(false);
        const tabs = block('Tabs', 'tabs', { defaultActiveKey: 'one' });
        const child = block('Tab', 'tab', {
            parentId: 'tabs',
            eventKey: 'one',
        });
        const button = block('Button', 'button', {
            action: 'select-tab',
            targetId: 'tabs',
            targetKey: 'one',
        });
        expect(valid(tabs, child, button)).toBe(true);
        expect(
            valid(
                tabs,
                block('Tab', 'tab', {
                    parentId: 'tabs',
                    eventKey: 'one',
                    disabled: true,
                }),
                button,
            ),
        ).toBe(false);
        expect(
            valid(
                tabs,
                child,
                block('Tab', 'duplicate', {
                    parentId: 'tabs',
                    eventKey: 'one',
                }),
            ),
        ).toBe(false);
        expect(valid(tabs)).toBe(false);
    });
    it.each([
        ['Button', { action: 'link', href: 'javascript:alert(1)' }],
        ['Button', { action: 'none', href: '/safe' }],
        ['Button', { action: 'none', targetKey: 'one' }],
        ['Button', { action: 'link' }],
        ['Progress', { min: 10, max: 5 }],
        ['Progress', { value: 101 }],
        ['PracticeRange', { defaultValue: -1 }],
        ['PracticeRange', { step: 0 }],
        ['PracticeSelect', { defaultValue: 'missing' }],
        [
            'PracticeSelect',
            {
                options: [
                    { value: 'a', label: 'A' },
                    { value: 'a', label: 'B' },
                ],
            },
        ],
        ['Group', { marginMd: '1;display:none' }],
        ['Group', { marginMd: '0,,1' }],
        ['Group', { marginMd: '1,' }],
        ['Group', { paddingLg: '1,2,3,4,5' }],
        ['Embed', { src: 'https://evil.test/embed/1' }],
        ['Embed', { src: 'https://www.youtube-nocookie.com/watch?v=1' }],
        ['Embed', { src: 'http://player.vimeo.com/video/123' }],
        ['Video', { src: 'javascript:alert(1)' }],
        ['Audio', { captionsSrc: '#not-media' }],
        ['BreadcrumbItem', { parentId: 'breadcrumb', href: 'javascript:alert(1)' }],
    ] as const)('rejects invalid %s data %#', (type, props) => {
        const parent = type === 'BreadcrumbItem' ? [block('Breadcrumb', 'breadcrumb')] : [];
        expect(valid(...parent, block(type, 'example', props))).toBe(false);
    });
    it.each(['', 'default', '0 1 1 0', 'default, 1rem', '0, 1, 1, 0'])(
        'matches authoring responsive shorthand %s',
        (marginMd) => {
            expect(valid(block('Group', 'group', { marginMd }))).toBe(true);
        },
    );
    it('accepts safe media providers, captions and responsive spacing', () => {
        expect(
            valid(
                block('Embed', 'youtube', {
                    src: 'https://www.youtube-nocookie.com/embed/123',
                }),
                block('Embed', 'vimeo', {
                    src: 'https://player.vimeo.com/video/123',
                }),
                block('Video', 'video', {
                    src: '/video.mp4',
                    captionsSrc: '/captions.vtt',
                }),
                block('Group', 'group', {
                    marginMd: '0,1,1,0',
                    paddingLg: '1.2rem,1.2rem',
                }),
            ),
        ).toBe(true);
    });
});
