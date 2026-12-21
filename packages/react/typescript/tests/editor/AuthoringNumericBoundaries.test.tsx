import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    AuthoringNumberField,
    AuthoringNumbers,
    atPath,
    replacePath,
} from '@signalsafe/content-editor-react/NumericDraftField';
import { projectAuthoringNumbers } from '../../src/lessons/editor/authoringNumbers.js';

afterEach(cleanup);
describe('numeric draft boundaries', () => {
    it('retains immutable object/array replacement and ignores paths through primitive values', () => {
        const source = { rows: [{ value: 1 }, { value: 2 }] };
        expect(replacePath(source, [], false)).toBe(false);
        expect(replacePath(source, ['rows', 0, 'value'], 3)).toEqual({
            rows: [{ value: 3 }, { value: 2 }],
        });
        expect(source.rows[0]?.value).toBe(1);
        expect(replacePath(1, ['missing'], 3)).toBe(1);
        expect(atPath([{ value: 1 }], ['0'])).toBeUndefined();
    });
    it('drops pending values when their identified slide or property was removed', () => {
        const draft = {
            lesson: {
                slides: [
                    { id: 'removed', durationMs: '' },
                    { id: 'retained', durationMs: '-' },
                ],
            },
        };
        const projection = projectAuthoringNumbers(draft);
        const next = { lesson: { slides: [{ id: 'retained', durationMs: 16000 }] } };
        expect(projection.preserve(next)).toEqual({
            lesson: { slides: [{ id: 'retained', durationMs: '-' }] },
        });
        expect(projection.preserve({ lesson: {} })).toEqual({ lesson: {} });
        expect(projection.preserve({ lesson: { slides: [null] } })).toEqual({
            lesson: { slides: [null] },
        });
        expect(projection.preserve({ lesson: { slides: [{ id: 'removed' }] } })).toEqual({
            lesson: { slides: [{ id: 'removed' }] },
        });
    });
    it('uses positional identity only for anonymous rows and preserves nonnumeric metadata', () => {
        const draft = {
            lesson: { slides: [{ durationMs: '' }, { durationMs: 'invalid' }] },
            other: { durationMs: 7 },
        };
        const projection = projectAuthoringNumbers(draft);
        expect(projection.preserve({ lesson: { slides: [{ durationMs: 16000 }] } })).toEqual({
            lesson: { slides: [{ durationMs: '' }] },
        });
        expect(atPath(projection.projected, ['other', 'durationMs'])).toBe(7);
        const canvas = {
            content: {
                slide: {
                    content: [
                        { props: { id: 'column', width: '' } },
                        { props: { id: 'other', width: 2 } },
                    ],
                },
            },
        };
        const canvasProjection = projectAuthoringNumbers(canvas);
        expect(
            canvasProjection.preserve({
                content: {
                    slide: {
                        content: [
                            { props: { id: 'other', width: 2 } },
                            { props: { id: 'column', width: 6 } },
                        ],
                    },
                },
            }),
        ).toEqual({
            content: {
                slide: {
                    content: [
                        { props: { id: 'other', width: 2 } },
                        { props: { id: 'column', width: '' } },
                    ],
                },
            },
        });
    });
    it.each([NaN, Infinity, -1, 121, 0.25])(
        'projects invalid integer input %s without changing its raw draft',
        (raw) => {
            const draft = { lesson: { slides: [{ durationMs: raw }] } };
            const projection = projectAuthoringNumbers(draft);
            expect(atPath(projection.projected, ['lesson', 'slides', 0, 'durationMs'])).toBe(16000);
            expect(
                atPath(projection.preserve(projection.projected), [
                    'lesson',
                    'slides',
                    0,
                    'durationMs',
                ]),
            ).toBe(raw);
        },
    );
});
describe('numeric field editing', () => {
    it('sends only valid standalone values and retains an explicit validation message', () => {
        const change = vi.fn();
        const view = render(
            <AuthoringNumberField
                path={['amount']}
                label="Amount"
                value={2}
                onChange={change}
                min={1}
                max={3}
            />,
        );
        const input = screen.getByRole('spinbutton', { name: 'Amount' });
        fireEvent.change(input, { target: { value: '' } });
        fireEvent.change(input, { target: { value: '0' } });
        fireEvent.change(input, { target: { value: '4' } });
        fireEvent.change(input, { target: { value: '1.5' } });
        expect(change).not.toHaveBeenCalled();
        fireEvent.change(input, { target: { value: '3' } });
        expect(change).toHaveBeenCalledWith(3);
        view.rerender(
            <AuthoringNumberField
                path={['amount']}
                label="Amount"
                value={2}
                onChange={change}
                min={1}
                max={3}
                error="Server constraint"
            />,
        );
        expect(screen.getByRole('alert')).toHaveTextContent('Server constraint');
    });
    it.each([null, '', 'invalid', -1, 4, 1.5])('describes invalid retained raw value %j', (raw) => {
        const change = vi.fn();
        render(
            <AuthoringNumbers.Provider value={{ value: { amount: raw }, change }}>
                <AuthoringNumberField
                    path={['amount']}
                    label="Amount"
                    value={2}
                    onChange={vi.fn()}
                    min={1}
                    max={3}
                />
            </AuthoringNumbers.Provider>,
        );
        expect(screen.getByRole('spinbutton', { name: 'Amount' })).toHaveAttribute(
            'aria-invalid',
            'true',
        );
        expect(screen.getByRole('alert')).toHaveTextContent('Enter a whole number from 1 to 3.');
        fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '2' } });
        expect(change).toHaveBeenCalledWith(['amount'], 2);
    });
    it('keeps invalid context text and rounds scaled fractional inputs to thousandths', () => {
        const change = vi.fn();
        render(
            <AuthoringNumbers.Provider value={{ value: { amount: 1500 }, change }}>
                <AuthoringNumberField
                    path={['amount']}
                    label="Seconds"
                    value={1000}
                    onChange={vi.fn()}
                    min={0}
                    max={3}
                    step={0.01}
                    scale={1000}
                />
            </AuthoringNumbers.Provider>,
        );
        const input = screen.getByRole('spinbutton', { name: 'Seconds' });
        expect(input).toHaveValue(1.5);
        fireEvent.change(input, { target: { value: '1.234567' } });
        expect(change).toHaveBeenCalledWith(['amount'], 1234.567);
        fireEvent.change(input, { target: { value: '' } });
        expect(change).toHaveBeenCalledWith(['amount'], '');
    });
    it('uses fractional guidance when decimal input is permitted', () => {
        render(
            <AuthoringNumberField
                path={[]}
                label="Ratio"
                value={4}
                onChange={vi.fn()}
                min={0}
                max={3}
                step={0.1}
            />,
        );
        expect(screen.getByRole('alert')).toHaveTextContent('Enter a number from 0 to 3.');
    });
});
