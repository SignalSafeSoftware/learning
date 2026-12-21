import { useContext } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthoringHostContext } from '../../src/authoring/AuthoringHost.js';
import {
    StaffContentNavigationContext,
    type ContentNavigation,
} from '../../src/authoring/StaffContentNavigation.js';
import { Collections } from '../../showcase/Collections.js';

const fixture = vi.hoisted(() => ({
    dirty: false,
    allowed: false,
    withNavigation: true,
    target: '/lessons',
    replace: false,
    dispose: vi.fn(),
}));
vi.mock('../../showcase/contentClient.js', () => ({
    createContentClient: () => ({ dispose: fixture.dispose }),
}));
function Page({
    kind,
    onFailure,
}: Readonly<{ kind: string; onFailure: (error: unknown) => void }>) {
    const host = useContext(AuthoringHostContext);
    if (!host) throw new Error('Expected the real host provider');
    const navigation: ContentNavigation = {
        route: { type: 'list', kind: 'course' },
        setTitle: vi.fn(),
        changePage: vi.fn(),
        editRelease: vi.fn(),
        previewRelease: vi.fn(),
        savedDraft: vi.fn(),
        allowDeparture: vi.fn(),
        departureAllowed: () => fixture.allowed,
    };
    return (
        <>
            <output aria-label="Owned route">{host.location.pathname}</output>
            <output aria-label="Owned collection">{kind}</output>
            <output aria-label="Mapped href">{host.href?.('/lessons')}</output>
            <button
                onClick={() =>
                    host.navigate(fixture.target, fixture.replace ? { replace: true } : undefined)
                }
            >
                Navigate
            </button>
            <button onClick={() => onFailure(new Error('A rejected workflow'))}>
                Report failure
            </button>
            {host.renderLink('/lessons', 'Owned link')}
            <a href="#playground-main">Skip link</a>
            <a href="https://example.test">External link</a>
            <StaffContentNavigationContext.Provider
                value={fixture.withNavigation ? navigation : undefined}
            >
                {host.renderUnsavedChanges({
                    dirty: fixture.dirty,
                    message: 'Leave edited example?',
                })}
            </StaffContentNavigationContext.Provider>
        </>
    );
}
vi.mock('@signalsafe/learning-react/authoring/StaffContentLibrary', () => ({
    StaffContentLibrary: Page,
}));
vi.mock('@signalsafe/learning-react/authoring/OutcomesPage', () => ({
    OutcomesPage: (props: Readonly<{ onFailure: (error: unknown) => void }>) => (
        <Page {...props} kind="outcomes" />
    ),
}));
vi.mock('@signalsafe/learning-react/authoring/CategoriesPage', () => ({
    CategoriesPage: (props: Readonly<{ onFailure: (error: unknown) => void }>) => (
        <Page {...props} kind="categories" />
    ),
}));
vi.mock('@signalsafe/learning-react/pages/PagesPage', () => ({
    PagesPage: (props: Readonly<{ onFailure: (error: unknown) => void }>) => (
        <Page {...props} kind="pages" />
    ),
}));
let stopDefault: (event: Event) => void;
beforeEach(() => {
    fixture.dirty = false;
    fixture.allowed = false;
    fixture.withNavigation = true;
    fixture.target = '/lessons';
    fixture.replace = false;
    fixture.dispose.mockClear();
    window.history.replaceState(null, '', '#');
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    vi.spyOn(window.history, 'go').mockImplementation(() => {});
});
afterEach(() => {
    document.removeEventListener('click', stopDefault);
    vi.restoreAllMocks();
});
function mount() {
    const notice = vi.fn();
    const view = render(<Collections notice={notice} />);
    stopDefault = (event) => event.preventDefault();
    document.addEventListener('click', stopDefault);
    return { ...view, notice };
}
function route() {
    return screen.getByLabelText('Owned route').textContent;
}
function externalHash(hash: string, state: unknown = null) {
    act(() => {
        window.history.replaceState(state, '', hash);
        window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
}

it('maps valid sections, falls back unknown hashes, reports failures and disposes its sample session', () => {
    window.history.replaceState(null, '', '#/unrecognized');
    const view = mount();
    expect(route()).toBe('/courses');
    expect(screen.getByLabelText('Mapped href')).toHaveTextContent('#/lessons');
    for (const [hash, kind] of [
        ['#/lessons', 'lesson'],
        ['#/scenarios', 'scenario'],
        ['#/categories', 'categories'],
        ['#/outcomes', 'outcomes'],
        ['#/pages', 'pages'],
    ] as const) {
        externalHash(hash);
        expect(screen.getByLabelText('Owned collection')).toHaveTextContent(kind ?? '');
    }
    fireEvent.click(screen.getByRole('button', { name: 'Report failure' }));
    expect(view.notice).toHaveBeenCalledWith('Error: A rejected workflow');
    view.unmount();
    expect(fixture.dispose).toHaveBeenCalledOnce();
});

it('pushes/replaces owned navigation, ignores duplicate targets and lets document modifier/default actions through', () => {
    const changed = vi.fn();
    window.addEventListener('learning-route-change', changed);
    mount();
    fireEvent.click(screen.getByRole('link', { name: 'Owned link' }));
    expect(route()).toBe('/lessons');
    expect(window.history.state).toEqual({ learningPageIndex: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Navigate' }));
    expect(changed).toHaveBeenCalledTimes(1);
    fixture.target = '/scenarios';
    fixture.replace = true;
    fireEvent.click(screen.getByRole('button', { name: 'Navigate' }));
    expect(route()).toBe('/scenarios');
    expect(window.history.state).toEqual({ learningPageIndex: 1 });
    const clicks = [
        { button: 1 },
        { ctrlKey: true },
        { metaKey: true },
        { shiftKey: true },
        { altKey: true },
        {},
    ];
    for (const options of clicks)
        document.dispatchEvent(
            new MouseEvent('click', { bubbles: true, cancelable: true, ...options }),
        );
    const cancelled = new MouseEvent('click', { bubbles: true, cancelable: true });
    cancelled.preventDefault();
    document.dispatchEvent(cancelled);
    fireEvent.click(screen.getByRole('link', { name: 'Skip link' }));
    fireEvent.click(screen.getByRole('link', { name: 'External link' }));
    expect(route()).toBe('/scenarios');
    expect(changed).toHaveBeenCalledTimes(2);
    window.removeEventListener('learning-route-change', changed);
});

it('retains dirty sessions unless their owner allows departure or the user confirms', () => {
    fixture.dirty = true;
    const view = mount();
    fireEvent.click(screen.getByRole('button', { name: 'Navigate' }));
    expect(route()).toBe('/courses');
    expect(window.confirm).toHaveBeenCalledWith('Leave edited example?');
    const unload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);
    const reset = new Event('learning-reset', { cancelable: true });
    window.dispatchEvent(reset);
    expect(reset.defaultPrevented).toBe(true);
    fixture.allowed = true;
    fireEvent.click(screen.getByRole('button', { name: 'Navigate' }));
    expect(route()).toBe('/lessons');
    fixture.allowed = false;
    fixture.target = '/scenarios';
    vi.mocked(window.confirm).mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: 'Navigate' }));
    expect(route()).toBe('/scenarios');
    const allowedReset = new Event('learning-reset', { cancelable: true });
    window.dispatchEvent(allowedReset);
    expect(allowedReset.defaultPrevented).toBe(false);
    fixture.dirty = false;
    view.rerender(<Collections notice={view.notice} />);
    const cleanUnload = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(cleanUnload);
    expect(cleanUnload.defaultPrevented).toBe(false);
});

