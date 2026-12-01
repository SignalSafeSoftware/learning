import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import MarkdownPreview from '../../src/lessons/editor/LegacyLessonMarkdown.js';

afterEach(() => {
    cleanup();
});

describe('MarkdownPreview', () => {
    it('renders mixed markdown blocks with safe inline links and reference labels', () => {
        render(
            <MarkdownPreview
                source={[
                    '# Title',
                    '- First item',
                    '1. Step one',
                    'A [safe link](https://example.com) and `code`.',
                    ':::sim_ref channel="email" run_id="42" label="Launch sim" :::',
                    ':::scenario_ref scenario_id="scenario_1" scenario_version_id="version_2" label="Open scenario" :::',
                ].join('\n')}
            />,
        );

        expect(screen.getByText('Title')).toBeDefined();
        expect(screen.getByText('First item')).toBeDefined();
        expect(screen.getByText('Step one')).toBeDefined();
        expect(screen.getByText('safe link').getAttribute('href')).toBe('https://example.com');
        expect(screen.getByText('Launch sim').tagName).toBe('SPAN');
        expect(screen.getByText('Open scenario').tagName).toBe('SPAN');
        expect(screen.queryByRole('link', { name: 'Launch sim' })).toBeNull();
        expect(screen.queryByRole('link', { name: 'Open scenario' })).toBeNull();
        expect(screen.getByText('code').tagName).toBe('CODE');
    });

    it('submits checkpoint answers and renders feedback', async () => {
        const onSubmitCheckpointAttempt = vi.fn().mockResolvedValue(undefined);

        render(
            <MarkdownPreview
                source=':::checkpoint id="cp_1" question="Ready?" options="Yes|No" answer="Yes" :::'
                onSubmitCheckpointAttempt={onSubmitCheckpointAttempt}
            />,
        );

        fireEvent.click(screen.getByDisplayValue('Yes'));
        fireEvent.submit(
            screen
                .getAllByRole('button', { name: 'Submit' })[0]
                ?.closest('form') as HTMLFormElement,
        );

        expect(await screen.findByText('Correct!')).toBeDefined();
        expect(onSubmitCheckpointAttempt).toHaveBeenCalledWith({
            checkpoint_id: 'cp_1',
            selected_answer: 'Yes',
            correct: true,
        });
    });

    it('splits ordered lists when numbering restarts', () => {
        const { container } = render(
            <MarkdownPreview
                source={[
                    '## Steps',
                    '1. First',
                    '2. Second',
                    '1. Restarted first',
                    '2. Restarted second',
                ].join('\n')}
            />,
        );

        expect(screen.getByText('Steps')).toBeDefined();

        const orderedLists = Array.from(container.querySelectorAll('ol'));
        expect(orderedLists).toHaveLength(2);
        expect(orderedLists[0]?.textContent).toContain('First');
        expect(orderedLists[0]?.textContent).toContain('Second');
        expect(orderedLists[1]?.textContent).toContain('Restarted first');
        expect(orderedLists[1]?.textContent).toContain('Restarted second');
    });

    it('strips multiple HTML tags from paragraph content', () => {
        render(<MarkdownPreview source={'Before <b>bold</b> and <i>italic</i> after'} />);

        expect(screen.getByText('Before bold and italic after')).toBeDefined();
    });

    it('renders fenced code blocks', () => {
        const { container } = render(
            <MarkdownPreview source={['```', 'const x = 1;', '```'].join('\n')} />,
        );

        const pre = container.querySelector('pre.markdown-preview-pre');
        expect(pre?.textContent).toContain('const x = 1;');
    });

    it('shows invalid dynamic block warning for unknown closed blocks', () => {
        render(<MarkdownPreview source={':::not_a_real_block foo="bar" :::'} />);

        expect(screen.getByRole('alert').textContent).toContain('Invalid dynamic block');
    });

    it('renders checkpoint incorrect feedback', async () => {
        render(
            <MarkdownPreview source=':::checkpoint id="cp_1" question="Pick" options="Yes|No" answer="Yes" :::' />,
        );

        fireEvent.click(screen.getByDisplayValue('No'));
        fireEvent.submit(
            screen.getByRole('button', { name: 'Submit' }).closest('form') as HTMLFormElement,
        );

        expect(await screen.findByText(/Incorrect/)).toBeDefined();
    });

    it('renders disallowed link text without href', () => {
        const { container } = render(
            <MarkdownPreview source={'Click [bad](javascript:void(0)) now'} />,
        );

        expect(container.querySelector('a.markdown-preview-link')).toBeNull();
        expect(screen.getByText(/Click/)).toBeDefined();
        expect(screen.getByText(/bad/)).toBeDefined();
    });

    it('renders h2 and unordered list items', () => {
        const { container } = render(
            <MarkdownPreview source={['## Section', '* alpha', '* beta'].join('\n')} />,
        );

        const h2 = container.querySelector('h2.markdown-preview-h2');
        expect(h2?.textContent).toBe('Section');
        expect(screen.getByText('alpha')).toBeDefined();
        expect(screen.getByText('beta')).toBeDefined();
    });

    it('renders h1 and h3 with matching heading elements', () => {
        const { container } = render(
            <MarkdownPreview source={['# Main', '### Subsection', 'Body text'].join('\n')} />,
        );

        expect(container.querySelector('h1.markdown-preview-h1')?.textContent).toBe('Main');
        expect(container.querySelector('h3.markdown-preview-h3')?.textContent).toBe('Subsection');
        expect(screen.getByText('Body text')).toBeDefined();
    });

    it('renders sim_ref labels without links', () => {
        render(
            <MarkdownPreview
                source={':::sim_ref channel="email" run_id="42" label="Try sim" :::'}
            />,
        );

        expect(screen.getByText('Try sim').tagName).toBe('SPAN');
        expect(screen.queryByRole('link', { name: 'Try sim' })).toBeNull();
    });

    it('renders scenario_ref labels without links when version id is omitted', () => {
        render(
            <MarkdownPreview
                source={':::scenario_ref scenario_id="scenario_1" label="Open" :::'}
            />,
        );

        expect(screen.getByText('Open').tagName).toBe('SPAN');
        expect(screen.queryByRole('link', { name: 'Open' })).toBeNull();
    });

    it('returns null when source is empty or non-string', () => {
        const { container, rerender } = render(<MarkdownPreview source="" />);
        expect(container.firstChild).toBeNull();
        rerender(<MarkdownPreview source={null as never} />);
        expect(container.firstChild).toBeNull();
    });

    it('keeps checkpoint pending when no option is selected', async () => {
        const submit = vi.fn().mockResolvedValue(undefined);
        render(
            <MarkdownPreview
                source=':::checkpoint id="cp_2" question="Pick one" options="A|B" answer="A" :::'
                onSubmitCheckpointAttempt={submit}
            />,
        );
        fireEvent.submit(
            screen.getByRole('button', { name: 'Submit' }).closest('form') as HTMLFormElement,
        );
        expect(submit).not.toHaveBeenCalled();
        expect(screen.getByText('Pick one')).toBeDefined();
    });

    it('marks checkpoint result even when submit promise rejects', async () => {
        render(
            <MarkdownPreview
                source=':::checkpoint id="cp_3" question="Pick one" options="A|B" answer="A" :::'
                onSubmitCheckpointAttempt={vi.fn().mockResolvedValue(undefined)}
            />,
        );

        fireEvent.click(screen.getAllByDisplayValue('B')[0] as HTMLInputElement);
        fireEvent.submit(
            screen.getByRole('button', { name: 'Submit' }).closest('form') as HTMLFormElement,
        );
        expect(await screen.findByText(/Incorrect/)).toBeDefined();
    });

    it('ignores blank lines and flags unterminated dynamic blocks', () => {
        render(
            <MarkdownPreview
                source={['', ':::checkpoint id="cp_open" question="Q?"', 'tail paragraph'].join(
                    '\n',
                )}
            />,
        );
        expect(screen.getByRole('alert').textContent).toContain('Invalid dynamic block');
        expect(screen.getByText('tail paragraph')).toBeDefined();
    });

    it('generates fallback checkpoint id when id is omitted', async () => {
        const originalCrypto = globalThis.crypto;
        const originalDateNow = Date.now;
        Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
        Date.now = () => 1710000000000;

        const submit = vi.fn().mockResolvedValue(undefined);
        render(
            <MarkdownPreview
                source=':::checkpoint question="Ready?" options="Yes|No" answer="Yes" :::'
                onSubmitCheckpointAttempt={submit}
            />,
        );

        fireEvent.click(screen.getByDisplayValue('Yes'));
        fireEvent.submit(
            screen.getByRole('button', { name: 'Submit' }).closest('form') as HTMLFormElement,
        );
        await screen.findByText('Correct!');
        expect(submit).toHaveBeenCalledWith(
            expect.objectContaining({ checkpoint_id: 'cp-ltk9ukg0' }),
        );

        Object.defineProperty(globalThis, 'crypto', { value: originalCrypto, configurable: true });
        Date.now = originalDateNow;
    });

    it('uses crypto.randomUUID fallback id path when available', async () => {
        const originalCrypto = globalThis.crypto;
        Object.defineProperty(globalThis, 'crypto', {
            value: { randomUUID: () => '12345678-aaaa-bbbb-cccc-1234567890ab' },
            configurable: true,
        });

        const submit = vi.fn().mockResolvedValue(undefined);
        render(
            <MarkdownPreview
                source=':::checkpoint question="Ready?" options="Yes|No" answer="Yes" :::'
                onSubmitCheckpointAttempt={submit}
            />,
        );
        fireEvent.click(screen.getByDisplayValue('Yes'));
        fireEvent.submit(
            screen.getByRole('button', { name: 'Submit' }).closest('form') as HTMLFormElement,
        );
        await screen.findByText('Correct!');
        expect(submit).toHaveBeenCalledWith(
            expect.objectContaining({ checkpoint_id: 'cp-12345678-a' }),
        );

        Object.defineProperty(globalThis, 'crypto', { value: originalCrypto, configurable: true });
    });
});

