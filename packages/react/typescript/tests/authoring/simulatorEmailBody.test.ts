import { migrateEmailLinks } from '@signalsafe/simulator-editor-react/emailBody';
import { expect, it } from 'vitest';
import { migrateTemplateEmailLinks } from '../../src/simulators/preview/simulatorEmailBody.js';
import { simulatorPreviewData } from '../../src/simulators/preview/simulatorPreviewData.js';

const link = {
    href: 'https://bank.example.test/verify',
    text: 'Verify your identity',
    title: 'Bank verification',
};
it('moves link labels, titles and exact destinations into the body without changing source data or duplicating URLs', () => {
    const value = {
        detail: {
            id: 'mail',
            body: 'Read this.\nhttps://bank.example.test/verify',
            links: [link, link],
        },
    };
    const migrated = migrateEmailLinks(value);
    expect(migrated).toEqual({
        detail: {
            id: 'mail',
            body: 'Read this.\nhttps://bank.example.test/verify\n\nVerify your identity\nBank verification',
        },
    });
    expect(migrateEmailLinks(migrated)).toEqual(migrated);
    expect(value.detail.links).toEqual([link, link]);
});
it('shows converted detail and per-message bodies in the package mailbox and preserves other fields', () => {
    const document = {
        simulator_json: {
            entry_point: { app: 'email', screen: 'list' },
            email: {
                messages: [
                    {
                        id: 'summary',
                        folder_id: 'inbox',
                        from: 'sender@example.test',
                        subject: 'Summary',
                        snippet: 'Original snippet',
                        links: [link],
                    },
                ],
                detail: {
                    id: 'detail',
                    subject: 'Full message',
                    from: 'other@example.test',
                    body: 'Original body',
                    links: [link],
                },
            },
        },
    };
    const rows = simulatorPreviewData(document).mail;
    expect(rows[0]?.body).toBe(
        'Original snippet\n\nVerify your identity\nBank verification\nhttps://bank.example.test/verify',
    );
    expect(rows[1]?.body).toBe(
        'Original body\n\nVerify your identity\nBank verification\nhttps://bank.example.test/verify',
    );
    expect(rows.map((row) => row.subject)).toEqual(['Summary', 'Full message']);
    expect(document.simulator_json.email.detail.links).toEqual([link]);
});
it('converts base and variant email bodies when preparing publication', async () => {
    const { prepareTemplatePublication, newTemplateDraft } =
        await import('../../src/simulators/templateDraft.js');
    const { templateBody } = await import('./staffTemplateFixture.js');
    const base = templateBody();
    const device = {
        entry_point: { app: 'email', screen: 'list' },
        email: {
            detail: {
                id: 'mail',
                subject: 'Subject',
                from: 'sender@example.test',
                body: 'Body',
                links: [link],
            },
        },
    };
    const document = { ...base, simulator_json: device };
    const normalized = migrateTemplateEmailLinks({
        ...document,
        variants: [{ variant_id: 'variant', simulator_json: device }],
    });
    expect(normalized).toMatchObject({
        variants: [
            { simulator_json: { email: { detail: { body: expect.stringContaining(link.href) } } } },
        ],
    });
    const body = prepareTemplatePublication({
        ...newTemplateDraft(base.device_contract),
        name: 'Migrated email',
        content_json_text: JSON.stringify(document),
    });
    expect(body.simulator_json).toMatchObject({
        email: { detail: { body: expect.stringContaining(link.href) } },
    });
    expect(JSON.stringify(body.simulator_json)).not.toContain('"links"');
    expect(document.simulator_json.email.detail.links).toEqual([link]);
});
