import { act, fireEvent, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { stylesheet, useShowcaseTheme } from '../../showcase/useShowcaseTheme.js';

afterEach(() => {
    document.head
        .querySelectorAll('[data-workspace-theme], [data-theme-fixture]')
        .forEach((node) => node.remove());
    document.documentElement.removeAttribute('data-bs-theme');
    document.documentElement.style.colorScheme = '';
});
function link() {
    const element = document.head.querySelector('link[data-workspace-theme]');
    if (!(element instanceof HTMLLinkElement)) throw new Error('Expected a real theme link');
    return element;
}
it('selects the bundled stylesheet by exact theme suffix and fails closed on missing assets', () => {
    expect(stylesheet('Bootstrap')).toContain('bootstrap');
    expect(
        stylesheet('Sandstone', {
            '/other/bootstrap.min.css': '/other.css',
            '/sandstone/bootstrap.min.css': '/sandstone.css',
        }),
    ).toBe('/sandstone.css');
    expect(() => stylesheet('Sandstone', {})).toThrow('Missing bundled workspace theme: Sandstone');
    expect(() => stylesheet('Sandstone', { '/sandstone/bootstrap.min.css': '' })).toThrow(
        'Missing bundled workspace theme',
    );
});
it('loads the selected theme before readiness, replaces only successful assets and removes resources on unmount', () => {
    const style = document.createElement('style');
    style.dataset.themeFixture = '';
    document.head.append(style);
    const { result, unmount } = renderHook(useShowcaseTheme);
    const sandstone = link();
    expect(sandstone.dataset.workspaceTheme).toBe('Sandstone');
    expect(sandstone.nextElementSibling).toBe(style);
    expect(result.current.ready).toBe(false);
    act(() => fireEvent.load(sandstone));
    expect(result.current.ready).toBe(true);
    expect(result.current.error).toBe('');
    act(() => result.current.site.onThemeChange?.('invalid-theme'));
    expect(link()).toBe(sandstone);
    act(() => result.current.site.onThemeChange?.('Bootstrap'));
    const bootstrap = document.head.querySelector('link[data-workspace-theme="Bootstrap"]');
    if (!(bootstrap instanceof HTMLLinkElement))
        throw new Error('Expected the requested Bootstrap theme');
    expect(sandstone).toBeInTheDocument();
    act(() => fireEvent.load(bootstrap));
    expect(sandstone).not.toBeInTheDocument();
    act(() => result.current.site.onModeChange?.('dark'));
    expect(document.documentElement).toHaveAttribute('data-bs-theme', 'dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    unmount();
    expect(bootstrap).not.toBeInTheDocument();
    expect(document.documentElement).not.toHaveAttribute('data-bs-theme');
    expect(document.documentElement.style.colorScheme).toBe('');
});
it('keeps the previous successful asset on load error, releases pending links and restores saved host appearance', () => {
    document.documentElement.setAttribute('data-bs-theme', 'host-theme');
    document.documentElement.style.colorScheme = 'light dark';
    const { result, unmount } = renderHook(useShowcaseTheme);
    const initial = link();
    act(() => fireEvent.load(initial));
    act(() => result.current.site.onThemeChange?.('Darkly'));
    const pending = document.head.querySelector('link[data-workspace-theme="Darkly"]');
    if (!(pending instanceof HTMLLinkElement)) throw new Error('Expected the pending Darkly theme');
    act(() => fireEvent.error(pending));
    expect(result.current.ready).toBe(true);
    expect(result.current.error).toContain('could not be loaded');
    expect(pending).not.toBeInTheDocument();
    expect(initial).toBeInTheDocument();
    act(() => result.current.site.onThemeChange?.('Sandstone'));
    const links = document.head.querySelectorAll('link[data-workspace-theme="Sandstone"]');
    expect(links).toHaveLength(2);
    unmount();
    expect(links[0]).not.toBeInTheDocument();
    expect(links[1]).not.toBeInTheDocument();
    expect(pending.onload).toBeNull();
    expect(pending.onerror).toBeNull();
    expect(document.documentElement).toHaveAttribute('data-bs-theme', 'host-theme');
    expect(document.documentElement.style.colorScheme).toBe('light dark');
});
it('cleans a never-loaded asset without making it active', () => {
    const { unmount } = renderHook(useShowcaseTheme);
    const pending = link();
    unmount();
    expect(pending).not.toBeInTheDocument();
    expect(pending.onload).toBeNull();
    expect(pending.onerror).toBeNull();
});
