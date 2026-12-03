import { expect, it, vi } from 'vitest';
import { scenarioOutcomeAppearance } from '../../src/scenarios/scenarioOutcomeAppearance.js';
function meta(color: string) {
    return {
        scenario_assessment: { outcomes: [{ key: 'review', name: 'Review', color, position: 0 }] },
    };
}
it('uses active Bootstrap RGB tokens for named colors and keeps hex colors fixed', () => {
    const style = document.documentElement.style;
    style.setProperty('--bs-success-rgb', '12, 34, 56');
    try {
        expect(scenarioOutcomeAppearance(meta('success')).review?.color).toBe('#0c2238');
        expect(scenarioOutcomeAppearance(meta('#abc')).review?.color).toBe('#aabbcc');
    } finally {
        style.removeProperty('--bs-success-rgb');
    }
});
it('uses a hex Bootstrap token when RGB tokens are unavailable', () => {
    const style = document.documentElement.style;
    style.setProperty('--bs-warning', '#abcdef');
    try {
        expect(scenarioOutcomeAppearance(meta('warning')).review?.color).toBe('#abcdef');
    } finally {
        style.removeProperty('--bs-warning');
    }
});

it('resolves catalog defaults without a browser document', () => {
    vi.stubGlobal('document', undefined);
    try {
        expect(scenarioOutcomeAppearance(undefined).safe?.color).toBe('#198754');
    } finally {
        vi.unstubAllGlobals();
    }
});
