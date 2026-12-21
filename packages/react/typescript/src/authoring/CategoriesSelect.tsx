import { useLayoutEffect, useEffect, useRef, useState } from 'react';
import type { CategoriesClient } from './CategoriesPage.js';
import { useCategoryOptions } from './useCategoryOptions.js';
import './select2Runtime.js';
import $ from 'jquery';

export function CategoriesSelect({
    api,
    id,
    value,
    onChange,
    disabled = false,
}: Readonly<{
    api: Pick<CategoriesClient, 'categories'>;
    id: string;
    value: readonly string[];
    onChange: (value: string[]) => void;
    disabled?: boolean;
}>) {
    const [element, setElement] = useState<HTMLSelectElement | null>(null);
    const changed = useRef(onChange);
    useLayoutEffect(() => {
        changed.current = onChange;
    });
    const { categories, loading, failed, setRetry } = useCategoryOptions(api);
    useEffect(() => {
        const node = element;
        if (!node) return;
        const control = $(node);
        control.select2({
            width: '100%',
            placeholder: 'Select categories',
            maximumSelectionLength: 100,
            closeOnSelect: false,
        });
        control
            .next('.select2')
            .find('[role=combobox]')
            .removeAttr('aria-labelledby')
            .attr('aria-label', 'Categories');
        control.on('change.contentCategories', () =>
            changed.current(Array.from(node.selectedOptions, (option) => option.value)),
        );
        return () => {
            control.off('.contentCategories');
            control.select2('destroy');
        };
    }, [element]);
    useEffect(() => {
        if (element)
            $(element)
                .val([...value])
                .trigger('change.select2');
    }, [value, categories, element]);
    return (
        <>
            <select
                id={id}
                ref={setElement}
                multiple
                className="form-select"
                disabled={loading || disabled}
                defaultValue={[...value]}
            >
                {value
                    .filter((key) => !categories.some((category) => category.key === key))
                    .map((key) => (
                        <option key={key} value={key}>
                            {key}
                        </option>
                    ))}
                {categories
                    .filter((category) => category.key.length <= 64)
                    .map((category) => (
                        <option key={category.id} value={category.key}>
                            {category.name}
                        </option>
                    ))}
            </select>
            {failed && (
                <p role="alert">
                    Categories could not be loaded.{' '}
                    <button
                        type="button"
                        className="btn btn-link"
                        onClick={() => setRetry((current) => current + 1)}
                    >
                        Retry
                    </button>
                </p>
            )}
        </>
    );
}
