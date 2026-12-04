# Editor browser regression ownership

The December 4, 2026 migration removes DeliveryPlus's synthetic content and lesson
showcases and its eight-shard browser job. Browser assertions now run against the
owning packages' canonical showcases. The Learning React Pages workflow discovers
`showcase/*.spec.ts`, builds this package, and runs Chromium on pull requests.
There are no DeliveryPlus source imports or copies of its synthetic application.

## Lesson composition regressions

`showcase/lesson-regressions.spec.ts` preserves these additional browser sequences:

| Former DeliveryPlus spec                                         | Owning coverage                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `slide-deck.spec.ts`                                             | Complete version 3 document equality through duplication, keyboard reorder, two undo steps, two redo steps, save, Preview's read-only Source, and reopening the saved draft through the actual package authoring navigation.                                                                                                                                                                                                             |
| `inspector-scroll.spec.ts`                                       | Ten site themes with an independent Sandstone canvas; painted scrollbar track/thumb colors and 14px width; body/header/card geometry; wheel scrolling leaves the inspector and header stationary.                                                                                                                                                                                                                                        |
| `command-status-bar.spec.ts`                                     | Twelve independently reported cases cover the fixed footer outside the canvas/columns on all three tabs and six canvas widths, with both host-sidebar states; scrolling isolation, upward ancestor menu, keyboard focus restoration, shortcut dialog focus and disabled Preview actions. The host sidebar correctly defines the footer's left edge. Shared command palettes and their theme/state matrix belong to content-editor-react. |
| `canvas-horizontal-scroll.spec.ts`, `editors.spec.ts`            | Six presets plus Available reset the lesson canvas origin; a tall/wide authored document scrolls without moving the toolbar or overflowing the host document; inserting a Row preserves the reset origin. Standalone scrollbar thumb dragging is covered by slide-editor-react.                                                                                                                                                          |
| `property-control-contrast.spec.ts` (native preference fields)   | `lesson-controls-contrast.spec.ts` measures all three native Canvas comboboxes at rest, hover and visible keyboard focus for ten site/canvas themes, light/dark modes and six widths (120 combinations). It retains the painted ancestor-alpha composite contrast calculation and 4.5:1 minimum.                                                                                                                                         |
| `component-picker.spec.ts` (lesson palette)                      | `lesson-picker.spec.ts` preserves Lesson/Layout/Content/Forms/Components tabs, family/card structure and icons, disabled Table row until its Table body owns insertion, actual nested insertion, mobile fixed tabstrip/scrolling and End-key focus, and dark-theme painted picker ink.                                                                                                                                                   |
| `shared-behaviors.spec.ts` (lesson collection keyboard commands) | Boundary Alt+Up, focused slide-name editing, F2 inspector focus, Ctrl+D duplication identity/focus, Alt+Up/Delete focus restoration and attempted deletion of the final remaining slide.                                                                                                                                                                                                                                                 |
| `saved-grid-migration.spec.ts` (lesson)                          | `lesson-model-regressions.spec.ts` runs legacy Group→Row/Column model migration through the real LessonEditor, preserving ordinary wrappers and authored HTML in Source.                                                                                                                                                                                                                                                                 |
| `image-row-picker.spec.ts` (lesson)                              | The model suite inserts Row→Column→Image through the actual lesson picker/adapter, edits URL/alt/caption, measures the 8/12 painted width, then duplicates the image.                                                                                                                                                                                                                                                                    |
| `shared-behaviors.spec.ts` (lesson root/Source/Preview)          | The model suite edits Slide padding/background and undoes, checks compact root and preset inventory, returns from Source by outline selection, and verifies Ctrl+Z cannot change duplicated slides in Preview; leaving Preview Source restores Canvas and exact source.                                                                                                                                                                  |
| `sidebar-panels.spec.ts`                                         | Independent left/right collapse via Enter, Space and pointer at all six canvas widths, checked choices, expanded canvas width, retained focus and exact preserved document.                                                                                                                                                                                                                                                              |

Browser diagnostics fail these migrated cases on console warnings, console errors
or uncaught page errors, including additional pages opened in their context.

## Existing coverage reused

`showcase/showcase.spec.ts` already covers real lesson inline editing, draft save,
review/publication, retained details/slides routes and browser history, enlarged
text canvas preferences, site theme changes without losing the draft, slide grip
reordering, shared chrome, 25/50/25 columns, fixed panel headers and scrolling
bodies, and host-sidebar/footer clearance. These assertions were not copied again.

Shared Bootstrap catalog, component guides, carousel/overlay clipping, painted
contrast, native theme reference checks, imported grid and component interaction
matrices belong to content-editor-react's browser suite. Standalone slide canvas
origin reset and scrollbar-thumb interaction belong to slide-editor-react.
DeliveryPlus retains its authenticated transport, permissions, routing, asset
upload and persistence/retry integration tests.

The old gallery's full-width footer was a synthetic application assumption. The
canonical learning showcase embeds the actual package workspace, so its footer
is checked against the host sidebar and viewport rather than against x=0.

The footer matrix is parameterized by canvas width and host-sidebar state rather
than putting twelve complete interaction sequences under a single 30-second test.
Each case keeps its geometry, scrolling, ancestor keyboard focus, shortcuts and
Preview assertions. Expanded cases also collapse and restore the host sidebar.
The standard browser timeout remains unchanged.
