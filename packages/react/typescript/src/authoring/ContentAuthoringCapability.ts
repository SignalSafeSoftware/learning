import { createContext, useContext } from 'react';

/** Hosts supply effective authoring authority; read access remains independent. */
export const ContentAuthoringCapability = createContext(true);
export function useContentAuthoring(): boolean {
    return useContext(ContentAuthoringCapability);
}
