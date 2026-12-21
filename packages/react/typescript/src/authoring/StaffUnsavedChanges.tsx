import { useAuthoringHost } from './AuthoringHost.js';
/** The active draft supplies its dirty state to the host's browser navigation guard. */
export function StaffUnsavedChanges(props: Readonly<{ dirty: boolean; message: string }>) {
    return useAuthoringHost().renderUnsavedChanges(props);
}
