/**
 * Simulator event metadata: never persist credential or typed values.
 * Sanitizes objects to only boolean, number, null for API metadata_json.
 */

/** Portable event metadata never contains entered text or credentials. */
export type SimulatorEventMetadataValue = boolean | number | null;

const CREDENTIAL_LIKE_KEYS = new Set([
    'password',
    'username',
    'email',
    'value',
    'token',
    'secret',
    'credential',
]);

/**
 * Returns true if key looks like a credential field (should not persist string values).
 */
export function isCredentialLikeKey(key: string): boolean {
    const lower = key.toLowerCase();
    return (
        CREDENTIAL_LIKE_KEYS.has(lower) || lower.includes('password') || lower.includes('secret')
    );
}

/**
 * Sanitize a metadata-like object for simulator events: no string values are persisted.
 * Credential-like keys: replace string with boolean (true if non-empty).
 * Other keys: keep only boolean, number, null; drop strings.
 */
export function sanitizeSimulatorMetadata(
    raw: Record<string, unknown>,
): Record<string, SimulatorEventMetadataValue> {
    const out: Record<string, SimulatorEventMetadataValue> = {};
    for (const [k, v] of Object.entries(raw)) {
        if (v === null || typeof v === 'boolean' || typeof v === 'number') {
            out[k] = v;
            continue;
        }
        if (typeof v === 'string') {
            if (isCredentialLikeKey(k)) {
                out[k] = v.length > 0;
            }
        }
    }
    return out;
}
