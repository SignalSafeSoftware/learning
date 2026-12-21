import { describe, expect, it } from 'vitest';
import { securityTemplateToolbarEntries } from '../../src/simulators/securityTemplates.js';

describe('security template configuration', () => {
    it('provides all starter templates to the runtime toolbar', () => {
        const entries = securityTemplateToolbarEntries();
        expect(entries.map(({ id }) => id)).toEqual(['ceo_call', 'invoice_email', 'mfa_fatigue']);
        expect(entries.map(({ label }) => label)).toEqual([
            'CEO urgent call (starter)',
            'Urgent invoice email (starter)',
            'MFA fatigue prompts (starter)',
        ]);
        expect(entries[0]?.spec.transitions.length).toBeGreaterThan(0);
        expect(entries[1]?.spec.nodes.focus?.type).toBe('email');
        expect(entries[2]?.spec.nodes.focus?.type).toBe('prompt');
    });
});
