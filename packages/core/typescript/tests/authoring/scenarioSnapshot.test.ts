import { expect, it } from 'vitest';
import {
    validScenarioSpec,
    validScenarioPublicationSpec,
} from '../../src/content/scenarioSnapshot.js';

function graph(id: string) {
    return {
        start_node: id,
        nodes: {
            [id]: {
                prompt: 'Verify',
                choices: [{ id: 'v', label: 'Verify' }],
            },
        },
        transitions: [{ from: [id, 'v'], to: 'END', outcome: 'safe' }],
    };
}
it.each(['n', '😀'])(
    'preserves Unicode character semantics at native execution bounds: %s',
    (character) => {
        expect(validScenarioPublicationSpec(graph(character.repeat(80)))).toBe(true);
        expect(validScenarioPublicationSpec(graph(character.repeat(81)))).toBe(false);
        expect(validScenarioSpec(graph(character.repeat(81)))).toBe(true);
    },
);