it('does not present checkpoint success after a rejected callback and permits an explicit retry', async () => {
    const submit = vi
        .fn<() => Promise<void>>()
        .mockRejectedValueOnce(new Error('Denied'))
        .mockResolvedValueOnce(undefined);
    render(
        <MarkdownPreview
            source=':::checkpoint id="retry" question="Verify?" options="Yes|No" answer="Yes" :::'
            onSubmitCheckpointAttempt={submit}
        />,
    );
    fireEvent.click(screen.getByDisplayValue('Yes'));
    const form = screen.getByRole('button', { name: 'Submit' }).closest('form');
    if (!form) throw new Error('Missing checkpoint form');
    fireEvent.submit(form);
    await screen.findByRole('alert');
    expect(screen.queryByText('Correct!')).toBeNull();
    expect(screen.getByRole('button', { name: 'Submit' })).not.toBeDisabled();
    fireEvent.submit(form);
    await screen.findByText('Correct!');
    expect(submit).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
});

it('keeps a generated checkpoint identity stable while its async feedback is pending', async () => {
    let sequence = 0;
    const random = vi
        .spyOn(globalThis.crypto, 'randomUUID')
        .mockImplementation(() =>
            ++sequence === 1
                ? '12345678-aaaa-bbbb-cccc-1234567890ab'
                : '87654321-aaaa-bbbb-cccc-1234567890ab',
        );
    let finish: (() => void) | undefined;
    const submit = vi.fn<() => Promise<void>>().mockImplementation(
        () =>
            new Promise<void>((resolve) => {
                finish = resolve;
            }),
    );
    try {
        render(
            <MarkdownPreview
                source=':::checkpoint question="Ready?" options="Yes|No" answer="Yes" :::'
                onSubmitCheckpointAttempt={submit}
            />,
        );
        fireEvent.click(screen.getByDisplayValue('Yes'));
        const form = screen.getByRole('button', { name: 'Submit' }).closest('form');
        if (!form) throw new Error('Missing checkpoint form');
        fireEvent.submit(form);
        await screen.findByRole('button', { name: 'Submitting…' });
        expect(screen.getByDisplayValue('No')).toBeDisabled();
        fireEvent.submit(form);
        expect(submit).toHaveBeenCalledOnce();
        expect(submit).toHaveBeenCalledWith(
            expect.objectContaining({ checkpoint_id: 'cp-12345678-a' }),
        );
        if (!finish) throw new Error('Missing pending feedback');
        finish();
        await screen.findByText('Correct!');
        expect(random).toHaveBeenCalledTimes(1);
    } finally {
        random.mockRestore();
    }
});

