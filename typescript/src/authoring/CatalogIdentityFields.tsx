type CatalogIdentity = Readonly<{ key: string; name: string }>;

/** Shared catalog identity controls retain each catalog's key editing policy. */
export function CatalogIdentityFields({
    kind,
    values,
    onChange,
    keyDisabled = false,
}: Readonly<{
    kind: 'Category' | 'Outcome' | 'Page';
    values: CatalogIdentity;
    keyDisabled?: boolean;
    onChange: (field: keyof CatalogIdentity, value: string) => void;
}>) {
    return (
        <>
            {(['key', 'name'] as const).map((field) => (
                <label key={field} className="form-label d-block">
                    {kind} {field}
                    <input
                        className="form-control"
                        required
                        maxLength={field === 'key' ? 64 : 120}
                        disabled={field === 'key' && keyDisabled}
                        value={values[field]}
                        onChange={(event) => onChange(field, event.target.value)}
                    />
                </label>
            ))}
        </>
    );
}
