import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { InspectorNodeRenderContext } from '@signalsafe/tree-spec-editor';
import { safeUUID } from '@signalsafe/tree-spec';
import '../authoring/select2Runtime.js';
import $ from 'jquery';

/** Select2 owns the select contents; option identifiers remain stable for graph routes. */
export function ScenarioAnswerOptions({
    context,
}: Readonly<{ context: InspectorNodeRenderContext }>) {
    const [element, setElement] = useState<HTMLSelectElement | null>(null);
    const current = useRef(context);
    useLayoutEffect(() => {
        current.current = context;
    });
    const response = context.node.response;
    const options = response?.type === 'multiple' ? response.options : undefined;
    const id = `scenario-answer-options-${context.node.id}`;
    useEffect(() => {
        if (!element) return;
        const control = $(element);
        control.select2({
            width: '100%',
            tags: true,
            closeOnSelect: false,
            placeholder: 'Type an answer and press Enter',
            createTag: ({ term }) => {
                const label = term.trim();
                return label ? { id: safeUUID(), text: label } : null;
            },
        });
        control
            .next('.select2')
            .find('[role=combobox]')
            .removeAttr('aria-labelledby')
            .attr('aria-label', 'Answer options');
        control.on('change.scenarioAnswers', () => {
            const { node, onUpdateNode } = current.current;
            if (node.response?.type !== 'multiple') return;
            const selected = Array.from(element.selectedOptions, (option) => ({
                id: option.value,
                label: option.text,
            }));
            const retained = node.response.options.filter(
                (option) =>
                    !selected.some((item) => item.id === option.id) &&
                    node.choices.some(
                        (choice) =>
                            choice.match &&
                            'selected' in choice.match &&
                            choice.match.selected.includes(option.id),
                    ),
            );
            // Referenced options cannot disappear while routes still use their identifiers.
            const next = [...selected, ...retained];
            control.val(next.map((option) => option.id)).trigger('change.select2');
            onUpdateNode({ response: { ...node.response, options: next } });
        });
        return () => {
            control.off('.scenarioAnswers');
            control.select2('destroy');
        };
    }, [element]);
    useEffect(() => {
        if (!element || !options) return;
        const control = $(element);
        control.empty();
        for (const option of options)
            control.append(new Option(option.label, option.id, true, true));
        control.trigger('change.select2');
    }, [element, options]);
    if (!options) return null;
    return (
        <div className="graph-editor-field">
            <label htmlFor={id} className="graph-editor-field__label">
                Answer options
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
