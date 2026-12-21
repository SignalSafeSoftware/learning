// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';
import * as conversationAdapter from '@signalsafe/simulator-editor-react/simulatorConversationAdapter';
import { lessonSimulatorPayload } from '../../src/lessons/editor/LessonSimulatorLibrary.js';
vi.mock(
    '@signalsafe/simulator-editor-react/simulatorConversationAdapter',
    async (importOriginal) => {
        const original = await importOriginal<typeof conversationAdapter>();
        return {
            ...original,
            writeSimulatorConversation: vi.fn(original.writeSimulatorConversation),
        };
    },
);
afterEach(() => vi.restoreAllMocks());
it('fails closed at the portable-device boundary if the external conversation writer omits its thread list', () => {
    const writer = vi
        .mocked(conversationAdapter.writeSimulatorConversation)
        .mockReturnValueOnce({});
    expect(() =>
        lessonSimulatorPayload(
            { entry_point: { app: 'home', screen: 'home' } },
            {
                simulator_conversations: [
                    {
                        id: 'one',
                        contact_name: 'One',
                        contact_number: '1',
                        last_at: '',
                        messages: [],
                    },
                ],
            },
        ),
    ).toThrow();
    expect(writer).toHaveBeenCalled();
});
