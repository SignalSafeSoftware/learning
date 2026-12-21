/** Fail at the fixture boundary when an expected array or record entry is absent. */
export function requiredFixture<T>(value: T | undefined, description: string): T {
    if (value === undefined) throw new Error(`Missing test fixture: ${description}`);
    return value;
}
