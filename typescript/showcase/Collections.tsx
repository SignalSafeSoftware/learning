import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
    AuthoringHostContext,
    type AuthoringHost,
} from '@signalsafe/learning-react/authoring/AuthoringHost';
import { StaffContentLibrary } from '@signalsafe/learning-react/authoring/StaffContentLibrary';
import { PagesPage } from '@signalsafe/learning-react/pages/PagesPage';
import { OutcomesPage } from '@signalsafe/learning-react/authoring/OutcomesPage';
import { CategoriesPage } from '@signalsafe/learning-react/authoring/CategoriesPage';
import { StaffContentNavigationContext } from '@signalsafe/learning-react/authoring/StaffContentNavigation';
import {
    contentSessionKey,
    readContentRoute,
} from '@signalsafe/learning-react/authoring/staffContentRoutes';
import { PagePlayback } from './PagePlayback.js';
import { createContentClient } from './contentClient.js';

function collectionKind(section: string | undefined): 'lesson' | 'scenario' | 'course' {
    if (section === 'lessons') return 'lesson';
    return section === 'scenarios' ? 'scenario' : 'course';
}

function collectionPage(
    section: string | undefined,
    api: ReturnType<typeof createContentClient>,
    onFailure: (error: unknown) => void,
) {
    if (section === 'pages')
        return (
            <>
                <PagesPage api={api} categoryApi={api} onFailure={onFailure} />
                <PagePlayback />
            </>
        );
    if (section === 'outcomes') return <OutcomesPage api={api} onFailure={onFailure} />;
    if (section === 'categories') return <CategoriesPage api={api} onFailure={onFailure} />;
    return <StaffContentLibrary api={api} kind={collectionKind(section)} onFailure={onFailure} />;
}

export const collections = [
    'courses',
    'lessons',
    'scenarios',
    'pages',
    'categories',
    'outcomes',
] as const;
export type Collection = (typeof collections)[number];
function historyIndex(): number | undefined {
    const state: unknown = window.history.state;
    return state !== null &&
        typeof state === 'object' &&
        'learningPageIndex' in state &&
        typeof state.learningPageIndex === 'number'
        ? state.learningPageIndex
        : undefined;
}
function pathname() {
    const requested =
        '/' + window.location.hash.slice(1).replace(/^\//, '').replace(/^$/, 'courses');
    return collections.some(
        (section) => requested === '/' + section || requested.startsWith('/' + section + '/'),
    )
        ? requested
        : '/courses';
}
type Departure = Readonly<{ message: string; allowed: () => boolean }>;
function sameSession(left: string, right: string) {
    const current = readContentRoute(left);
    const next = readContentRoute(right);
    return (
        current !== undefined &&
        next !== undefined &&
        contentSessionKey(current) === contentSessionKey(next)
    );
}
function DepartureGuard({
    dirty,
    message,
    update,
}: Readonly<{
    dirty: boolean;
    message: string;
    update: (guard: Departure | undefined) => void;
}>) {
    const navigation = useContext(StaffContentNavigationContext);
    useEffect(() => {
        update(
            dirty ? { message, allowed: () => navigation?.departureAllowed() ?? false } : undefined,
        );
        function beforeUnload(event: BeforeUnloadEvent) {
            if (dirty) event.preventDefault();
        }
        window.addEventListener('beforeunload', beforeUnload);
        return () => {
            update(undefined);
            window.removeEventListener('beforeunload', beforeUnload);
        };
    }, [dirty, message, update, navigation]);
    return null;
}

/** Only navigation and sample persistence belong to this host. All UI is package-owned. */
export function Collections({ notice }: Readonly<{ notice: (message: string) => void }>) {
    const [api] = useState(createContentClient);
    useEffect(() => () => api.dispose(), [api]);
    const [path, setPath] = useState(pathname);
    const current = useRef(path);
    const index = useRef(historyIndex() ?? 0);
    const departure = useRef<Departure | undefined>(undefined);
    const update = useRef((guard: Departure | undefined) => {
        departure.current = guard;
    }).current;
    const navigate = useCallback((target: string, options?: Readonly<{ replace?: boolean }>) => {
        if (target === current.current) return;
        if (
            !sameSession(current.current, target) &&
            departure.current &&
            !departure.current.allowed() &&
            !window.confirm(departure.current.message)
        )
            return;
        if (!options?.replace) index.current += 1;
        const state = { learningPageIndex: index.current };
        if (options?.replace) window.history.replaceState(state, '', '#' + target);
        else window.history.pushState(state, '', '#' + target);
        current.current = target;
        setPath(target);
        window.dispatchEvent(new Event('learning-route-change'));
    }, []);
    useEffect(() => {
        window.history.replaceState(
            { learningPageIndex: index.current },
            '',
            '#' + current.current,
        );
        function changed() {
            const target = pathname();
            if (target === current.current) {
                index.current = historyIndex() ?? index.current + 1;
                window.history.replaceState({ learningPageIndex: index.current }, '', '#' + target);
                return;
            }
            if (
                !sameSession(current.current, target) &&
                departure.current &&
                !departure.current.allowed() &&
                !window.confirm(departure.current.message)
            ) {
                const targetIndex = historyIndex();
                if (targetIndex !== undefined && targetIndex !== index.current)
                    window.history.go(index.current - targetIndex);
                else {
                    index.current += 1;
                    window.history.replaceState(
                        { learningPageIndex: index.current },
                        '',
                        '#' + current.current,
                    );
                }
                return;
            }
            index.current = historyIndex() ?? index.current + 1;
            window.history.replaceState({ learningPageIndex: index.current }, '', '#' + target);
            current.current = target;
            setPath(target);
            window.dispatchEvent(new Event('learning-route-change'));
        }
        function clicked(event: MouseEvent) {
            if (
                event.defaultPrevented ||
                event.button !== 0 ||
                event.ctrlKey ||
                event.metaKey ||
                event.shiftKey ||
                event.altKey
            )
                return;
            const anchor = event.target instanceof Element ? event.target.closest('a') : null;
            const href = anchor?.getAttribute('href');
            if (!href?.startsWith('#') || href === '#playground-main') return;
            event.preventDefault();
            navigate('/' + href.slice(1).replace(/^\//, ''));
        }
        function reset(event: Event) {
            if (departure.current && !window.confirm(departure.current.message))
                event.preventDefault();
        }
        window.addEventListener('learning-reset', reset);
        window.addEventListener('hashchange', changed);
        document.addEventListener('click', clicked);
        return () => {
            window.removeEventListener('learning-reset', reset);
            window.removeEventListener('hashchange', changed);
            document.removeEventListener('click', clicked);
        };
    }, []);
    const onFailure = useCallback((error: unknown) => notice(String(error)), [notice]);
    const section = path.split('/')[1];
    const host = useMemo<AuthoringHost>(
        () => ({
            location: { pathname: path, search: '', hash: '' },
            navigate,
            href: (target) => '#' + target,
            renderLink: (target, children) => <a href={'#' + target}>{children}</a>,
            renderUnsavedChanges: (props) => <DepartureGuard {...props} update={update} />,
        }),
        [path, navigate, update],
    );
    return (
        <AuthoringHostContext.Provider value={host}>
            {collectionPage(section, api, onFailure)}
        </AuthoringHostContext.Provider>
    );
}
