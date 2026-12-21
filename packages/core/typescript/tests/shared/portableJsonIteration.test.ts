import { expect, it } from 'vitest';
import { portableTemplateJson } from '../../src/content/portableJson.js';

it.each([
    { name: 'plain object', create: () => ({}) },
    {
        name: 'null-prototype object',
        create: () => {
            const value = {};
            Object.setPrototypeOf(value, null);
            return value;
        },
    },
    { name: 'array', create: () => [] },
])('rejects a nonenumerable own prototype key on a $name without reading it', ({ create }) => {
    const value = create();
    let reads = 0;
    Object.defineProperty(value, '__proto__', {
        enumerable: false,
        get() {
            reads++;
            return null;
        },
    });

    expect(portableTemplateJson(value)).toBe(false);
    expect(reads).toBe(0);
});

it('accepts ordinary own property names and inherited Object prototype properties', () => {
    expect(portableTemplateJson({ constructor: 'authored value', toString: 'authored text' })).toBe(
        true,
    );
    expect(portableTemplateJson({})).toBe(true);
});

it('acquires an inherited iterator once with its array receiver and visits descendants before siblings', () => {
    const events: string[] = [];
    const values: unknown[] = [
        {
            get nested() {
                events.push('nested');
                return null;
            },
        },
        null,
    ];
    const prototype: object = Object.create(Array.prototype);
    Reflect.defineProperty(prototype, 'values', {
        value: () => {
            throw new Error('The input values method must not be called');
        },
    });
    Reflect.defineProperty(prototype, Symbol.iterator, {
        get(this: unknown[]) {
            expect(this).toBe(values);
            events.push('acquire');
            return function (this: unknown[], ...arguments_: unknown[]): Iterator<unknown> {
                expect(this).toBe(values);
                expect(arguments_).toEqual([]);
                events.push('invoke');
                let index = 0;
                return {
                    next() {
                        events.push(`next ${index}`);
                        return index < values.length
                            ? { done: false, value: values[index++] }
                            : { done: true, value: undefined };
                    },
                };
            };
        },
    });
    Object.setPrototypeOf(values, prototype);

    expect(portableTemplateJson(values)).toBe(true);
    expect(events).toEqual(['acquire', 'invoke', 'next 0', 'nested', 'next 1', 'next 2']);
});

it('stops at the first invalid value without reading later array elements', () => {
    let reads = 0;
    const values: unknown[] = [undefined];
    Object.defineProperty(values, '1', {
        get() {
            reads++;
            throw new Error('A rejected array must not be read eagerly');
        },
    });

    expect(portableTemplateJson(values)).toBe(false);
    expect(reads).toBe(0);
});

it('retains live array iteration when an element getter appends an invalid value', () => {
    const values: unknown[] = [null];
    let reads = 0;
    Object.defineProperty(values, '0', {
        get() {
            reads++;
            values.push(undefined);
            return null;
        },
    });

    expect(portableTemplateJson(values)).toBe(false);
    expect(reads).toBe(1);
    expect(values).toHaveLength(2);
});

it.each(['acquire', 'invoke', 'next'])(
    'preserves the original error thrown during iterator %s',
    (phase) => {
        const failure = new Error(`iterator ${phase} failed`);
        const values: unknown[] = [];
        const prototype: object = Object.create(Array.prototype);
        Reflect.defineProperty(prototype, Symbol.iterator, {
            get() {
                if (phase === 'acquire') throw failure;
                return () => {
                    if (phase === 'invoke') throw failure;
                    return {
                        next() {
                            throw failure;
                        },
                    };
                };
            },
        });
        Object.setPrototypeOf(values, prototype);

        let caught: unknown;
        try {
            portableTemplateJson(values);
        } catch (error) {
            caught = error;
        }
        expect(caught).toBe(failure);
    },
);
