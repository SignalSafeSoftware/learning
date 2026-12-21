import { requiredFixture } from './requiredFixture.js';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
    CustomTemplateMenu,
    CUSTOM_TEMPLATE_KEY,
    instantiateCustomTemplate,
    readCustomTemplates,
    type CustomSlideTemplate,
} from '../../src/lessons/editor/CustomTemplateMenu.js';
import { createSlideDocument } from '../../src/lessons/editor/slideDocument.js';

function template(name = 'Saved'): CustomSlideTemplate {
    const document = createSlideDocument(),
        slide = document.lesson.slides[0];
    if (!slide) throw new Error('Missing slide');
    return {
        id: crypto.randomUUID(),
        name,
        slide,
        content: requiredFixture(document.content[slide.id], 'template slide content'),
    };
}
function menu(saved = template(), full = false) {
    const insert = vi.fn();
    const view = render(
        <CustomTemplateMenu
            slide={saved.slide}
            content={saved.content}
            full={full}
            onInsert={insert}
        />,
    );
    return { ...view, insert };
}
function open() {
    fireEvent.click(screen.getByRole('button', { name: 'Save current slide as template…' }));
}
function save(name: string) {
    fireEvent.change(screen.getByLabelText('Template name'), { target: { value: name } });
    fireEvent.click(screen.getByRole('button', { name: 'Save template' }));
}
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    localStorage.removeItem(CUSTOM_TEMPLATE_KEY);
});
it('retains unreadable storage, refreshes only matching storage events, and respects the host’s full-slide limit', () => {
    localStorage.setItem(CUSTOM_TEMPLATE_KEY, 'broken JSON');
    const saved = template();
    const view = menu(saved, true);
    open();
    expect(screen.getByRole('alert')).toHaveTextContent('Existing browser data has been kept');
    expect(localStorage.getItem(CUSTOM_TEMPLATE_KEY)).toBe('broken JSON');
    localStorage.setItem(CUSTOM_TEMPLATE_KEY, JSON.stringify({ version: 1, templates: [saved] }));
    act(() => window.dispatchEvent(new StorageEvent('storage', { key: 'unrelated' })));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    act(() => window.dispatchEvent(new StorageEvent('storage', { key: CUSTOM_TEMPLATE_KEY })));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: saved.name })).toHaveAttribute(
        'aria-disabled',
        'true',
    );
    fireEvent.click(screen.getByRole('button', { name: saved.name }));
    expect(view.insert).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    view.rerender(
        <CustomTemplateMenu
            slide={saved.slide}
            content={saved.content}
            full={false}
            onInsert={view.insert}
        />,
    );
    fireEvent.click(screen.getByRole('button', { name: saved.name }));
    expect(view.insert).toHaveBeenCalledWith(saved);
});
it('rechecks the shared library before saving, rejects duplicate names, and stores a fresh reusable template', async () => {
    const saved = template('Existing');
    localStorage.setItem(CUSTOM_TEMPLATE_KEY, JSON.stringify({ version: 1, templates: [saved] }));
    menu();
    open();
    save('  existing  ');
    expect(screen.getByRole('alert')).toHaveTextContent('already exists');
    fireEvent.change(screen.getByLabelText('Template name'), { target: { value: '' } });
    expect(screen.getByRole('button', { name: 'Save template' })).toBeDisabled();
    save('New template');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const library = readCustomTemplates(localStorage.getItem(CUSTOM_TEMPLATE_KEY));
    expect(library.map((item) => item.name)).toEqual(['Existing', 'New template']);
    expect(library[1]?.slide.events).toEqual([]);
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});
it('rejects timing/relationship-invalid templates and a library that already has twenty templates', () => {
    const invalid = template();
    const first = invalid.content.content[0];
    if (!first) throw new Error('Missing component');
    first.props.parentId = 'missing-owner';
    expect(() => instantiateCustomTemplate(invalid)).toThrow('Saved template content is invalid');
    expect(() => readCustomTemplates(JSON.stringify({ version: 1, templates: [invalid] }))).toThrow(
        'Saved template content is invalid',
    );
    const view = menu(invalid);
    open();
    save('Invalid relationships');
    expect(screen.getByRole('alert')).toHaveTextContent('Correct this slide’s timing and content');
    view.unmount();
    const current = Array.from({ length: 20 }, (_, index) => template('Template ' + index));
    localStorage.setItem(CUSTOM_TEMPLATE_KEY, JSON.stringify({ version: 1, templates: current }));
    menu();
    open();
    save('Twenty-first');
    expect(screen.getByRole('alert')).toHaveTextContent('already has 20');
    expect(readCustomTemplates(localStorage.getItem(CUSTOM_TEMPLATE_KEY))).toHaveLength(20);
});
it('reports browser write failures without changing the current lesson or hiding the save dialog', () => {
    const saved = template(),
        original = structuredClone(saved);
    menu(saved);
    open();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    save('Cannot persist');
    expect(screen.getByRole('alert')).toHaveTextContent(
        'Browser storage may be unavailable or full',
    );
    expect(saved).toEqual(original);
});
it('rejects oversized libraries before parsing and refuses a save that would exceed the combined limit', () => {
    expect(() => readCustomTemplates('x'.repeat(2_000_001))).toThrow('too large');
    function largeTemplate(name: string) {
        const saved = template(name);
        saved.slide.body = '\n'.repeat(32_000);
        saved.slide.note = '\n'.repeat(32_000);
        saved.content.content = [];
        return saved;
    }
    // Real valid slide metadata reaches the wire-size boundary without repeatedly
    // exercising unrelated structural text-block schema validation.
    const stored = Array.from({ length: 15 }, (_, index) =>
        largeTemplate('Existing large ' + index),
    );
    const raw = JSON.stringify({ version: 1, templates: stored });
    const incoming = largeTemplate('Incoming');
    expect(raw.length).toBeLessThan(2_000_000);
    expect(JSON.stringify({ version: 1, templates: [...stored, incoming] }).length).toBeGreaterThan(
        2_000_000,
    );
    localStorage.setItem(CUSTOM_TEMPLATE_KEY, raw);
    menu(incoming);
    open();
    save('Second large');
    expect(screen.getByRole('alert')).toHaveTextContent('template library is full');
    expect(localStorage.getItem(CUSTOM_TEMPLATE_KEY)).toBe(raw);
    expect(readCustomTemplates(localStorage.getItem(CUSTOM_TEMPLATE_KEY))).toHaveLength(15);
});
