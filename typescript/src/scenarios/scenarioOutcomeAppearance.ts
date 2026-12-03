import {
    BOOTSTRAP_OUTCOME_COLORS,
    outcomeAppearance,
} from '@signalsafe/learning-core/content/outcomes';
import { scenarioOutcomes } from './scenarioOutcomeCatalog.js';

/** Resolve semantic names through the host's active Bootstrap theme, without storing theme RGB values. */
export function scenarioOutcomeAppearance(meta: Record<string, unknown> | undefined) {
    const palette: Record<string, string> = {};
    if (typeof document !== 'undefined') {
        const styles = getComputedStyle(document.documentElement);
        for (const name of Object.keys(BOOTSTRAP_OUTCOME_COLORS)) {
            const channels = styles
                .getPropertyValue(`--bs-${name}-rgb`)
                .trim()
                .split(',')
                .map(Number);
            if (
                channels.length === 3 &&
                channels.every((value) => Number.isInteger(value) && value >= 0 && value <= 255)
            )
                palette[name] =
                    '#' + channels.map((value) => value.toString(16).padStart(2, '0')).join('');
            else {
                const value = styles.getPropertyValue(`--bs-${name}`).trim();
                if (/^#[0-9a-fA-F]{6}$/.test(value)) palette[name] = value;
            }
        }
    }
    return outcomeAppearance(scenarioOutcomes(meta), palette);
}
