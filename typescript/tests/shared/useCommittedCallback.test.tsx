import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useCommittedCallback } from '@signalsafe/platform-react/useCommittedCallback';

it('retains event identity while invoking the latest committed callback and arguments', () => {
    const first = vi.fn((value: number) => value + 1);
    const second = vi.fn((value: number) => value + 2);
    const { result, rerender } = renderHook(({ callback }) => useCommittedCallback(callback), {
        initialProps: { callback: first },
    });
    const event = result.current;
    expect(event(4)).toBe(5);
    rerender({ callback: second });
    expect(result.current).toBe(event);
    act(() => {
        expect(event(4)).toBe(6);
    });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledWith(4);
});
