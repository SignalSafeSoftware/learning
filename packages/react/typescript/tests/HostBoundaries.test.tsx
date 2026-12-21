import { act, renderHook } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import {
    AuthoringHostContext,
    useAuthoringHost,
    type AuthoringHost,
} from '../src/authoring/AuthoringHost.js';
import {
    LearningHostContext,
    useLearningHost,
    type LearningHost,
} from '../src/delivery/LearningHost.js';
import {
    LearningAppearanceContext,
    useLearningAppearance,
} from '../src/authoring/LearningAppearance.js';
import {
    StaffContentNavigationContext,
    useContentEditorPage,
    useContentTitle,
    useSavedContentRoute,
    type ContentNavigation,
} from '../src/authoring/StaffContentNavigation.js';
import { isAbortedRequest, isStaffConflict } from '../src/authoring/requestErrors.js';
import { ContentHttpError } from '../src/authoring/client.js';
function AuthoringConsumer() {
    const host = useAuthoringHost();
    return <span>{host.location.pathname}</span>;
}
function DeliveryConsumer() {
    return <>{useLearningHost().renderAssignmentsLink()}</>;
}
const authoring: AuthoringHost = {
    location: { pathname: '/courses', search: '', hash: '' },
    navigate: vi.fn(),
    renderLink: (_path, children) => children,
    renderUnsavedChanges: () => null,
};
const delivery: LearningHost = {
    errors: {
        create: (status, code, message) => Object.assign(new Error(message), { status, code }),
        isHttpError: (error): error is Error & { status: number; code: string } =>
            error instanceof Error && 'status' in error && 'code' in error,
    },
    renderAssignmentsLink: () => 'Assignments',
    renderCourseEvidence: () => null,
    renderLessonHistory: () => null,
    renderAssignmentAttestation: () => null,
    renderAttemptDecisions: () => null,
};
it('requires explicit authoring/delivery capabilities and uses the supplied provider identities', () => {
    expect(() => renderToStaticMarkup(<AuthoringConsumer />)).toThrow(
        'AuthoringHostContext provider',
    );
    expect(() => renderToStaticMarkup(<DeliveryConsumer />)).toThrow(
        'LearningHostContext provider',
    );
    expect(
        renderToStaticMarkup(
            <AuthoringHostContext.Provider value={authoring}>
                <AuthoringConsumer />
            </AuthoringHostContext.Provider>,
        ),
    ).toContain('/courses');
    expect(
        renderToStaticMarkup(
            <LearningHostContext.Provider value={delivery}>
                <DeliveryConsumer />
            </LearningHostContext.Provider>,
        ),
    ).toBe('Assignments');
});
it('keeps appearance in the host context with the shared light default', () => {
    expect(renderHook(useLearningAppearance).result.current.colorScheme).toBe('light');
    const wrapper = ({ children }: { children: ReactNode }) => (
        <LearningAppearanceContext.Provider value={{ colorScheme: 'dark' }}>
            {children}
        </LearningAppearanceContext.Provider>
    );
    expect(renderHook(useLearningAppearance, { wrapper }).result.current.colorScheme).toBe('dark');
});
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
it('uses local editor pages when no browser navigation is supplied', () => {
    const view = renderHook(() => useContentEditorPage('properties', 'graph'));
    expect(view.result.current.page).toBe('properties');
    act(() => view.result.current.setPage('graph'));
    expect(view.result.current.page).toBe('graph');
});
it('delegates navigation, titles and only clean durable draft identities to the host', () => {
    const host = navigation();
    const wrapper = ({ children }: { children: ReactNode }) => (
        <StaffContentNavigationContext.Provider value={host}>
            {children}
        </StaffContentNavigationContext.Provider>
    );
    const initialProps: { title: string | undefined; clean: boolean } = {
        title: undefined,
        clean: false,
    };
    const view = renderHook(
        ({ title, clean }: { title: string | undefined; clean: boolean }) => {
            useContentTitle(title);
            useSavedContentRoute('draft-id', clean);
            return useContentEditorPage('properties', 'graph');
        },
        { wrapper, initialProps },
    );
    expect(host.setTitle).not.toHaveBeenCalled();
    expect(host.savedDraft).not.toHaveBeenCalled();
    act(() => view.result.current.setPage('graph'));
    expect(host.changePage).toHaveBeenCalledWith('graph');
    view.rerender({ title: 'Reviewed course', clean: true });
    expect(host.setTitle).toHaveBeenCalledWith('Reviewed course');
    expect(host.savedDraft).toHaveBeenCalledWith('draft-id');
});
it('keeps cancellation separate from deliberate content conflicts', () => {
    expect(isAbortedRequest(new DOMException('Cancelled', 'AbortError'))).toBe(true);
    expect(isAbortedRequest(new DOMException('Other', 'NetworkError'))).toBe(false);
    expect(isAbortedRequest(new Error('AbortError'))).toBe(false);
    expect(isStaffConflict(new ContentHttpError(409, 'conflict', 'Review changed'))).toBe(true);
    expect(isStaffConflict(new ContentHttpError(403, 'forbidden', 'Denied'))).toBe(false);
    expect(isStaffConflict(new Error('Conflict'))).toBe(false);
});
