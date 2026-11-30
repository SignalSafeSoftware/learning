import type { ReactNode } from 'react';

export function TextSimulatorSlide({
    children,
    simulator,
}: Readonly<{
    children: ReactNode;
    simulator: ReactNode;
}>) {
    return (
        <section className="text-simulator-slide" aria-label="Text and simulator slide">
            <div className="slide-text-column">{children}</div>
            <div className="slide-device-column">{simulator}</div>
        </section>
    );
}
