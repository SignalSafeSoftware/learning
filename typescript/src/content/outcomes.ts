import { zOutcomeValues } from '../contracts/authoring/zod.gen.js';
import type { OutcomeValues } from '../contracts/authoring/types.gen.js';

/** Appearance is portable catalog data; assessment meaning is a separate scenario rule. */
export const DEFAULT_OUTCOMES: readonly OutcomeValues[] = [
    { key: 'safe', name: 'Safe', color: '#198754', text_color: null, position: 0 },
    { key: 'at_risk', name: 'At risk', color: '#fd7e14', text_color: null, position: 1 },
    { key: 'compromised', name: 'Compromised', color: '#dc3545', text_color: null, position: 2 },
];
export function validateOutcomes(input: unknown): OutcomeValues[] {
    const rows = zOutcomeValues.array().parse(input);
    if (new Set(rows.map((row) => row.key)).size !== rows.length)
        throw new Error('Outcome keys must be unique.');
    return rows.sort((a, b) => a.position - b.position || a.key.localeCompare(b.key));
}
export const BOOTSTRAP_OUTCOME_COLORS = {
    primary: '#0d6efd',
    secondary: '#6c757d',
    success: '#198754',
    danger: '#dc3545',
    warning: '#ffc107',
    info: '#0dcaf0',
    light: '#f8f9fa',
    dark: '#212529',
} as const;
export function resolveOutcomeColor(
    color: string,
    palette: Readonly<Record<string, string>> = {},
): string {
    if (Object.hasOwn(BOOTSTRAP_OUTCOME_COLORS, color)) {
        const key = color as keyof typeof BOOTSTRAP_OUTCOME_COLORS;
        return palette[key] || BOOTSTRAP_OUTCOME_COLORS[key];
    }
    return color.length === 4
        ? '#' +
              color
                  .slice(1)
                  .split('')
                  .map((value) => value + value)
                  .join('')
        : color;
}
export function outcomeAppearance(
    outcomes: readonly OutcomeValues[],
    palette?: Readonly<Record<string, string>>,
) {
    return Object.fromEntries(
        outcomes.map((row) => {
            const color = resolveOutcomeColor(row.color, palette);
            const channel = (index: number) => {
                const value = Number.parseInt(color.slice(index, index + 2), 16) / 255;
                return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
            };
            const luminance = channel(1) * 0.2126 + channel(3) * 0.7152 + channel(5) * 0.0722;
            const whiteContrast = 1.05 / (luminance + 0.05);
            return [
                row.key,
                {
                    label: row.name,
                    color,
                    textColor: row.text_color
                        ? resolveOutcomeColor(row.text_color, palette)
                        : whiteContrast >= 4.5
                          ? '#ffffff'
                          : '#000000',
                },
            ];
        }),
    );
}
