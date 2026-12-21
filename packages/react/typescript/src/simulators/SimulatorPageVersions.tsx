import type { PageVersionRecord } from '@signalsafe/learning-core/contracts/authoring/types';
import { useCallback, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PageContent } from '../pages/PageContent.js';
import { readPageCanvas } from '../pages/pageCanvas.js';
import { BrowserPageContentContext } from '@signalsafe/simulator-react/apps/browser/BrowserPageContent';

export type PinnedPageContent = Pick<PageVersionRecord, 'id' | 'key' | 'content'>;
/** Hosts retain authorization and strict transport; all browsers use the same content renderer. */
export function SimulatorPageVersions({
    read,
    children,
}: Readonly<{
    read: (version: string, signal: AbortSignal) => Promise<PinnedPageContent>;
    children: ReactNode;
}>) {
    const resolve = useCallback(
        async (key: string, version: string, signal: AbortSignal) => {
            const page = await read(version, signal);
            signal.throwIfAborted();
            if (page.key !== key || page.id !== version)
                throw new Error('Page version identity changed');
            if (readPageCanvas(page.content))
                return {
                    render: (navigate: (href: string) => void) => (
                        <PageContent content={page.content} onNavigate={navigate} />
                    ),
                };
            return renderToStaticMarkup(<PageContent content={page.content} />);
        },
        [read],
    );
    return (
        <BrowserPageContentContext.Provider value={resolve}>
            {children}
        </BrowserPageContentContext.Provider>
    );
}
