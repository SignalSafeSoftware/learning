import type { ComponentProps } from 'react';
import type { NativePagedTable } from '@signalsafe/platform-react/NativePagedTable';
import { render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
    SimulatorPagesPicker,
    type SimulatorLibraryPage,
} from '../../src/simulators/SimulatorPagesPicker.js';
const boundary = vi.hoisted(() => ({ parse: (value: unknown): unknown => value }));
vi.mock('@signalsafe/platform-react/NativePagedTable', () => ({
    NativePagedTable: (props: ComponentProps<typeof NativePagedTable<SimulatorLibraryPage>>) => {
        boundary.parse = props.parseRow;
        return <p>Page cache decoder</p>;
    },
}));
const item = {
    id: 'one',
    key: 'one',
    name: 'Example',
    url: 'https://example.test/page',
    content: 'Example',
};
it('registers a strict cached catalogue row decoder with the shared table', () => {
    render(
        <SimulatorPagesPicker
            open
            onClose={vi.fn()}
            api={{ pages: vi.fn(), pinPage: vi.fn() }}
            document={{}}
            disabled={false}
            onChange={vi.fn()}
        />,
    );
    expect(boundary.parse(item)).toEqual(item);
    for (const row of [
        null,
        {},
        { ...item, id: 1 },
        { ...item, key: 1 },
        { ...item, name: 1 },
        { ...item, url: 1 },
        { ...item, content: 1 },
    ]) {
        expect(() => boundary.parse(row)).toThrow('Invalid Page library row.');
    }
});
