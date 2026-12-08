import { isRecord } from '@signalsafe/tree-spec';

/** Adapt publication-only recorded view fixtures to the current combined view port.
 * These fake-server URLs are a test protocol, not application API registrations. */
export function withContentResponses(
    fetcher: typeof fetch,
    kind: 'course' | 'lesson',
): typeof fetch {
    return async (input, init) => {
        const response = await fetcher(input, init);
        if (!String(input).includes(`/content/${kind}/?`) || !response.ok) return response;
        const raw: unknown = await response.clone().json();
        if (!isRecord(raw) || !Array.isArray(raw.items)) return response;
        const rows: readonly unknown[] = raw.items;
        if (!rows.every((row) => isRecord(row) && typeof row.release_id === 'string'))
            return response;
        return new Response(
            JSON.stringify({
                ...raw,
                items: rows.map((row) => {
                    if (!isRecord(row)) throw new Error('Malformed view fixture');
                    return {
                        record_type: 'release',
                        record_id: row.release_id,
                        kind,
                        title: kind === 'course' ? row.name : row.title,
                        category: row.category ?? '',
                        version: row.version,
                        status: row.withdrawn_at ? 'Withdrawn' : 'Published',
                        updated_at: row.published_at,
                    };
                }),
            }),
            { status: response.status, headers: response.headers },
        );
    };
}
