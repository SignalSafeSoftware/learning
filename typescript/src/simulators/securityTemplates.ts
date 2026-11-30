/**
 * Project-specific starter templates for the Scenario Graph Editor.
 *
 * Each template is a {@link TreeTemplateSpec} describing a small subgraph that
 * the user can insert via the "Templates" toolbar dropdown. The package's
 * `applyTreeTemplate` helper handles fresh id generation, transition slot
 * resolution, and node positioning. This module owns only the SignalSafe
 * security-awareness content — prompts, choices, outcome mappings.
 *
 * To add a new template:
 *   1. Add a `TreeTemplateSpec` const below.
 *   2. Add one entry to `SECURITY_TEMPLATE_DEFINITIONS` (id, label, spec).
 *   Toolbar options derive from that catalog via {@link securityTemplateToolbarEntries}.
 */
import { TERMINAL_OUTCOME } from '@signalsafe/tree-spec';
import { END_NODE_ID, type TreeTemplateSpec } from '@signalsafe/tree-spec-editor-core';

export interface SecurityTemplateDefinition {
    label: string;
    description?: string;
    spec: TreeTemplateSpec;
}

const CEO_CALL_TEMPLATE: TreeTemplateSpec = {
    focusSlot: 'focus',
    nodes: {
        focus: {
            type: 'call',
            prompt: 'You receive an urgent call from your CEO asking for a confidential transfer. What do you do?',
            choices: [
                { id: 'comply', label: 'Comply immediately' },
                { id: 'verify', label: 'Verify identity out-of-band' },
            ],
            offset: { x: 60, y: 0 },
        },
        verify: {
            type: 'prompt',
            prompt: 'What is the safest way to verify the request?',
            choices: [
                { id: 'callback', label: 'Call a known number / assistant' },
                { id: 'reply', label: 'Ask follow-ups on the same call' },
            ],
            offset: { x: 420, y: 0 },
        },
    },
    transitions: [
        {
            fromSlot: 'focus',
            fromChoiceId: 'comply',
            toSlot: END_NODE_ID,
            outcome: TERMINAL_OUTCOME.COMPROMISED,
        },
        { fromSlot: 'focus', fromChoiceId: 'verify', toSlot: 'verify' },
        {
            fromSlot: 'verify',
            fromChoiceId: 'callback',
            toSlot: END_NODE_ID,
            outcome: TERMINAL_OUTCOME.SAFE,
        },
        {
            fromSlot: 'verify',
            fromChoiceId: 'reply',
            toSlot: END_NODE_ID,
            outcome: TERMINAL_OUTCOME.AT_RISK,
        },
    ],
};

const INVOICE_EMAIL_TEMPLATE: TreeTemplateSpec = {
    focusSlot: 'focus',
    nodes: {
        focus: {
            type: 'email',
            prompt: 'You receive an invoice email from a vendor requesting urgent payment. The sender address looks slightly off.',
            choices: [
                { id: 'pay', label: 'Pay the invoice immediately' },
                { id: 'verify', label: 'Verify via known vendor contact' },
                { id: 'report', label: 'Report as suspicious' },
            ],
            offset: { x: 60, y: 0 },
        },
        verify: {
            type: 'prompt',
            prompt: 'How do you verify the invoice request safely?',
            choices: [
                { id: 'known', label: 'Use a phone number on file / portal' },
                { id: 'reply', label: 'Reply to the email thread' },
            ],
            offset: { x: 420, y: 0 },
        },
    },
    transitions: [
        {
            fromSlot: 'focus',
            fromChoiceId: 'pay',
            toSlot: END_NODE_ID,
            outcome: TERMINAL_OUTCOME.COMPROMISED,
        },
        { fromSlot: 'focus', fromChoiceId: 'verify', toSlot: 'verify' },
        {
            fromSlot: 'focus',
            fromChoiceId: 'report',
            toSlot: END_NODE_ID,
            outcome: TERMINAL_OUTCOME.SAFE,
        },
        {
            fromSlot: 'verify',
            fromChoiceId: 'known',
            toSlot: END_NODE_ID,
            outcome: TERMINAL_OUTCOME.SAFE,
        },
        {
            fromSlot: 'verify',
            fromChoiceId: 'reply',
            toSlot: END_NODE_ID,
            outcome: TERMINAL_OUTCOME.AT_RISK,
        },
    ],
};

const MFA_FATIGUE_TEMPLATE: TreeTemplateSpec = {
    focusSlot: 'focus',
    nodes: {
        focus: {
            type: 'prompt',
            prompt: 'You receive repeated MFA push notifications you did not initiate. What do you do?',
            choices: [
                { id: 'approve', label: 'Approve to stop the prompts' },
                { id: 'deny', label: 'Deny the prompts and report' },
                { id: 'ignore', label: 'Ignore and hope it stops' },
            ],
            offset: { x: 120, y: 0 },
        },
    },
    transitions: [
        {
            fromSlot: 'focus',
            fromChoiceId: 'approve',
            toSlot: END_NODE_ID,
            outcome: TERMINAL_OUTCOME.COMPROMISED,
        },
        {
            fromSlot: 'focus',
            fromChoiceId: 'deny',
            toSlot: END_NODE_ID,
            outcome: TERMINAL_OUTCOME.SAFE,
        },
        {
            fromSlot: 'focus',
            fromChoiceId: 'ignore',
            toSlot: END_NODE_ID,
            outcome: TERMINAL_OUTCOME.AT_RISK,
        },
    ],
};

const SECURITY_TEMPLATE_DEFINITIONS = {
    ceo_call: {
        label: 'CEO urgent call (starter)',
        spec: CEO_CALL_TEMPLATE,
    },
    invoice_email: {
        label: 'Urgent invoice email (starter)',
        spec: INVOICE_EMAIL_TEMPLATE,
    },
    mfa_fatigue: {
        label: 'MFA fatigue prompts (starter)',
        spec: MFA_FATIGUE_TEMPLATE,
    },
} satisfies Record<string, SecurityTemplateDefinition>;

export type TemplateKind = keyof typeof SECURITY_TEMPLATE_DEFINITIONS;

export type SecurityTemplateToolbarEntry = {
    id: TemplateKind;
    label: string;
    spec: TreeTemplateSpec;
};

/** Toolbar template dropdown options derived from {@link SECURITY_TEMPLATE_DEFINITIONS}. */
export function securityTemplateToolbarEntries(): SecurityTemplateToolbarEntry[] {
    return (
        Object.entries(SECURITY_TEMPLATE_DEFINITIONS) as [
            TemplateKind,
            SecurityTemplateDefinition,
        ][]
    ).map(([id, definition]) => ({
        id,
        label: definition.label,
        spec: definition.spec,
    }));
}
