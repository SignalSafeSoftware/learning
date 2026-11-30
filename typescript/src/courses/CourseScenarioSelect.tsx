import '../authoring/select2Runtime.js';
import $ from 'jquery';
import type { AjaxOptions, DataFormat, ProcessedResult } from 'select2';
import { useLayoutEffect, useEffect, useId, useRef, useState } from 'react';
import { authoringUuid } from '@signalsafe/content-editor-react/authoringUuid';
import type { StaffCourseStep } from '@signalsafe/learning-core/contracts/authoring/types';
import type { ContentClient } from '../authoring/client.js';

const PAGE_SIZE = 20;

/** Use Select2's search, pagination and clearing with the existing authenticated content client. */
export function CourseScenarioSelect({
    api,
    kind,
    label,
    value,
    disabled,
    onChange,
    onFailure,
}: Readonly<{
    api: ContentClient;
    kind: 'baseline_test' | 'final_test';
    label: string;
    value: StaffCourseStep | null;
    disabled: boolean;
    onChange: (value: StaffCourseStep | null) => void;
    onFailure: (error: unknown) => void;
}>) {
    const id = useId();
    const [element, setElement] = useState<HTMLSelectElement | null>(null);
    const [message, setMessage] = useState('');
    const callbacks = useRef({ onChange, onFailure, value });
    useLayoutEffect(() => {
        callbacks.current = { onChange, onFailure, value };
    });
    useEffect(() => {
        const node = element;
        if (!node) return;
        const control = $(node);
        let active = true;
        let search: AbortController | undefined;
        let selection: AbortController | undefined;
        const ajax: AjaxOptions<DataFormat, ProcessedResult<DataFormat>> = {
            delay: 250,
            data: (params) => ({ term: params.term ?? '', page: params.page ?? 1 }),
            transport: (settings, success, failure) => {
                if (!active) return;
                search?.abort();
                const current = new AbortController();
                search = current;
                const data: unknown = settings.data;
                const term =
                    typeof data === 'object' &&
                    data !== null &&
                    'term' in data &&
                    typeof data.term === 'string'
                        ? data.term
                        : '';
                const page =
                    typeof data === 'object' &&
                    data !== null &&
                    'page' in data &&
                    typeof data.page === 'number' &&
                    Number.isInteger(data.page) &&
                    data.page > 0
                        ? data.page - 1
                        : 0;
                void api
                    .contentPage(
                        'scenario',
                        {
                            page,
                            pageSize: PAGE_SIZE,
                            sort: [{ column: 'title', direction: 'asc' }],
                            filters: [
                                { column: 'state', operator: 'equals', value: 'Published' },
                                ...(term
                                    ? [
                                          {
                                              column: 'title',
                                              operator: 'contains' as const,
                                              value: term,
                                          },
                                      ]
                                    : []),
                            ],
                        },
                        current.signal,
                    )
                    .then((result) => {
                        if (!current.signal.aborted)
                            success({
                                results: result.items
                                    .filter(
                                        (item) =>
                                            item.record_type === 'release' &&
                                            item.status === 'Published',
                                    )
                                    .map((item) => ({
                                        id: item.record_id,
                                        text: `${item.title} · version ${item.version}`,
                                    })),
                                pagination: { more: (page + 1) * PAGE_SIZE < result.total },
                            });
                    })
                    .catch((error) => {
                        if (!current.signal.aborted) {
                            failure();
                            callbacks.current.onFailure(error);
                        }
                    });
                return { abort: () => current.abort() };
            },
            processResults: (result) => result,
        };
        control.select2({
            width: '100%',
            placeholder: `Select ${label.toLowerCase()}`,
            allowClear: true,
            ajax,
        });
        control
            .next('.select2')
            .find('[role=combobox]')
            .removeAttr('aria-labelledby')
            .attr('aria-label', label);
        control.on('change.courseScenario', () => {
            selection?.abort();
            const release = node.value;
            setMessage('');
            if (!release) {
                callbacks.current.onChange(null);
                return;
            }
            const previous = callbacks.current.value;
            control.val(previous?.content.release_id ?? '').trigger('change.select2');
            const current = new AbortController();
            selection = current;
            void api
                .courseDependency(kind, release, current.signal)
                .then((dependency) => {
                    if (current.signal.aborted) return;
                    if (
                        dependency.withdrawn_at !== null ||
                        dependency.content.release_id !== release ||
                        dependency.step_type !== kind
                    )
                        throw new Error('The selected scenario publication is unavailable.');
                    callbacks.current.onChange({
                        step_id: authoringUuid(),
                        order: 0,
                        step_type: kind,
                        required: false,
                        completion_mode: 'scenario',
                        name: dependency.name,
                        description: '',
                        content: { ...dependency.content },
                    });
                })
                .catch((error) => {
                    if (!current.signal.aborted) {
                        setMessage('The selected scenario could not be loaded.');
                        callbacks.current.onFailure(error);
                    }
                });
        });
        return () => {
            active = false;
            search?.abort();
            selection?.abort();
            control.off('.courseScenario');
            control.select2('destroy');
        };
    }, [api, kind, label, element]);
    useEffect(() => {
        const node = element;
        if (!node) return;
        if (
            value &&
            !Array.from(node.options).some((option) => option.value === value.content.release_id)
        )
            node.add(
                new Option(
                    `${value.name} · version ${value.content.version}`,
                    value.content.release_id,
                ),
            );
        $(node)
            .val(value?.content.release_id ?? '')
            .trigger('change.select2');
    }, [value, element]);
    return (
        <div className="mb-3">
            <label className="form-label" htmlFor={id}>
                {label}
            </label>
            <select
                id={id}
                ref={setElement}
                className="form-select"
                disabled={disabled}
                defaultValue=""
            >
                <option value="" />
            </select>
            {message && <p role="alert">{message}</p>}
        </div>
    );
}
