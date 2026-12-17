import {
    BOOTSTRAP_OUTCOME_COLORS,
    resolveOutcomeColor,
} from '@signalsafe/learning-core/content/outcomes';

const namedColors: Readonly<Record<string, string>> = {
    ...BOOTSTRAP_OUTCOME_COLORS,
    orange: '#fd7e14',
    white: '#ffffff',
    black: '#000000',
};

export function outcomeColorLabel(value: string | null): string {
    if (!value) return 'Auto';
    const resolved = resolveOutcomeColor(value).toLowerCase();
    const name = Object.entries(namedColors).find(
        ([key, hex]) => key === value || hex === resolved,
    )?.[0];
    return name ? name.charAt(0).toUpperCase() + name.slice(1) : value;
}

export function OutcomeColorPreview({ value }: Readonly<{ value: string | null }>) {
    return (
        <span
            className="d-inline-flex align-items-center gap-2"
            title={value ?? 'Automatic contrast'}
        >
            {value && (
                <span
                    aria-hidden="true"
                    className="border rounded"
                    style={{
                        display: 'inline-block',
                        width: '1.5rem',
                        height: '1.5rem',
                        backgroundColor: resolveOutcomeColor(value),
                        flexShrink: 0,
                    }}
                />
            )}
            {outcomeColorLabel(value)}
        </span>
    );
}
