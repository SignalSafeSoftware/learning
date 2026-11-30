import type { ChangeEvent } from 'react';
import FormModule from '#bootstrap/Form';
const Form = FormModule.default ?? FormModule;
import type { EditorNode } from '@signalsafe/tree-spec-editor-core';
import {
    DEFAULT_GRAPH_NODE_WIDTH,
    getEditorHints,
    patchEditorHints,
} from '@signalsafe/tree-spec-editor-core';

export interface NodeAppearanceFieldsProps {
    node: EditorNode;
    isPublished?: boolean;
    onUpdateNode: (patch: Partial<EditorNode>) => void;
}

function parseNumberInput(value: string): number | undefined {
    if (value.trim() === '') return undefined;
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? n : undefined;
}

function parseFontWeightSelect(value: string): string | number | undefined {
    if (value === '') return undefined;
    if (value === 'normal' || value === 'bold') return value;
    return Number(value);
}

export default function NodeAppearanceFields({
    node,
    isPublished = false,
    onUpdateNode,
}: Readonly<NodeAppearanceFieldsProps>) {
    const editor = getEditorHints(node);

    const updateEditor = (patch: Parameters<typeof patchEditorHints>[1]) => {
        const next = patchEditorHints(node, patch);
        onUpdateNode({
            render_hints: next.render_hints,
            ...(next.position === undefined ? {} : { position: next.position }),
        });
    };

    return (
        <>
            <div className="signalsafe-node-appearance-grid">
                <div className="signalsafe-node-appearance-field">
                    <Form.Group controlId={`node-background-${node.id}`}>
                        <Form.Label className="small mb-1">Background</Form.Label>
                        <Form.Control
                            type="color"
                            className="graph-editor-appearance-color-input"
                            value={editor.backgroundColor ?? '#ffffff'}
                            disabled={isPublished}
                            onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                updateEditor({ backgroundColor: e.target.value })
                            }
                        />
                    </Form.Group>
                </div>
                <div className="signalsafe-node-appearance-field">
                    <Form.Group controlId={`node-foreground-${node.id}`}>
                        <Form.Label className="small mb-1">Text color</Form.Label>
                        <Form.Control
                            type="color"
                            className="graph-editor-appearance-color-input"
                            value={editor.foregroundColor ?? '#212529'}
                            disabled={isPublished}
                            onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                updateEditor({ foregroundColor: e.target.value })
                            }
                        />
                    </Form.Group>
                </div>
            </div>

            <div className="signalsafe-node-appearance-grid">
                <div className="signalsafe-node-appearance-field">
                    <Form.Group controlId={`node-font-size-${node.id}`}>
                        <Form.Label className="small mb-1">Font size</Form.Label>
                        <Form.Control
                            type="number"
                            min={1}
                            value={editor.fontSize ?? ''}
                            placeholder="Default"
                            disabled={isPublished}
                            onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                updateEditor({ fontSize: parseNumberInput(e.target.value) })
                            }
                        />
                    </Form.Group>
                </div>
                <div className="signalsafe-node-appearance-field">
                    <Form.Group controlId={`node-font-weight-${node.id}`}>
                        <Form.Label className="small mb-1">Font weight</Form.Label>
                        <Form.Select
                            value={String(editor.fontWeight ?? '')}
                            disabled={isPublished}
                            onChange={(e: ChangeEvent<HTMLSelectElement>) => {
                                const v = e.target.value;
                                updateEditor({ fontWeight: parseFontWeightSelect(v) });
                            }}
                        >
                            <option value="">Default</option>
                            <option value="normal">Normal</option>
                            <option value="bold">Bold</option>
                            <option value="600">600</option>
                            <option value="700">700</option>
                        </Form.Select>
                    </Form.Group>
                </div>
                <div className="signalsafe-node-appearance-field">
                    <Form.Group controlId={`node-text-align-${node.id}`}>
                        <Form.Label className="small mb-1">Text align</Form.Label>
                        <Form.Select
                            value={editor.textAlign ?? ''}
                            disabled={isPublished}
                            onChange={(e: ChangeEvent<HTMLSelectElement>) => {
                                const v = e.target.value;
                                updateEditor({
                                    textAlign:
                                        v === 'left' || v === 'center' || v === 'right'
                                            ? v
                                            : undefined,
                                });
                            }}
                        >
                            <option value="">Default</option>
                            <option value="left">Left</option>
                            <option value="center">Center</option>
                            <option value="right">Right</option>
                        </Form.Select>
                    </Form.Group>
                </div>
            </div>

            <Form.Group className="mb-3" controlId={`node-font-family-${node.id}`}>
                <Form.Label className="small mb-1">Font family</Form.Label>
                <Form.Control
                    type="text"
                    value={editor.fontFamily ?? ''}
                    placeholder="inherit"
                    disabled={isPublished}
                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                        updateEditor({ fontFamily: e.target.value || undefined })
                    }
                />
            </Form.Group>

            <div className="signalsafe-node-appearance-grid">
                <div className="signalsafe-node-appearance-field">
                    <Form.Group>
                        <Form.Label className="small mb-1" htmlFor={`node-text-wrap-${node.id}`}>
                            Text wrap
                        </Form.Label>
                        <Form.Select
                            id={`node-text-wrap-${node.id}`}
                            value={editor.textWrap ?? ''}
                            disabled={isPublished}
                            onChange={(e: ChangeEvent<HTMLSelectElement>) => {
                                const v = e.target.value;
                                updateEditor({
                                    textWrap: v === 'wrap' || v === 'truncate' ? v : undefined,
                                });
                            }}
                        >
                            <option value="">Wrap (default)</option>
                            <option value="wrap">Wrap</option>
                            <option value="truncate">Truncate (…)</option>
                        </Form.Select>
                    </Form.Group>
                </div>
            </div>

            <div className="signalsafe-node-appearance-grid">
                <div className="signalsafe-node-appearance-field">
                    <Form.Group controlId={`node-width-${node.id}`}>
                        <Form.Label className="small mb-1">Width (px)</Form.Label>
                        <Form.Control
                            type="number"
                            min={1}
                            value={editor.width ?? ''}
                            placeholder="Auto"
                            disabled={isPublished}
                            onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                updateEditor({ width: parseNumberInput(e.target.value) })
                            }
                        />
                        <Form.Text className="text-muted">
                            Auto uses {DEFAULT_GRAPH_NODE_WIDTH}px; use Text wrap to wrap or
                            truncate overflow.
                        </Form.Text>
                    </Form.Group>
                </div>
                <div className="signalsafe-node-appearance-field">
                    <Form.Group controlId={`node-height-${node.id}`}>
                        <Form.Label className="small mb-1">Height (px)</Form.Label>
                        <Form.Control
                            type="number"
                            min={1}
                            value={editor.height ?? ''}
                            placeholder="Auto"
                            disabled={isPublished}
                            onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                updateEditor({ height: parseNumberInput(e.target.value) })
                            }
                        />
                        <Form.Text className="text-muted">
                            Auto fits content; set a value to fix height with scroll.
                        </Form.Text>
                    </Form.Group>
                </div>
            </div>

            <Form.Check
                type="switch"
                id={`node-locked-${node.id}`}
                label="Locked (prevent drag and auto-layout)"
                checked={editor.locked === true}
                disabled={isPublished}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                    updateEditor({ locked: e.target.checked ? true : undefined })
                }
            />
        </>
    );
}
