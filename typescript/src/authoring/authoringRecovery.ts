import { authoringUuid } from '@signalsafe/content-editor-react/authoringUuid';
import type {
    StaffDraftRecord,
    StaffDraftSave,
    StaffDraftFreeze,
} from '@signalsafe/learning-core/contracts/authoring/types';
import { type ContentClient, ContentHttpError } from './client.js';
import { validScenarioStimuli } from '@signalsafe/learning-core/content/scenarioStimuli';
import { validScenarioPublicationSpec } from '@signalsafe/learning-core/content/scenarioSnapshot';
import { validTemplateContent } from '@signalsafe/learning-core/content/templateSnapshot';
import { sameJsonValue } from '@signalsafe/api-philosophy/runtime';
import {
    zStaffDraftSave,
    zStaffDraftFreeze,
    zStaffDraftRecord,
} from '@signalsafe/learning-core/contracts/authoring/zod';

function comparableCommand(command: StaffDraftFreeze['command'] | null) {
    if (command?.kind !== 'course_publish' && command?.kind !== 'scenario_publish') return command;
    // Pydantic may materialize or omit these empty publication defaults on retention.
    return {
        ...command,
        body: {
            ...command.body,
            description: command.body.description ?? '',
            category: command.body.category ?? '',
            categories: command.body.categories ?? [],
        },
    };
}

/** One editor owns this state. No authored content is put in browser storage. */
export class StaffDraftRecovery {
    readonly identity: string;
    record: StaffDraftRecord | undefined;
    private needsRefresh = false;
    constructor(
        private readonly api: ContentClient,
        initial?: StaffDraftRecord,
    ) {
        this.identity = initial?.draft_id ?? authoringUuid();
        this.record = initial === undefined ? undefined : zStaffDraftRecord.parse(initial);
    }
    validate(document: StaffDraftSave['document']) {
        return zStaffDraftSave.safeParse({ document }).success;
    }
    isRejected(error: unknown) {
        return (
            error instanceof ContentHttpError &&
            error.code !== 'invalid_response' &&
            (error.code === 'invalid_request' || [400, 413, 415, 422].includes(error.status))
        );
    }
    async save(document: StaffDraftSave['document'], signal?: AbortSignal) {
        const result = await this.api.saveAuthoringDraft(
            this.identity,
            {
                document,
            },
            signal,
        );
        this.record = result;
        return result;
    }
    async publish(
        document: StaffDraftSave['document'],
        command: StaffDraftFreeze['command'],
        signal?: AbortSignal,
    ) {
        document = zStaffDraftSave.parse({ document }).document;
        if (command.kind === 'template_publish' && !validTemplateContent(command.body))
            throw new Error('Check the device content and exact template references.');
        if (
            command.kind === 'scenario_publish' &&
            (!validScenarioPublicationSpec(command.body.tree_spec) ||
                !validScenarioStimuli(command.body.tree_spec))
        )
            throw new Error('Check the scenario graph before publication.');
        command = zStaffDraftFreeze.parse({ command }).command;
        if (this.needsRefresh) {
            this.record = await this.api.authoringDraft(this.identity, signal);
            this.needsRefresh = false;
        }
        const retained = this.record;
        const saved =
            retained === undefined ||
            (retained.state === 'editing' && !sameJsonValue(retained.document, document))
                ? await this.save(document, signal)
                : retained;
        let frozen = saved;
        if (saved.state === 'editing') {
            this.needsRefresh = true;
            frozen = await this.api.freezeAuthoringDraft(
                this.identity,
                {
                    command,
                },
                signal,
            );
            this.record = frozen;
            this.needsRefresh = false;
        }
        if (!sameJsonValue(comparableCommand(frozen.command), comparableCommand(command)))
            throw new Error(
                'The retained command differs from this review. Reopen the saved draft.',
            );
        if (frozen.state === 'resolved') return frozen;
        this.needsRefresh = true;
        const result = await this.api.executeAuthoringDraft(this.identity, {}, signal);
        this.record = result;
        this.needsRefresh = false;
        return result;
    }
}
