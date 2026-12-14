import { expect, it, vi } from 'vitest';
import { parseScenarioDraftGraph } from '@signalsafe/learning-core/content/scenarioGraph';
import { createScenario } from '../../showcase/fixtures.js';
import { createPreviewScenario } from '../../showcase/previewScenarioFixture.js';
vi.mock('@signalsafe/learning-core/content/scenarioGraph', async (importOriginal) => {
    const original =
        await importOriginal<typeof import('@signalsafe/learning-core/content/scenarioGraph')>();
    return { ...original, parseScenarioDraftGraph: vi.fn(original.parseScenarioDraftGraph) };
});
it('fails closed when the owning scenario contract rejects either authored demonstration', () => {
    vi.mocked(parseScenarioDraftGraph).mockReturnValueOnce(null);
    expect(createScenario).toThrow('demo scenario must satisfy');
    vi.mocked(parseScenarioDraftGraph).mockReturnValueOnce(null);
    expect(createPreviewScenario).toThrow('preview sample must satisfy');
});
