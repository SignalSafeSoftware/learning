import { requiredFixture } from './requiredFixture.js';
import { expect, it } from 'vitest';
import {
    BOOTSTRAP_BLOCK_TYPES,
    createBootstrapBlock,
    isBootstrapBlockType,
} from '@signalsafe/content-editor-react/bootstrapRegistry';
import { createBootstrapFamily } from '@signalsafe/content-editor-react/bootstrapFamilies';
import { requiredParents } from '@signalsafe/content-editor-react/contentContainment';
import { IMAGE_DEFAULT_PROPS } from '@signalsafe/content-editor-react/ContentImage';
import type { ContentBlock } from '@signalsafe/content-editor-react/contentModel';
import { copyComponent } from '../../src/lessons/editor/reusableContent.js';
import {
    createSlideDocument,
    validateSlideContent,
} from '../../src/lessons/editor/slideDocument.js';
import { zPuckSlideContentInput } from '@signalsafe/learning-core/content/lessonContracts/zod';

it.each(BOOTSTRAP_BLOCK_TYPES)(
    'copies the %s family and each nested child into a backend-contract-valid destination',
    (type) => {
        const base = requiredFixture(
            Object.values(createSlideDocument().content)[0],
            'base slide content',
        );
        let copies = 0;
        const parentTypes: string[] = [];
        let parentType: string = type;
        while (requiredParents[parentType]?.length) {
            parentType = requiredFixture(
                requiredFixture(requiredParents[parentType], 'required parent list')[0],
                'first required parent',
            );
            parentTypes.unshift(parentType);
        }
        const parents: ContentBlock[] = [];
        for (const owner of parentTypes) {
            if (!isBootstrapBlockType(owner)) throw new Error('Invalid owner');
            parents.push(
                createBootstrapBlock(owner, `owner-${parents.length}`, parents.at(-1)?.props.id),
            );
        }
        const { additions } = createBootstrapFamily(type, parents.at(-1), (id, parentId) => ({
            type: 'Image',
            props: { ...IMAGE_DEFAULT_PROPS, id, parentId },
        }));
        const source = zPuckSlideContentInput.parse({
            ...base,
            content: [...parents, ...additions],
        });
        expect(validateSlideContent(source).success, `source ${type}`).toBe(true);
        const before = structuredClone(source);
        for (const block of source.content) {
            const copied = copyComponent(source, { ...base, content: [] }, block.props.id);
            expect(copied, `${type}/${block.type}`).not.toBeNull();
            expect(validateSlideContent(copied).success, `${type}/${block.type}`).toBe(true);
            copies++;
        }
        expect(source).toEqual(before);
        expect(copies).toBeGreaterThan(0);
    },
);
