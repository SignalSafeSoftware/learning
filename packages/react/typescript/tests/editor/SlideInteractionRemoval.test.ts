// @vitest-environment node
import { expect, it } from 'vitest';
import { createBootstrapBlock } from '@signalsafe/content-editor-react/bootstrapRegistry';
import { removeBlockFamily } from '@signalsafe/content-editor-react/authoringActions';
import { validateSlideContent } from '../../src/lessons/editor/slideDocument.js';
import type { PuckSlideContentInput } from '@signalsafe/learning-core/content/lessonContracts/types';
it('keeps a slide valid when deleting a referenced tab and preserves other actions', () => {
    const text = createBootstrapBlock('Text', 'text', 'first');
    text.props.text = 'Removed with tab';
    const blocks: PuckSlideContentInput['content'] = [
        { type: 'Tabs', props: { id: 'tabs', defaultActiveKey: 'first' } },
        {
            type: 'Tab',
            props: { id: 'first', parentId: 'tabs', eventKey: 'first', title: 'First' },
        },
        text,
        {
            type: 'Tab',
            props: { id: 'second', parentId: 'tabs', eventKey: 'second', title: 'Second' },
        },
        {
            type: 'Button',
            props: {
                id: 'first-action',
                action: 'select-tab',
                targetId: 'tabs',
                targetKey: 'first',
            },
        },
        {
            type: 'Button',
            props: {
                id: 'second-action',
                action: 'select-tab',
                targetId: 'tabs',
                targetKey: 'second',
            },
        },
    ];
    const content = removeBlockFamily(blocks, 'first');
    expect(content.map((block) => block.props.id)).not.toContain('text');
    expect(content.find((block) => block.props.id === 'first-action')?.props).toMatchObject({
        action: 'none',
    });
    expect(content.find((block) => block.props.id === 'second-action')?.props).toMatchObject({
        action: 'select-tab',
        targetId: 'tabs',
        targetKey: 'second',
    });
    expect(content.find((block) => block.props.id === 'tabs')?.props).toMatchObject({
        defaultActiveKey: '',
    });
    const result = validateSlideContent({
        root: {
            props: {
                title: 'Example',
                simulator: { visible: false, size: 'medium', position: 'right' },
            },
        },
        content,
    });
    expect(result.success ? [] : result.error.issues).toEqual([]);
});
