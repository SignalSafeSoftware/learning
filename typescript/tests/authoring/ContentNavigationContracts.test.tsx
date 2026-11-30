import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
    StaffContentNavigationContext,
    useContentEditorPage,
    useContentTitle,
    useSavedContentRoute,
    type ContentNavigation,
} from '../../src/authoring/StaffContentNavigation.js';
function navigation(): ContentNavigation {
    return {
        route: { type: 'list', kind: 'scenario' },
        setTitle: vi.fn(),
        changePage: vi.fn(),
        editRelease: vi.fn(),
        previewRelease: vi.fn(),
        savedDraft: vi.fn(),
        allowDeparture: vi.fn(),
        departureAllowed: () => false,
    };
}
it('delegates valid editor tabs but retains local fallback for a collection or unsupported page', () => {
    const nav = navigation();
    const wrapper = ({ children }: { children: ReactNode }) => (
        <StaffContentNavigationContext.Provider value={nav}>
            {children}
        </StaffContentNavigationContext.Provider>
    );
    const hook = renderHook(() => useContentEditorPage('properties', 'graph'), { wrapper });
    expect(hook.result.current.page).toBe('properties');
    act(() => hook.result.current.setPage('graph'));
    expect(nav.changePage).toHaveBeenCalledWith('graph');
    expect(hook.result.current.page).toBe('properties');
    nav.route = { type: 'new', kind: 'scenario', page: 'graph' };
    hook.rerender();
    expect(hook.result.current.page).toBe('graph');
    nav.route = { type: 'new', kind: 'scenario', page: 'properties' };
    hook.rerender();
    expect(hook.result.current.page).toBe('properties');
    nav.route = { type: 'new', kind: 'scenario', page: 'simulator' };
    hook.rerender();
    expect(hook.result.current.page).toBe('properties');
});
it('supports a standalone editor without navigation context', () => {
    const hook = renderHook(() => useContentEditorPage('properties', 'graph'));
    act(() => hook.result.current.setPage('graph'));
    expect(hook.result.current.page).toBe('graph');
});
it('publishes only present titles and clean retained draft identities to the host', () => {
    const nav = navigation();
    const wrapper = ({ children }: { children: ReactNode }) => (
        <StaffContentNavigationContext.Provider value={nav}>
            {children}
        </StaffContentNavigationContext.Provider>
    );
    const initial: { title: string | undefined; id: string | undefined; clean: boolean } = {
        title: undefined,
        id: undefined,
        clean: false,
    };
    const hook = renderHook(
        ({
            title,
            id,
            clean,
        }: {
            title: string | undefined;
            id: string | undefined;
            clean: boolean;
        }) => {
            useContentTitle(title);
            useSavedContentRoute(id, clean);
        },
        { wrapper, initialProps: initial },
    );
    expect(nav.setTitle).not.toHaveBeenCalled();
    expect(nav.savedDraft).not.toHaveBeenCalled();
    hook.rerender({ title: 'Working title', id: 'retained', clean: false });
    expect(nav.setTitle).toHaveBeenCalledWith('Working title');
    expect(nav.savedDraft).not.toHaveBeenCalled();
    hook.rerender({ title: 'Working title', id: 'retained', clean: true });
    expect(nav.savedDraft).toHaveBeenCalledWith('retained');
});