it('keeps tab changes inside one authoring session and denies unavailable navigation ownership', () => {
    window.history.replaceState({ learningPageIndex: 5 }, '', '#/lessons/releases/one/edit/slides');
    fixture.dirty = true;
    fixture.withNavigation = false;
    mount();
    fixture.target = '/lessons/releases/one/edit/properties';
    fireEvent.click(screen.getByRole('button', { name: 'Navigate' }));
    expect(route()).toBe(fixture.target);
    expect(window.confirm).not.toHaveBeenCalled();
    fixture.target = '/lessons/releases/two/edit/slides';
    fireEvent.click(screen.getByRole('button', { name: 'Navigate' }));
    expect(route()).not.toBe(fixture.target);
    expect(window.confirm).toHaveBeenCalledOnce();
});

it('restores rejected browser departures with and without a counted history state', () => {
    fixture.dirty = true;
    mount();
    externalHash('#/lessons', { learningPageIndex: 7 });
    expect(window.history.go).toHaveBeenCalledWith(-7);
    expect(route()).toBe('/courses');
    externalHash('#/lessons', null);
    expect(window.location.hash).toBe('#/courses');
    expect(route()).toBe('/courses');
    expect(window.history.state).toEqual({ learningPageIndex: 1 });
    externalHash('#/courses', { learningPageIndex: 3 });
    expect(window.history.state).toEqual({ learningPageIndex: 3 });
    externalHash('#/courses', null);
    expect(window.history.state).toEqual({ learningPageIndex: 4 });
    vi.mocked(window.confirm).mockReturnValue(true);
    externalHash('#/lessons', { learningPageIndex: 9 });
    expect(route()).toBe('/lessons');
    expect(window.history.state).toEqual({ learningPageIndex: 9 });
    externalHash('#/categories', null);
    expect(route()).toBe('/categories');
    expect(window.history.state).toEqual({ learningPageIndex: 10 });
});
