import type { StaffContentEntry } from '@signalsafe/learning-core/contracts/authoring/types';

export type ContentKind = StaffContentEntry['kind'];
export type ContentEditorPage = 'properties' | 'graph' | 'simulator' | 'slides';
export const contentCollections: Record<ContentKind, string> = {
    course: '/courses',
    lesson: '/lessons',
    scenario: '/scenarios',
    template: '/simulators',
};
const contentKinds: readonly ContentKind[] = ['course', 'lesson', 'scenario', 'template'];
export type ContentRoute =
    | { type: 'list'; kind: ContentKind }
    | { type: 'new'; kind: ContentKind; page: ContentEditorPage }
    | { type: 'draft'; kind: ContentKind; id: string; page: ContentEditorPage }
    | {
          type: 'release';
          kind: ContentKind;
          id: string;
          mode: 'edit' | 'preview';
          page: ContentEditorPage;
      };

export function contentPath(route: ContentRoute): string {
    const base = contentCollections[route.kind];
    if (route.type === 'list') return base;
    if (route.type === 'new') return `${base}/new/edit/${route.page}`;
    const resource = `${base}/${route.type === 'draft' ? 'drafts' : 'releases'}/${encodeURIComponent(route.id)}`;
    return route.type === 'release' && route.mode === 'preview'
        ? `${resource}/preview`
        : `${resource}/edit/${route.page}`;
}
export function readContentRoute(path: string): ContentRoute | undefined {
    const parts = path.split('/').filter(Boolean);
    const kind = contentKinds.find((key) => contentCollections[key] === `/${parts[0]}`);
    if (!kind) return undefined;
    if (parts.length === 1) return { type: 'list', kind };
    const page = parts.at(-1);
    const validPage =
        page === 'properties' ||
        (kind === 'scenario' && page === 'graph') ||
        (kind === 'lesson' && page === 'slides') ||
        (kind === 'template' && page === 'simulator');
    if (parts[1] === 'new' && parts[2] === 'edit' && parts.length === 4 && validPage)
        return { type: 'new', kind, page };
    if (!parts[2]) return undefined;
    let id: string;
    try {
        id = decodeURIComponent(parts[2]);
    } catch {
        return undefined;
    }
    if (!id || ['/', '\\', '?', '#'].some((character) => id.includes(character))) return undefined;
    if (parts[1] === 'releases' && parts[3] === 'preview' && parts.length === 4)
        return { type: 'release', kind, id, mode: 'preview', page: 'properties' };
    if (parts[3] !== 'edit' || parts.length !== 5 || !validPage) return undefined;
    if (parts[1] === 'drafts') return { type: 'draft', kind, id, page };
    return parts[1] === 'releases' ? { type: 'release', kind, id, mode: 'edit', page } : undefined;
}
/** Tabs share one authoring session; changing records or edit/preview modes does not. */
export function contentSessionKey(route: ContentRoute): string {
    if (route.type === 'list' || route.type === 'new') return `${route.kind}:${route.type}`;
    return `${route.kind}:${route.type}:${route.id}:${route.type === 'release' ? route.mode : 'edit'}`;
}
