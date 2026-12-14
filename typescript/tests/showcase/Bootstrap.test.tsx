import { beforeEach, expect, it, vi } from 'vitest';
import { App } from '../../showcase/App.js';
const root = vi.hoisted(() => ({ render: vi.fn(), create: vi.fn() }));
vi.mock('react-dom/client', () => ({ createRoot: root.create }));
vi.mock('../../showcase/App.js', () => ({ App: () => null }));
beforeEach(() => {
    vi.resetModules();
    document.body.innerHTML = '';
    root.render.mockClear();
    root.create.mockReset().mockReturnValue({ render: root.render });
});
it('mounts the authored host exactly once in the document root', async () => {
    const element = document.createElement('div');
    element.id = 'root';
    document.body.append(element);
    await import('../../showcase/main.js');
    expect(root.create).toHaveBeenCalledExactlyOnceWith(element);
    expect(root.render).toHaveBeenCalledOnce();
    expect(root.render.mock.calls[0]?.[0]).toMatchObject({ type: App });
});
it('fails before creating a React root when the host element is absent', async () => {
    await expect(import('../../showcase/main.js')).rejects.toThrow(
        'learning playground root is missing',
    );
    expect(root.create).not.toHaveBeenCalled();
});
