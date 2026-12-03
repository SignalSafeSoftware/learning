import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { InspectorChoiceRenderContext } from '@signalsafe/tree-spec-editor';
import '../authoring/select2Runtime.js';
import $ from 'jquery';

const OTHERWISE = 'otherwise';
const optionValue = (id: string) => `option:${id}`;

export function ScenarioMatchedOptions({
    context,
}: Readonly<{ context: InspectorChoiceRenderContext }>) {
    const [element, setElement] = useState<HTMLSelectElement | null>(null);
    const current = useRef(context);
    useLayoutEffect(() => {
        current.current = context;
    });
    const response = context.node.response;
    const options = response?.type === 'multiple' ? response.options : undefined;
    const match = context.choice.match;
    const id = `matched-options-${context.node.id}-${context.choice.id}`;
    useEffect(() => {
        if (!element) return;
        const control = $(element);
        control.select2({
            width: '100%',
            closeOnSelect: false,
            placeholder: 'Select matched options',
        });
        control
            .next('.select2')
            .find('[role=combobox]')
            .removeAttr('aria-labelledby')
            .attr('aria-label', 'Matched Options');
        control.on('change.scenarioMatch', () => {
            const { node, choice, onUpdateNode } = current.current;
            if (node.response?.type !== 'multiple') return;
            const values = Array.from(element.selectedOptions, (option) => option.value);
            const selected = node.response.options
                .filter((option) => values.includes(optionValue(option.id)))
                .map((option) => option.id);
            const wasOtherwise = Boolean(choice.match && 'otherwise' in choice.match);
            const otherwise =
                values.includes(OTHERWISE) && (!wasOtherwise || selected.length === 0);
            onUpdateNode({
                choices: node.choices.map((item) => {
                    if (item.id === choice.id)
                        return { ...item, match: otherwise ? { otherwise: true } : { selected } };
                    return otherwise && item.match && 'otherwise' in item.match
                        ? { ...item, match: { selected: [] } }
                        : item;
                }),
            });
        });
        return () => {
            control.off('.scenarioMatch');
            control.select2('destroy');
        };
    }, [element]);
    useEffect(() => {
        if (!element || !options) return;
        const control = $(element);
        control.empty();
        control.append(new Option('Otherwise', OTHERWISE));
        for (const option of options)
            control.append(new Option(option.label, optionValue(option.id)));
        control
            .val(
                match && 'otherwise' in match
                    ? [OTHERWISE]
                    : match && 'selected' in match
                      ? match.selected.map(optionValue)
                      : [],
            )
            .trigger('change.select2');
    }, [element, options, match]);
    if (!options) return null;
    return (
        <div className="graph-editor-field">
            <label htmlFor={id} className="graph-editor-field__label">
                Matched Options
            </label>
            <select
                id={id}
                ref={setElement}
                multiple
                className="form-select"
                disabled={context.isPublished}
            />
        </div>
    );
}
