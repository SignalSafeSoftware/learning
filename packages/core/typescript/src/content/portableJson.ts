import { nativeText } from '@signalsafe/platform-core/nativeText';
/** Bound full-device JSON before generated parsers can discard unsupported keys. */
const MAX_JSON_NODES = 100_000;
const MAX_JSON_DEPTH = 32;
const FORBIDDEN_PROTOTYPE_KEY: string = '__proto__';
/** Run before generated record parsers so no prototype-named key can disappear. */
export function portableTemplateJson(value: unknown): boolean {
    const pending: { iterator: Iterator<unknown>; depth: number }[] = [
        { iterator: jsonIterator([value]), depth: 0 },
    ];
    let nodes = 0;
    for (let frame = pending.pop(); frame !== undefined; frame = pending.pop()) {
        const next = frame.iterator.next();
        if (next.done) continue;
        pending.push(frame);
        if (++nodes > MAX_JSON_NODES + 100 || frame.depth > MAX_JSON_DEPTH + 4) return false;
        const item: unknown = next.value;
        if (item !== null && typeof item === 'object') {
            if (!portableObject(item)) return false;
            const children: readonly unknown[] = Array.isArray(item) ? item : Object.values(item);
            pending.push({ iterator: jsonIterator(children), depth: frame.depth + 1 });
        } else if (!portableScalar(item)) return false;
    }
    return true;
}

function jsonIterator(values: Iterable<unknown>): Iterator<unknown> {
    return values[Symbol.iterator]();
}

function portableObject(item: object): boolean {
    if (
        !Array.isArray(item) &&
        Object.getPrototypeOf(item) !== Object.prototype &&
        Object.getPrototypeOf(item) !== null
    )
        return false;
    return (
        !Object.hasOwn(item, FORBIDDEN_PROTOTYPE_KEY) &&
        !Object.keys(item).some((key) => !nativeText(key)) &&
        Object.getOwnPropertySymbols(item).length === 0
    );
}

function portableScalar(item: unknown): boolean {
    if (typeof item === 'string') return nativeText(item);
    if (typeof item === 'number')
        return (
            Number.isFinite(item) &&
            !Object.is(item, -0) &&
            (!Number.isInteger(item) || Number.isSafeInteger(item))
        );
    return item === null || typeof item === 'boolean';
}
