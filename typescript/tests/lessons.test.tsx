import * as matchers from '@testing-library/jest-dom/matchers';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import LessonMetadataEditor from '../src/LessonMetadataEditor.js';

expect.extend(matchers);
afterEach(cleanup);

it('renders Markdown, loads replacement values, and preserves unchanged text', async () => {
    const onChange = vi.fn();
    const onBlur = vi.fn();
    const { rerender } = render(
        <LessonMetadataEditor
            label="Description"
            markdown="**Verify first**"
            onChange={onChange}
            onBlur={onBlur}
        />,
    );
    await waitFor(() =>
        expect(screen.getByRole('textbox', { name: 'Description' })).toHaveTextContent(
            'Verify first',
        ),
    );
    expect(onChange).not.toHaveBeenCalled();
    rerender(
        <LessonMetadataEditor
            label="Description"
            markdown="Loaded description"
            onChange={onChange}
            onBlur={onBlur}
            disabled
        />,
    );
    await waitFor(() => expect(screen.getByText('Loaded description')).toBeInTheDocument());
    expect(screen.getByText('Loaded description').closest('[contenteditable]')).toHaveAttribute(
        'contenteditable',
        'false',
    );
});
