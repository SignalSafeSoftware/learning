import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import type { PageContentValues, PageVersionRecord } from '../contracts/authoring/types.gen.js';

export const MAX_PAGE_CONTENT_CHARACTERS = 50_000;

/** The property order matches the Python canonical JSON digest. */
export function pinnedPageValues(page: PageContentValues): Promise<PageVersionRecord> {
    const values = { content: page.content, key: page.key, name: page.name, url: page.url };
    const id = bytesToHex(sha256(new TextEncoder().encode(JSON.stringify(values))));
    return Promise.resolve({ ...values, id });
}

export async function verifyPinnedPage(page: PageVersionRecord): Promise<PageVersionRecord> {
    if ((await pinnedPageValues(page)).id !== page.id)
        throw new Error('Page version content changed');
    return page;
}