it('focuses the first checkpoint answer when a submission has no selection', () => {
    render(
        <MarkdownPreview source=':::checkpoint id="keyboard" question="Ready?" options="Yes|No" answer="Yes" :::' />,
    );
    const form = screen.getByRole('button', { name: 'Submit' }).closest('form');
    if (!form) throw new Error('Missing checkpoint form');
    fireEvent.submit(form);
    expect(screen.getByRole('radio', { name: 'Yes' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'Yes' })).toBeRequired();
});

it('moves focus to checkpoint feedback when its submit control is replaced', async () => {
    render(
        <MarkdownPreview
            source=':::checkpoint id="feedback" question="Ready?" options="Yes|No" answer="Yes" :::'
            onSubmitCheckpointAttempt={async () => {}}
        />,
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Yes' }));
    const form = screen.getByRole('button', { name: 'Submit' }).closest('form');
    if (!form) throw new Error('Missing checkpoint form');
    fireEvent.submit(form);
    await screen.findByText('Correct!');
    await waitFor(() => expect(screen.getByRole('status')).toHaveFocus());
});

it.each([
    ':::sim_ref :::',
    ':::sim_ref channel="email" :::',
    ':::sim_ref channel="phone" run_id="1" :::',
    ':::sim_ref channel="email" run_id="invalid" :::',
    ':::scenario_ref label="Open" :::',
    ':::scenario_ref scenario_id="lesson" :::',
    ':::scenario_ref scenario_id="../unsafe" label="Open" :::',
    ':::checkpoint options="Yes|No" answer="Yes" :::',
    ':::checkpoint question="Ready?" answer="Yes" :::',
    ':::checkpoint question="Ready?" options="Yes|No" :::',
    ':::checkpoint question="Ready?" options="Yes" answer="Yes" :::',
    ':::checkpoint question="Ready?" options="Yes|No" answer="Maybe" :::',
])('shows an accessible warning for malformed legacy content: %s', (source) => {
    render(<MarkdownPreview source={source} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Invalid dynamic block');
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
});

it('provides a default simulator reference label and preserves an unfinished code fence', () => {
    render(
        <MarkdownPreview
            source={':::sim_ref channel="email" run_id="1" :::\n```\nUnfinished code'}
        />,
    );
    expect(screen.getByText('Try it')).toBeInTheDocument();
    expect(screen.getByText('Unfinished code', { selector: 'code' })).toBeInTheDocument();
});
