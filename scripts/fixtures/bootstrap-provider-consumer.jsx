import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server.browser';
import { Form, ThemeProvider } from 'react-bootstrap';
import { LessonForm } from '@signalsafe/learning-react/form';

const noop = () => {};
document.body.innerHTML = renderToStaticMarkup(
    <ThemeProvider
        prefixes={{
            'form-label': 'provider-label',
            'form-control': 'provider-control',
            btn: 'provider-button',
            alert: 'provider-alert',
        }}
    >
        <section id="reference">
            <Form.Label>Reference</Form.Label>
            <Form.Control value="" onChange={noop} />
        </section>
        <section id="lesson">
            <LessonForm
                formik={{
                    values: {
                        key: 'lesson',
                        title: 'Title',
                        short_takeaway: '',
                        description: '',
                        category: '',
                        summary: '',
                        content_markdown: '',
                        estimated_minutes: '',
                        is_active: true,
                    },
                    errors: {},
                    touched: {},
                    isSubmitting: false,
                    handleSubmit: (event) => event.preventDefault(),
                    handleChange: noop,
                    handleBlur: noop,
                }}
                isEdit={false}
                statusMessage="Synthetic feedback"
                contentEditor={<div>Host content</div>}
                onCancel={noop}
                onMetadataChange={noop}
                onMetadataBlur={noop}
            />
        </section>
    </ThemeProvider>,
);
