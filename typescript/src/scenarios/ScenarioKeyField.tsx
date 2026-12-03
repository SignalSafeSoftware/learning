import { useState } from 'react';

export function ScenarioKeyField({
    currentKey,
    label,
    disabled,
    onRename,
}: Readonly<{
    currentKey: string;
    label: 'Node key' | 'Choice key';
    disabled: boolean;
    onRename: (key: string) => void;
}>) {
    const [value, setValue] = useState(currentKey);
    const [error, setError] = useState('');
    const id = `scenario-${label === 'Node key' ? 'node' : 'choice'}-key-${currentKey}`;
    function commit() {
        if (disabled) return;
        try {
            onRename(value);
            setValue(value.trim());
            setError('');
        } catch (failure) {
            setError(
                failure instanceof Error
                    ? failure.message
                    : `Could not rename ${label.toLowerCase()}.`,
            );
        }
    }
    return (
        <div className="graph-editor-field">
            <label htmlFor={id} className="graph-editor-field__label">
                {label}
            </label>
            <input
                id={id}
                className="graph-editor-input"
                value={value}
                disabled={disabled}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? `${id}-error` : undefined}
                onChange={(event) => {
                    setValue(event.target.value);
                    setError('');
                }}
                onBlur={commit}
                onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                        event.preventDefault();
                        event.currentTarget.blur();
                    }
                    if (event.key === 'Escape') {
                        event.preventDefault();
                        setValue(currentKey);
                        setError('');
                    }
                }}
            />
            {error && (
                <div id={`${id}-error`} role="alert" className="text-danger">
                    {error}
                </div>
            )}
        </div>
    );
}
