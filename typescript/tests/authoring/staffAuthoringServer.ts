import {
    zStaffDraftSave,
    zStaffDraftFreeze,
    zStaffDraftRecord,
} from '@signalsafe/learning-core/contracts/authoring/zod';
import type { StaffDraftRecord } from '@signalsafe/learning-core/contracts/authoring/types';
import { json } from './staffCourseFixture.js';

/** Synthetic durable records around existing native-publication test responses. */
export function withAuthoring(native: typeof fetch, actor = '43001'): typeof fetch {
    const records = new Map<string, StaffDraftRecord>();
    return async (path, options) => {
        const url = String(path);
        if (!url.includes('/api/authoring-drafts/')) return native(path, options);
        const id = url.split('/authoring-drafts/')[1]?.split('/')[0];
        if (id === undefined) throw new Error('Missing test draft identity');
        let row = records.get(id);
        if (options?.method === 'PUT') {
            if (row !== undefined && row.state !== 'editing')
                return json({ code: 'conflict', message: 'Draft is frozen' }, 409);
            const payload = zStaffDraftSave.parse(JSON.parse(String(options.body)));
            row = {
                draft_id: id,
                actor_id: actor,

                state: 'editing',
                document: payload.document,
                command: null,
                receipt: null,
                created_at: '2026-01-01T00:00:00Z',
                updated_at: '2026-01-01T00:00:00Z',
            };
            records.set(id, row);
            return json(row);
        }
        if (row === undefined)
            return json({ code: 'not_found', message: 'Missing test draft' }, 404);
        if (url.endsWith('/freeze/')) {
            if (row.state !== 'editing')
                return json({ code: 'conflict', message: 'Draft is already frozen' }, 409);
            const payload = zStaffDraftFreeze.parse(JSON.parse(String(options?.body)));
            row = {
                ...row,
                state: 'pending',

                command: payload.command,
            };
            records.set(id, row);
            return json(row);
        }
        if (url.endsWith('/execute/')) {
            if (row.state !== 'pending')
                return json({ code: 'conflict', message: 'Draft is not pending' }, 409);
            const command = row.command;
            if (command === null) throw new Error('Missing test command');
            let target: string;
            if (command.kind === 'course_publish') target = '/api/courses/';
            else if (command.kind === 'scenario_publish') target = '/api/scenarios/';
            else if (command.kind === 'template_publish') target = '/api/simulators/';
            else if (command.kind === 'lesson_publish')
                target = '/api/lessons/' + (command.body.topics.length ? 'with-topics/' : '');
            else
                target = `/api/${command.kind === 'lesson_withdraw' ? 'lessons' : command.kind === 'template_withdraw' ? 'simulators' : command.kind === 'scenario_withdraw' ? 'scenarios' : 'courses'}/${command.release_id}/withdraw/`;
            const body =
                command.kind === 'lesson_publish' && command.body.topics.length === 0
                    ? Object.fromEntries(
                          Object.entries(command.body).filter(([key]) => key !== 'topics'),
                      )
                    : command.body;
            const response = await native(target, { ...options, body: JSON.stringify(body) });
            if (!response.ok) return response;
            const receipt: unknown = await response.json();
            const completed = zStaffDraftRecord.parse({
                ...row,
                state: 'resolved',

                receipt,
            });
            records.set(id, completed);
            return json(completed);
        }
        return json(row);
    };
}
