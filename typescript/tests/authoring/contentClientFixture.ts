import { vi } from 'vitest';
import type { ContentClient } from '../../src/authoring/client.js';
const unexpected = async (): Promise<never> => {
    throw new Error('Unexpected content port call');
};
export function contentClientFixture(overrides: Partial<ContentClient> = {}): ContentClient {
    return {
        outcomes: vi.fn<ContentClient['outcomes']>(unexpected),
        createOutcome: vi.fn<ContentClient['createOutcome']>(unexpected),
        updateOutcome: vi.fn<ContentClient['updateOutcome']>(unexpected),
        categories: vi.fn<ContentClient['categories']>(unexpected),
        createCategory: vi.fn<ContentClient['createCategory']>(unexpected),
        updateCategory: vi.fn<ContentClient['updateCategory']>(unexpected),
        lessonImages: { list: vi.fn(unexpected), upload: vi.fn(unexpected) },
        scenarios: { preview: vi.fn(unexpected) },
        simulators: { preview: vi.fn(unexpected), configuration: vi.fn(unexpected) },
        contentPage: vi.fn<ContentClient['contentPage']>(unexpected),
        authoringDraft: vi.fn<ContentClient['authoringDraft']>(unexpected),
        saveAuthoringDraft: vi.fn<ContentClient['saveAuthoringDraft']>(unexpected),
        freezeAuthoringDraft: vi.fn<ContentClient['freezeAuthoringDraft']>(unexpected),
        executeAuthoringDraft: vi.fn<ContentClient['executeAuthoringDraft']>(unexpected),
        courseDependency: vi.fn<ContentClient['courseDependency']>(unexpected),
        coursePreview: vi.fn<ContentClient['coursePreview']>(unexpected),
        lessonPreview: vi.fn<ContentClient['lessonPreview']>(unexpected),
        lessonCategories: vi.fn<ContentClient['lessonCategories']>(unexpected),
        ...overrides,
    };
}
