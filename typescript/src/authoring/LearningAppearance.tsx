import type { EditorSiteTheme } from '@signalsafe/content-editor-react/EditorLayoutMenu';
import { createContext, useContext, type ReactNode } from 'react';
/** The host supplies its saved visual preference; domain UI does not own host storage. */
export const LearningAppearanceContext = createContext<
    Readonly<{ colorScheme: string; editorTheme?: EditorSiteTheme; editorStatus?: ReactNode }>
>({
    colorScheme: 'light',
});
export const useLearningAppearance = () => useContext(LearningAppearanceContext);
