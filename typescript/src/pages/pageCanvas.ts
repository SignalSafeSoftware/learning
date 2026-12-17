import { z } from 'zod';
import { EDITOR_BACKGROUNDS } from '@signalsafe/content-editor-react/EditorContainerFields';
import {
    zBootstrapBlock,
    zInteractionBlock,
    zSlideRow,
    zSlideColumn,
    zSlideImage,
    zSlideParagraph,
} from '@signalsafe/content-editor-react/contracts/zod.gen';
import { createComponentPolicy } from '@signalsafe/content-editor-react/componentPolicy';
import {
    BOOTSTRAP_BLOCK_TYPES,
    type BootstrapBlock,
} from '@signalsafe/content-editor-react/bootstrapRegistry';
import type { ContentBlock } from '@signalsafe/content-editor-react/contentModel';
import { layoutParent } from '@signalsafe/content-editor-react/layout';

export const PAGE_CANVAS_PREFIX = 'page-canvas:v1\n';
export const PAGE_COMPONENT_LIMIT = 200;
export const PAGE_BLOCK_TYPES = [...BOOTSTRAP_BLOCK_TYPES, 'Paragraph'] as const;
export const pageComponentPolicy = createComponentPolicy({ types: PAGE_BLOCK_TYPES });
export type PageBlock = BootstrapBlock | Extract<ContentBlock, { type: 'Paragraph' }>;
export const pageContainerSchema = z
    .object({
        fluid: z.union([z.boolean(), z.enum(['sm', 'md', 'lg', 'xl', 'xxl'])]).optional(),
        padding: z.number().int().min(0).max(5).optional(),
        background: z.enum(EDITOR_BACKGROUNDS).optional(),
    })
    .strict();
export type PageContainer = z.infer<typeof pageContainerSchema>;
export interface PageCanvas {
    version: 1;
    blocks: PageBlock[];
    container?: PageContainer | undefined;
}
function parseBlock(value: unknown, context: z.RefinementCtx): PageBlock {
    for (const schema of [
        zBootstrapBlock,
        zInteractionBlock,
        zSlideRow,
        zSlideColumn,
        zSlideImage,
        zSlideParagraph,
    ]) {
        const result = schema.safeParse(value);
        if (result.success) return result.data;
    }
    context.addIssue({ code: 'custom', message: 'Invalid page component.' });
    return z.NEVER;
}
export const pageCanvasSchema: z.ZodType<PageCanvas> = z
    .object({
        version: z.literal(1),
        container: pageContainerSchema.optional(),
        blocks: z.array(z.unknown().transform(parseBlock)).max(PAGE_COMPONENT_LIMIT),
    })
    .strict()
    .superRefine(({ blocks }, context) => {
        const identities = new Map(blocks.map((block) => [block.props.id, block]));
        if (identities.size !== blocks.length)
            context.addIssue({ code: 'custom', message: 'Component identities must be unique.' });
        for (const block of blocks) {
            const visited = new Set([block.props.id]);
            let parent = layoutParent(block);
            if (
                !pageComponentPolicy.canContain(
                    parent ? identities.get(parent)?.type : undefined,
                    block.type,
                )
            )
                context.addIssue({ code: 'custom', message: 'Invalid component placement.' });
            while (parent) {
                const owner = identities.get(parent);
                if (!owner || visited.has(parent)) {
                    context.addIssue({ code: 'custom', message: 'Invalid component hierarchy.' });
                    break;
                }
                visited.add(parent);
                parent = layoutParent(owner);
            }
        }
    });
export function readPageCanvas(content: string): PageCanvas | undefined {
    if (!content.startsWith(PAGE_CANVAS_PREFIX)) return undefined;
    return pageCanvasSchema.parse(JSON.parse(content.slice(PAGE_CANVAS_PREFIX.length)));
}
export function writePageCanvas(document: PageCanvas): string {
    return PAGE_CANVAS_PREFIX + JSON.stringify(pageCanvasSchema.parse(document));
}
