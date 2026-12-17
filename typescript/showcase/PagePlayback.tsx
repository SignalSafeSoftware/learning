import { useState } from 'react';
import { PageContent } from '@signalsafe/learning-react/pages/PageContent';
import { writePageCanvas } from '@signalsafe/learning-react/pages/pageCanvas';

const destination = 'https://example.test/verify';
const canvas = writePageCanvas({
    version: 1,
    blocks: [
        {
            type: 'Paragraph',
            props: {
                id: 'navigation-example',
                text: `[Verification guide](${destination})`,
            },
        },
    ],
});
/** Demonstrates pinned navigation without leaving the learning host. */
export function PagePlayback() {
    const [visited, setVisited] = useState('');
    const [count, setCount] = useState(0);
    function navigate(href: string) {
        setVisited(href);
        setCount((value) => value + 1);
    }
    return (
        <section aria-label="Page playback examples">
            <h2>Page navigation examples</h2>
            <fieldset>
                <legend>Composed Page</legend>
                <PageContent content={canvas} onNavigate={navigate} />
            </fieldset>
            <fieldset>
                <legend>Markdown Page</legend>
                <PageContent
                    content={`[Verification guide](${destination})`}
                    onNavigate={navigate}
                />
            </fieldset>
            <output aria-label="Mocked navigation">
                {count}: {visited}
            </output>
        </section>
    );
}
