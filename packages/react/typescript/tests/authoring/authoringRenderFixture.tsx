import type { ReactElement } from 'react';
import { render, type RenderOptions } from '@testing-library/react';
import { AuthoringHostContext, type AuthoringHost } from '../../src/authoring/AuthoringHost.js';

const host: AuthoringHost = {
    location: { pathname: '/courses', search: '', hash: '' },
    navigate: () => undefined,
    renderLink: (_path, children) => children,
    renderUnsavedChanges: () => null,
};
/** Unit forms receive capabilities explicitly; routing integrations mount ContentLibraryHost. */
export function renderAuthoring(ui: ReactElement, options?: RenderOptions) {
    const wrap = (element: ReactElement) => (
        <AuthoringHostContext.Provider value={host}>{element}</AuthoringHostContext.Provider>
    );
    const result = render(wrap(ui), options);
    return { ...result, rerender: (next: ReactElement) => result.rerender(wrap(next)) };
}
