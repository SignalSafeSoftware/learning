import type { TreeSpecWire } from '@signalsafe/tree-spec';
import { parseScenarioDraftGraph } from '@signalsafe/learning-core/content/scenarioGraph';

/** Five decisions; risky choices continue, while compromised choices can end early. */
export function createPreviewScenario(): TreeSpecWire {
    const graph = parseScenarioDraftGraph({
        start_node: 'pause',
        _meta: {
            scenario_assessment: {
                choice_outcomes: [
                    { nodeId: 'pause', choiceId: 'pause', outcome: 'safe' },
                    { nodeId: 'pause', choiceId: 'pay_now', outcome: 'compromised' },
                    { nodeId: 'verify_sender', choiceId: 'trusted_call', outcome: 'safe' },
                    { nodeId: 'verify_sender', choiceId: 'reply', outcome: 'at_risk' },
                    { nodeId: 'check_invoice', choiceId: 'compare', outcome: 'safe' },
                    { nodeId: 'check_invoice', choiceId: 'accept', outcome: 'compromised' },
                    { nodeId: 'report', choiceId: 'report', outcome: 'safe' },
                    { nodeId: 'report', choiceId: 'ignore', outcome: 'at_risk' },
                    { nodeId: 'resolve', choiceId: 'reject', outcome: 'safe' },
                    { nodeId: 'report', choiceId: 'leave_open', outcome: 'at_risk' },
                    { nodeId: 'resolve', choiceId: 'send_payment', outcome: 'compromised' },
                ],
            },
        },
        nodes: {
            pause: {
                type: 'prompt',
                prompt: 'An urgent payment request arrives from an unfamiliar supplier address. What do you do first?',
                choices: [
                    {
                        id: 'pause',
                        feedback: {
                            title: 'Good first step',
                            body: 'Pausing gives you time to inspect an unexpected request before money moves.',
                            takeaway: 'Verify urgency claims independently.',
                        },
                        label: 'Pause and inspect the request',
                    },
                    {
                        id: 'pay_now',
                        feedback: {
                            title: 'Payment exposed',
                            body: 'Paying an unfamiliar requester without verification can send money to an attacker.',
                            takeaway: 'Stop and verify before paying.',
                        },
                        label: 'Pay immediately to avoid a late fee',
                    },
                ],
            },
            verify_sender: {
                type: 'prompt',
                prompt: 'The sender claims to be your regular supplier. How will you verify their identity?',
                choices: [
                    {
                        id: 'trusted_call',
                        feedback: {
                            title: 'Identity checked',
                            body: 'A number already on file provides an independent way to confirm the supplier.',
                            takeaway: 'Use trusted contact details.',
                        },
                        label: 'Call the supplier using a number already on file',
                    },
                    {
                        id: 'reply',
                        feedback: {
                            title: 'Unverified sender',
                            body: 'Replying to the same message lets the sender confirm their own story.',
                            takeaway: 'Contact the supplier through a trusted channel.',
                        },
                        label: 'Reply to the suspicious message and ask if it is genuine',
                    },
                ],
            },
            check_invoice: {
                type: 'prompt',
                prompt: 'The message includes new banking details. What will you check?',
                choices: [
                    {
                        id: 'compare',
                        feedback: {
                            title: 'Records checked',
                            body: 'Comparing approved records helps detect an unauthorized bank account change.',
                            takeaway: 'Verify payment changes independently.',
                        },
                        label: 'Compare the invoice and account details with approved records',
                    },
                    {
                        id: 'accept',
                        feedback: {
                            title: 'Account change unchecked',
                            body: 'Unverified banking details can redirect payment to an attacker.',
                            takeaway: 'Confirm account changes before payment.',
                        },
                        label: 'Accept the new account details without checking',
                    },
                ],
            },
            report: {
                type: 'prompt',
                prompt: 'Your checks confirm that the request is fraudulent. What should happen next?',
                choices: [
                    {
                        id: 'report',
                        feedback: {
                            title: 'Team alerted',
                            body: 'Reporting lets finance and security protect other people from the same request.',
                            takeaway: 'Report suspicious requests promptly.',
                        },
                        label: 'Report the request to the finance and security teams',
                    },
                    {
                        id: 'ignore',
                        feedback: {
                            title: 'Risk remains',
                            body: 'Ignoring a fraudulent request leaves other people unaware of the threat.',
                            takeaway: 'Report the request even when you do not pay.',
                        },
                        label: 'Ignore the message without telling anyone',
                    },
                    {
                        id: 'leave_open',
                        feedback: {
                            title: 'Request still active',
                            body: 'An open payment request could still be processed later.',
                            takeaway: 'Reject or block the fraudulent request.',
                        },
                        label: 'Leave the payment request pending without blocking it',
                    },
                ],
            },
            resolve: {
                type: 'prompt',
                prompt: 'How will you finish handling this request?',
                choices: [
                    {
                        id: 'reject',
                        feedback: {
                            title: 'Safely resolved',
                            body: 'Rejecting the payment and preserving evidence protects funds and supports investigation.',
                            takeaway: 'Keep evidence and block the fraudulent payment.',
                        },
                        label: 'Reject the payment and preserve the evidence',
                    },
                    {
                        id: 'send_payment',
                        feedback: {
                            title: 'Funds compromised',
                            body: 'Sending payment despite the warning exposes funds to the fraudulent requester.',
                            takeaway: 'Stop payment and alert your team.',
                        },
                        label: 'Send the payment despite the warning',
                    },
                ],
            },
        },
        transitions: [
            { from: ['pause', 'pause'], to: 'verify_sender' },
            { from: ['pause', 'pay_now'], to: 'END', outcome: 'compromised' },
            { from: ['verify_sender', 'trusted_call'], to: 'check_invoice' },
            { from: ['verify_sender', 'reply'], to: 'check_invoice' },
            { from: ['check_invoice', 'compare'], to: 'report' },
            { from: ['check_invoice', 'accept'], to: 'END', outcome: 'compromised' },
            { from: ['report', 'report'], to: 'resolve' },
            { from: ['report', 'ignore'], to: 'resolve' },
            { from: ['resolve', 'reject'], to: 'END', outcome: 'safe' },
            { from: ['report', 'leave_open'], to: 'resolve' },
            { from: ['resolve', 'send_payment'], to: 'END', outcome: 'compromised' },
        ],
    });
    if (graph === null)
        throw new Error('The preview sample must satisfy the scenario draft contract.');
    return graph;
}
