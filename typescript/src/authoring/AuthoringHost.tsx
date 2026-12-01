import { createContext, useContext, type ReactNode } from 'react';
/** Browser routing and departure confirmation remain explicit host capabilities. */
export interface AuthoringHost {
    location: Readonly<{ pathname: string; search: string; hash: string }>;
    navigate: (path: string, options?: Readonly<{ replace?: boolean }>) => void;
    /** Map logical routes to browser URLs (for example hash routes on static hosts). */
    href?: (path: string) => string;
    renderLink: (path: string, children: ReactNode) => ReactNode;
    renderUnsavedChanges: (props: Readonly<{ dirty: boolean; message: string }>) => ReactNode;
}
export const AuthoringHostContext = createContext<AuthoringHost | undefined>(undefined);
export function useAuthoringHost(): AuthoringHost {
    const host = useContext(AuthoringHostContext);
    if (!host) throw new Error('Content authoring requires an AuthoringHostContext provider.');
    return host;
}
