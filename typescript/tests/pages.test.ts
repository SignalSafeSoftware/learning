import { expect, it } from 'vitest';
import {
    MAX_PAGE_CONTENT_CHARACTERS,
    pinnedPageValues,
    verifyPinnedPage,
} from '../src/content/pages.js';
import {
    zPageContentValues,
    zPageValues,
    zPageRecord,
    zPageVersionRecord,
} from '../src/contracts/authoring/zod.gen.js';

const values = {
    key: 'test_page',
    name: 'Test café 😀',
    url: 'https://example.test/page',
    content: '# Test\n\nUnicode café 😀',
};

it('pins the same canonical UTF-8 JSON identity as Python and rejects changed bytes', async () => {
    const record = await pinnedPageValues(values);
    expect(record.id).toBe('6607f12b905a3f4c029ab81f3f65601d680671cfc18bae0554c5972b651753c5');
    expect(await verifyPinnedPage(record)).toBe(record);
    await expect(verifyPinnedPage({ ...record, content: 'Changed' })).rejects.toThrow(
        'Page version content changed',
    );
    expect(zPageVersionRecord.parse(record)).toEqual(record);
});

it('keeps catalog identity and categories separate from retained content identity', async () => {
    const catalog = { ...values, id: '1', categories: ['security'] };
    expect(zPageRecord.parse(catalog)).toEqual(catalog);
    expect(zPageValues.parse(values)).toEqual(values);
    expect((await pinnedPageValues(catalog)).id).toBe((await pinnedPageValues(values)).id);
    expect(zPageContentValues.safeParse({ ...values, url: 'javascript:alert(1)' }).success).toBe(
        false,
    );
    expect(
        zPageContentValues.safeParse({
            ...values,
            content: 'x'.repeat(MAX_PAGE_CONTENT_CHARACTERS),
        }).success,
    ).toBe(true);
    expect(
        zPageContentValues.safeParse({
            ...values,
            content: 'x'.repeat(MAX_PAGE_CONTENT_CHARACTERS + 1),
        }).success,
    ).toBe(false);
    expect(zPageValues.safeParse({ ...values, categories: ['security', 'security'] }).success).toBe(
        false,
    );
});
