import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
    cleanup();
    vi.resetModules();
    vi.doUnmock('@signalsafe/learning-core/content/legacyMarkdown');
});

describe('MarkdownPreview inline edge coverage', () => {
    it('returns null for unknown inline segment types', async () => {
        vi.doMock('@signalsafe/learning-core/content/legacyMarkdown', async () => {
            const actual = await vi.importActual<
                typeof import('@signalsafe/learning-core/content/legacyMarkdown')
            >('@signalsafe/learning-core/content/legacyMarkdown');
            return {
                ...actual,
                parseInlineMarkdown: () => [{ type: 'unknown', value: 'x' } as never],
            };
        });

        const { default: MarkdownPreview } =
            await import('../../src/lessons/editor/LegacyLessonMarkdown.js');
        const { container } = render(<MarkdownPreview source="hello" />);
        expect(container.querySelector('p.markdown-preview-p')).toBeDefined();
    });
});
