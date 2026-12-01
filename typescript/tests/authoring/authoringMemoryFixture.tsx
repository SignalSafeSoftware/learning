import { useMemo, useState, type ReactNode } from 'react';
import { AuthoringHostContext, type AuthoringHost } from '../../src/authoring/AuthoringHost.js';
/** A deterministic location/callback port for portable workspace tests; real browser guards stay in host integration coverage. */
export function AuthoringMemoryHost({
    children,
    initialEntries = ['/'],
    href,
}: Readonly<{
    children: ReactNode;
    initialEntries?: readonly string[];
    href?: (path: string) => string;
}>) {
    const [path, setPath] = useState(initialEntries[0] ?? '/');
    const host = useMemo<AuthoringHost>(() => {
        const location = new URL(path, 'https://content-fixture.invalid');
        return {
            location: { pathname: location.pathname, search: location.search, hash: location.hash },
            navigate: (next) => setPath(next),
            renderLink: (href, text) => (
                <a
                    href={href}
                    onClick={(event) => {
                        event.preventDefault();
                        setPath(href);
                    }}
                >
                    {text}
                </a>
            ),
            ...(href === undefined ? {} : { href }),
            renderUnsavedChanges: () => null,
        };
    }, [path, href]);
    return <AuthoringHostContext.Provider value={host}>{children}</AuthoringHostContext.Provider>;
}
