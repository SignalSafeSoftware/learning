import { OutcomeColorPreview, outcomeColorLabel } from './outcomeColorPresentation.js';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BOOTSTRAP_OUTCOME_COLORS } from '@signalsafe/learning-core/content/outcomes';
import { zOutcomeValues } from '@signalsafe/learning-core/contracts/authoring/zod';
import './select2Runtime.js';
import $ from 'jquery';

/** Select2 owns its options; color values stay plain names or hex strings. */
type Props = Readonly<{
    id: string;
    label: string;
    disabled?: boolean;
}> &
    (
        | Readonly<{ allowAuto?: false; value: string; onChange: (value: string) => void }>
        | Readonly<{
              allowAuto: true;
              value: string | null;
              onChange: (value: string | null) => void;
          }>
    );

export function OutcomeColorSelect(props: Props) {
    const { id, label, value, disabled = false } = props;
    const allowAuto = props.allowAuto === true;
    const selectedValue = props.allowAuto ? (props.value ?? 'auto') : props.value;
    const [element, setElement] = useState<HTMLSelectElement | null>(null);
    const changed = useRef(props);
    useLayoutEffect(() => {
        changed.current = props;
    });
    useEffect(() => {
        if (!element) return;
        const control = $(element);
        control.select2({
            width: '100%',
            tags: true,
            placeholder: allowAuto ? 'Auto' : 'Select a Bootstrap color or enter a hex code',
            createTag: ({ term }) => {
                const color = term.trim();
                return zOutcomeValues.shape.color.safeParse(color).success
                    ? { id: color, text: outcomeColorLabel(color) }
                    : null;
            },
        });
        control
            .next('.select2')
            .find('[role=combobox]')
            .removeAttr('aria-labelledby')
            .attr('aria-label', label);
        control.on('change.outcomeColor', () => {
            if (element.disabled) return;
            const next = element.value;
            if (next === 'auto' && changed.current.allowAuto) changed.current.onChange(null);
            else if (zOutcomeValues.shape.color.safeParse(next).success)
                changed.current.onChange(next);
        });
        return () => {
            control.off('.outcomeColor');
            control.select2('destroy');
        };
    }, [element, label, allowAuto]);
    useEffect(() => {
        if (!element) return;
        const control = $(element);
        control.empty();
        if (allowAuto) control.append(new Option('Auto', 'auto'));
        for (const name of Object.keys(BOOTSTRAP_OUTCOME_COLORS))
            control.append(new Option(outcomeColorLabel(name), name));
        if (value && !Object.hasOwn(BOOTSTRAP_OUTCOME_COLORS, value))
            control.append(new Option(outcomeColorLabel(value), value));
        control.val(selectedValue).trigger('change.select2');
    }, [element, value, allowAuto, selectedValue]);
    return (
        <div className="mb-3">
            <label htmlFor={id} className="form-label">
                {label}
            </label>
            <select id={id} ref={setElement} className="form-select" disabled={disabled} />
            <div className="mt-2">
                <OutcomeColorPreview value={value} />
            </div>
        </div>
    );
}
