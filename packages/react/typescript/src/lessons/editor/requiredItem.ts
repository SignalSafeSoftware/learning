/** Require a value after the authoring document has established its identity. */
export function requiredValue<T>(value: T | undefined): T {
    if (value === undefined) throw new RangeError('Missing authoring item.');
    return value;
}

/** Require an item when an authoring operation has already established its index. */
export function requiredItem<T>(items: readonly T[], index: number): T {
    return requiredValue(items[index]);
}
