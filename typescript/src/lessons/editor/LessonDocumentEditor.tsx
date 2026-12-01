import type { EditorSiteTheme } from '@signalsafe/content-editor-react/EditorLayoutMenu';
import { CanvasThemeProvider } from '@signalsafe/content-editor-react/CanvasTheme';
import { validationIssueRows } from '@signalsafe/slide-editor-react/validationIssueRows';
import {
    LessonSimulatorLibraryContext,
    type LessonSimulatorLibrary,
} from './LessonSimulatorLibrary.js';
import { LessonImageLibraryContext, type LessonImageLibrary } from './ImageAssetPicker.js';
import { AuthoringNumbers, replacePath } from '@signalsafe/content-editor-react/NumericDraftField';
import { projectAuthoringNumbers } from './authoringNumbers.js';
import { useMemo, useCallback, useState, useEffect, useRef, type ReactNode } from 'react';
import JsonTextEditor from '@signalsafe/content-editor-react/JsonTextEditor';
import { LessonSlides } from './LessonSlides.js';
import {
    migrateLessonDocumentGrids,
    slideDocumentSchema,
    slideDocumentStructureSchema,
} from './slideDocument.js';

function parseDocument(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

export function LessonDocumentEditor({
    text,
    onChange,
    properties,
    disabled = false,
    controlsTarget,
    siteTheme,
    imageAssets,
    simulatorLibrary,
    onPreviewChange,
    active = true,
}: Readonly<{
    text: string;
    onChange: (text: string, label?: string, group?: string) => void;
    properties: ReactNode;
    disabled?: boolean;
    controlsTarget?: HTMLElement | null;
    siteTheme?: EditorSiteTheme;
    imageAssets?: LessonImageLibrary;
    simulatorLibrary?: LessonSimulatorLibrary;
    onPreviewChange?: (preview: boolean) => void;
    active?: boolean;
}>) {
    const [preview, setPreview] = useState(false);
    const value = useMemo(() => parseDocument(text), [text]);
    // Structural safety is distinct from cross-field publication validity.
    const numeric = useMemo(() => projectAuthoringNumbers(value), [value]);
    const changeNumber = useCallback(
        (path: readonly (string | number)[], raw: string | number) =>
            onChange(JSON.stringify(replacePath(value, path, raw), null, 2)),
        [value, onChange],
    );
    const numberContext = useMemo(() => ({ value, change: changeNumber }), [value, changeNumber]);
    const renderable = useMemo(
        () => slideDocumentStructureSchema.safeParse(numeric.projected),
        [numeric.projected],
    );
    const upgraded = useMemo(() => {
        if (!renderable.success) return null;
        try {
            return migrateLessonDocumentGrids(renderable.data);
        } catch {
            return renderable.data;
        } // Preserve the original draft if a migration cannot validate.
    }, [renderable]);
    const submittedMigration = useRef<string | null>(null);
    useEffect(() => {
        if (
            disabled ||
            !renderable.success ||
            !upgraded ||
            upgraded === renderable.data ||
            submittedMigration.current === text
        )
            return;
        submittedMigration.current = text;
        onChange(JSON.stringify(numeric.preserve(upgraded), null, 2), 'Bootstrap grid updated');
    }, [disabled, renderable, upgraded, text, numeric, onChange]);
    const strict = slideDocumentSchema.safeParse(value);
    const canRender = renderable.success;
    const document = upgraded;
    const jsonEditor = (
        <JsonTextEditor
            ariaLabel="Lesson content JSON"
            value={text}
            onChange={onChange}
            disabled={disabled || preview}
        />
    );
    return (
        <CanvasThemeProvider editor="lesson">
            <LessonSimulatorLibraryContext.Provider value={simulatorLibrary ?? null}>
                <LessonImageLibraryContext.Provider value={imageAssets ?? null}>
                    <fieldset disabled={disabled} className="border-0 p-0 m-0">
                        {!canRender && (
                            <div role="alert" className="alert alert-warning">
                                The slide JSON is incomplete or invalid. Your draft text is
                                preserved. Correct it to resume Canvas editing.
                                {!strict.success && (
                                    <ul>
                                        {validationIssueRows(strict.error.issues).map(
                                            ({ issue, key }) => (
                                                <li key={key}>
                                                    {issue.path.join(' → ')}: {issue.message}
                                                </li>
                                            ),
                                        )}
                                    </ul>
                                )}
                            </div>
                        )}
                        {!canRender
                            ? jsonEditor
                            : document && (
                                  <AuthoringNumbers.Provider value={numberContext}>
                                      <LessonSlides
                                          active={active}
                                          {...(controlsTarget === undefined
                                              ? {}
                                              : { controlsTarget: controlsTarget })}
                                          {...(siteTheme === undefined
                                              ? {}
                                              : { siteTheme: siteTheme })}
                                          onPreviewChange={(value) => {
                                              setPreview(value);
                                              onPreviewChange?.(value);
                                          }}
                                          document={document}
                                          properties={properties}
                                          jsonEditor={jsonEditor}
                                          validationIssues={
                                              strict.success ? [] : strict.error.issues
                                          }
                                          onChange={(next, label, group) =>
                                              onChange(
                                                  JSON.stringify(numeric.preserve(next), null, 2),
                                                  label,
                                                  group,
                                              )
                                          }
                                      />
                                  </AuthoringNumbers.Provider>
                              )}
                    </fieldset>
                </LessonImageLibraryContext.Provider>
            </LessonSimulatorLibraryContext.Provider>
        </CanvasThemeProvider>
    );
}
