import { describe, expect, it } from 'vitest';
import {
    isCredentialLikeKey,
    sanitizeSimulatorMetadata,
} from '../../src/delivery/simulatorMetadata.js';

describe('simulatorMetadataSanitize', () => {
    describe('isCredentialLikeKey', () => {
        it('detects credential-like keys', () => {
            expect(isCredentialLikeKey('password')).toBe(true);
            expect(isCredentialLikeKey('email')).toBe(true);
            expect(isCredentialLikeKey('link_index')).toBe(false);
        });
    });

    describe('sanitizeSimulatorMetadata', () => {
        it('preserves boolean and numeric metadata', () => {
            const withStrings = sanitizeSimulatorMetadata({
                username_entered: true,
                password_entered: false,
                link_index: 0,
            });
            expect(withStrings.username_entered).toBe(true);
            expect(withStrings.password_entered).toBe(false);
            expect(withStrings.link_index).toBe(0);
        });

        it('replaces credential strings with booleans and preserves numbers', () => {
            const withCredentialStrings = sanitizeSimulatorMetadata({
                password: 'secret123',
                username: 'user',
                field_index: 1,
            });
            expect(withCredentialStrings.password).toBe(true);
            expect(withCredentialStrings.username).toBe(true);
            expect(withCredentialStrings.field_index).toBe(1);
            expect(typeof withCredentialStrings.password).not.toBe('string');
        });

        it('maps empty credential strings to false', () => {
            const emptyString = sanitizeSimulatorMetadata({ password: '' });
            expect(emptyString.password).toBe(false);
        });

        it('drops non-credential string keys', () => {
            const mixed = sanitizeSimulatorMetadata({
                subject: 'phish',
                from: 'attacker@evil.com',
            });
            expect('subject' in mixed).toBe(false);
            expect('from' in mixed).toBe(false);
        });
    });
});

it('drops nested or callable metadata instead of persisting arbitrary structures', () => {
    expect(
        sanitizeSimulatorMetadata({
            object: { entered: 'secret' },
            list: [1],
            call: () => true,
            absent: undefined,
        }),
    ).toEqual({});
});
