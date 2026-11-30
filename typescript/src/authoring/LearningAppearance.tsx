import { createContext, useContext } from 'react';
/** The host supplies its saved visual preference; domain UI does not own host storage. */
export const LearningAppearanceContext = createContext<Readonly<{ colorScheme: string }>>({
    colorScheme: 'light',
});
export const useLearningAppearance = () => useContext(LearningAppearanceContext);
