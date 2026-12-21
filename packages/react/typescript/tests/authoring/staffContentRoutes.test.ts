// @vitest-environment node
import { expect, it } from 'vitest';
import {
    contentPath,
    contentSessionKey,
    readContentRoute,
    type ContentRoute,
} from '../../src/authoring/staffContentRoutes.js';
it.each<ContentRoute>([
    { type: 'list', kind: 'template' },
    { type: 'new', kind: 'lesson', page: 'slides' },
    { type: 'draft', kind: 'lesson', id: 'draft-one', page: 'slides' },
    { type: 'release', kind: 'lesson', id: 'release-three', mode: 'edit', page: 'slides' },
    { type: 'new', kind: 'template', page: 'simulator' },
    { type: 'draft', kind: 'scenario', id: 'private-draft', page: 'graph' },
    { type: 'release', kind: 'template', id: 'release-one', mode: 'preview', page: 'properties' },
    { type: 'release', kind: 'lesson', id: 'release-two', mode: 'edit', page: 'properties' },
])('round-trips an addressable $kind $type view', (route) => {
    expect(readContentRoute(contentPath(route))).toEqual(route);
});
it.each([
    '/simulators/drafts/one/edit/graph',
    '/courses/drafts/one/edit/slides',
    '/scenarios/new/edit/slides',
    '/scenarios/drafts/one/edit/simulator',
    '/simulators/releases/%2Fhidden/preview',
    '/simulators/releases/%ZZ/preview',
    '/simulators/unknown',
    '/courses/unknown/id/edit/properties',
    '/simulators/drafts/one/edit/properties/extra',
])('rejects malformed or unsupported content route %s', (path) => {
    expect(readContentRoute(path)).toBeUndefined();
});
it('keeps tabs in one draft session while separating records and edit/preview modes', () => {
    const route = {
        type: 'draft',
        kind: 'scenario',
        id: 'one',
        page: 'properties',
    } satisfies ContentRoute;
    expect(contentSessionKey(route)).toBe(contentSessionKey({ ...route, page: 'graph' }));
    expect(contentSessionKey(route)).not.toBe(contentSessionKey({ ...route, id: 'two' }));
    expect(
        contentSessionKey({
            type: 'release',
            kind: 'template',
            id: 'one',
            mode: 'edit',
            page: 'properties',
        }),
    ).not.toBe(
        contentSessionKey({
            type: 'release',
            kind: 'template',
            id: 'one',
            mode: 'preview',
            page: 'properties',
        }),
    );
});
