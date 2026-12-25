import { responsiveContainerClassName } from '@signalsafe/content-editor-react/responsiveLayout';
import ContainerModule from '#bootstrap/Container';
import { TextSimulatorSlide } from './TextSimulatorSlide.js';
import type { SlideSimulatorLayoutInput as SlideSimulatorSettings } from '@signalsafe/learning-core/content/lessonContracts/types';
import { createContext, useContext, type ReactNode } from 'react';
import type { SlideCanvasRootProps as SlideRootProps } from './slideCanvasTypes.js';

const Container = ContainerModule.default ?? ContainerModule;
export const DEFAULT_SIMULATOR_LAYOUT: SlideSimulatorSettings = {
    visible: true,
    size: 'medium',
    position: 'right',
};
export const SimulatorLayout = createContext<SlideSimulatorSettings>(DEFAULT_SIMULATOR_LAYOUT);

export const SimulatorSlot = createContext<ReactNode>(null);
export function SlideRoot({
    children,
    container,
}: Readonly<
    { id: string; children?: ReactNode } & Partial<Record<'container', SlideRootProps['container']>>
>) {
    const simulator = useContext(SimulatorSlot);
    const layout = useContext(SimulatorLayout);
    return (
        <Container
            fluid={container?.fluid ?? true}
            className={`p-${container?.padding ?? 3} bg-${container?.background ?? 'transparent'} lesson-slide-container ${responsiveContainerClassName(container?.fluid ?? true)}`}
        >
            <div
                className={`simulator-placement-${layout.position} simulator-size-${layout.size}${layout.visible ? '' : ' simulator-omitted'}`}
            >
                <TextSimulatorSlide
                    simulator={
                        layout.visible ? <div data-block-id="__simulator__">{simulator}</div> : null
                    }
                >
                    {children}
                </TextSimulatorSlide>
            </div>
        </Container>
    );
}
