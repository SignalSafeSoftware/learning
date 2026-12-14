import { useContext } from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { StaffDetailBreadcrumbContext } from '../../src/authoring/StaffDetailBreadcrumb.js';
import { App } from '../../showcase/App.js';

const sample = vi.hoisted(() => ({
    ready: true,
    error: '',
    mounts: 0,
    disconnect: vi.fn(),
    onBack: vi.fn(),
}));
vi.mock('../../showcase/useShowcaseTheme.js', () => ({
    useShowcaseTheme: () => ({
        site: {},
        colorScheme: 'light',
        ready: sample.ready,
        error: sample.error,
    }),
}));
vi.mock('@signalsafe/data-table/TableThemeProvider', () => ({
    TableThemeProvider: ({ children }: Readonly<{ children: React.ReactNode }>) => children,
}));
vi.mock('../../showcase/Collections.js', () => ({
    collections: ['courses', 'lessons', 'scenarios', 'categories', 'outcomes'],
    Collections: ({ notice }: Readonly<{ notice: (message: string) => void }>) => {
        const breadcrumb = useContext(StaffDetailBreadcrumbContext);
        sample.mounts += 1;
        return (
            <>
                <button onClick={() => notice('A workflow notice')}>Notify host</button>
                <button
                    onClick={() =>
                        breadcrumb?.({
                            label: 'Selected lesson',
                            path: '/lessons/releases/item',
                            onBack: sample.onBack,
                        })
                    }
                >
                    Detail
                </button>
                <button
                    onClick={() =>
                        breadcrumb?.({
                            label: 'Selected lesson',
                            path: '/lessons/releases/item',
                            view: 'Properties',
                            onBack: sample.onBack,
                        })
                    }
                >
                    Detailed view
                </button>
                <button onClick={() => breadcrumb?.(undefined)}>Clear detail</button>
            </>
        );
    },
}));

beforeEach(() => {
    sample.ready = true;
    sample.error = '';
    sample.mounts = 0;
    sample.disconnect.mockClear();
    sample.onBack.mockClear();
    window.history.replaceState(null, '', '#/courses');
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe = vi.fn();
            disconnect = sample.disconnect;
        },
    );
});

it('waits for the theme and disconnects layout measurement after the mounted workspace ends', () => {
    sample.ready = false;
    const view = render(<App />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading workspace theme');
    expect(sample.mounts).toBe(0);
    sample.ready = true;
    sample.error = 'Theme load failed';
    view.rerender(<App />);
    expect(screen.getByRole('alert')).toHaveTextContent('Theme load failed');
    expect(screen.getByRole('main').closest('.workspace-shell')?.getAttribute('style')).toContain(
        '--workspace-header-height',
    );
    view.unmount();
    expect(sample.disconnect).toHaveBeenCalledOnce();
});

it('owns sidebar/menu navigation, fallback routes and accessible content focus', () => {
    window.history.replaceState(null, '', '#/unknown');
    render(<App />);
    expect(screen.getByRole('link', { name: 'Courses' })).toHaveAttribute('aria-current', 'page');
    fireEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }));
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    expect(screen.getByRole('button', { name: 'Close menu' })).toHaveAttribute(
        'aria-expanded',
        'true',
    );
    act(() => {
        window.history.replaceState(null, '', '#/lessons');
        window.dispatchEvent(new Event('learning-route-change'));
    });
    expect(screen.getByRole('button', { name: 'Open menu' })).toHaveAttribute(
        'aria-expanded',
        'false',
    );
    fireEvent.click(screen.getByRole('link', { name: 'Skip to content' }));
    expect(screen.getByRole('main')).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Notify host' }));
    expect(screen.getByRole('status', { name: 'Sample workspace status' })).toHaveTextContent(
        'A workflow notice',
    );
});

it('keeps explicit detail/back ownership and resets only after departure approval', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Detail' }));
    const breadcrumb = within(screen.getByRole('navigation', { name: 'Breadcrumb' }));
    expect(breadcrumb.getByText('Selected lesson')).toHaveAttribute('aria-current', 'page');
    fireEvent.click(breadcrumb.getByRole('link', { name: 'Courses' }));
    expect(sample.onBack).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Detailed view' }));
    expect(breadcrumb.getByText('Properties')).toHaveAttribute('aria-current', 'page');
    expect(breadcrumb.getByText('Selected lesson')).not.toHaveAttribute('aria-current');
    const prevent = (event: Event) => event.preventDefault();
    window.addEventListener('learning-reset', prevent);
    fireEvent.click(screen.getByRole('button', { name: 'Reset examples' }));
    expect(screen.getByRole('status', { name: 'Sample workspace status' })).not.toHaveTextContent(
        'All sample data has been reset',
    );
    window.removeEventListener('learning-reset', prevent);
    fireEvent.click(screen.getByRole('button', { name: 'Clear detail' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reset examples' }));
    expect(screen.getByRole('status', { name: 'Sample workspace status' })).toHaveTextContent(
        'All sample data has been reset',
    );
    expect(window.location.hash).toBe('#/courses');
});

it('removes surrounding status and project footer on either scenario editor page', () => {
    window.history.replaceState(null, '', '#/scenarios/releases/item/edit/graph');
    render(<App />);
    expect(
        screen.queryByRole('status', { name: 'Sample workspace status' }),
    ).not.toBeInTheDocument();
    expect(screen.queryAllByRole('navigation', { name: 'Project links' })).toHaveLength(0);
    act(() => {
        window.history.replaceState(null, '', '#/scenarios/releases/item/edit/properties');
        window.dispatchEvent(new Event('learning-route-change'));
    });
    expect(
        screen.queryByRole('status', { name: 'Sample workspace status' }),
    ).not.toBeInTheDocument();
    act(() => {
        window.history.replaceState(null, '', '#/scenarios');
        window.dispatchEvent(new Event('learning-route-change'));
    });
    expect(screen.getByRole('status', { name: 'Sample workspace status' })).toBeVisible();
});
