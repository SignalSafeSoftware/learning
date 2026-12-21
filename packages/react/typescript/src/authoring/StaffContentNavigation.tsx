import { createContext, useContext, useEffect, useState } from 'react';
import type { ContentEditorPage, ContentRoute } from './staffContentRoutes.js';

export interface ContentNavigation {
    route: ContentRoute;
    setTitle: (title: string) => void;
    changePage: (page: ContentEditorPage) => void;
    editRelease: (id: string) => void;
    previewRelease: (id: string) => void;
    savedDraft: (id: string) => void;
    allowDeparture: () => void;
    departureAllowed: () => boolean;
}
export const StaffContentNavigationContext = createContext<ContentNavigation | undefined>(
    undefined,
);
export function useContentEditorPage(initial: ContentEditorPage, secondary: ContentEditorPage) {
    const navigation = useContext(StaffContentNavigationContext);
    const [local, setLocal] = useState<ContentEditorPage>(initial);
    const requested = navigation?.route.type === 'list' ? undefined : navigation?.route.page;
    const page = requested === initial || requested === secondary ? requested : local;
    return {
        page,
        setPage: (next: ContentEditorPage) =>
            navigation ? navigation.changePage(next) : setLocal(next),
    };
}
export function useContentTitle(title: string | undefined) {
    const setTitle = useContext(StaffContentNavigationContext)?.setTitle;
    useEffect(() => {
        if (title) setTitle?.(title);
    }, [title, setTitle]);
}
export function useSavedContentRoute(id: string | undefined, clean: boolean) {
    const savedDraft = useContext(StaffContentNavigationContext)?.savedDraft;
    useEffect(() => {
        if (id && clean) savedDraft?.(id);
    }, [id, clean, savedDraft]);
}
