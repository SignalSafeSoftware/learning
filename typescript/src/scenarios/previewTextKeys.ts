export function keyedPreviewText(
    values: readonly string[],
): ReadonlyArray<Readonly<{ key: string; text: string }>> {
    const occurrences = new Map<string, number>();
    return values.map((text) => {
        const occurrence = occurrences.get(text) ?? 0;
        occurrences.set(text, occurrence + 1);
        return { key: `${text.length}:${text}:${occurrence}`, text };
    });
}
