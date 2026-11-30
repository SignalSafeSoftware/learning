import { nativeText } from '@signalsafe/platform-core/nativeText';
/** Bound full-device JSON before generated parsers can discard unsupported keys. */
const MAX_JSON_NODES = 100_000;
const MAX_JSON_DEPTH = 32;
/** Run before generated record parsers so no prototype-named key can disappear. */
export function portableTemplateJson(value: unknown): boolean {
    const pending: { iterator: Iterator<unknown>; depth: number }[] = [
        { iterator: [value][Symbol.iterator](), depth: 0 },
    ];
    let nodes = 0;
    for (let frame = pending.pop(); frame !== undefined; frame = pending.pop()) {
        const next = frame.iterator.next();
        if (next.done) continue;
        pending.push(frame);
        if (++nodes > MAX_JSON_NODES + 100 || frame.depth > MAX_JSON_DEPTH + 4) return false;
        const item: unknown = next.value;
        if (item !== null && typeof item === 'object') {
            if (
                !Array.isArray(item) &&
                Object.getPrototypeOf(item) !== Object.prototype &&
                Object.getPrototypeOf(item) !== null
            )
                return false;
            if (
                Object.prototype.hasOwnProperty.call(item, '__proto__') ||
                Object.keys(item).some((key) => !nativeText(key)) ||
                Object.getOwnPropertySymbols(item).length
            )
                return false;
            const children: readonly unknown[] = Array.isArray(item) ? item : Object.values(item);
            pending.push({ iterator: children[Symbol.iterator](), depth: frame.depth + 1 });
        } else if (typeof item === 'string') {
            if (!nativeText(item)) return false;
        } else if (typeof item === 'number') {
            if (
                !Number.isFinite(item) ||
                Object.is(item, -0) ||
                (Number.isInteger(item) && !Number.isSafeInteger(item))
            )
                return false;
        } else if (item !== null && !['string', 'boolean'].includes(typeof item)) return false;
    }
    return true;
}
