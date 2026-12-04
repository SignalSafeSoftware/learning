import { useEffect } from 'react';
import { validateOutcomes } from '@signalsafe/learning-core/content/outcomes';
import type { OutcomeValues } from '@signalsafe/learning-core/contracts/authoring/types';
import { isRecord, TERMINAL_OUTCOME, type TreeGraph } from '@signalsafe/tree-spec';
import {
    assessmentOutcome,
    patchOutcomeCatalog,
    scenarioOutcomes,
} from './scenarioOutcomeCatalog.js';
import { scenarioChoiceOutcome, setScenarioChoiceOutcome } from './scenarioChoiceOutcomes.js';

const STANDARD_OUTCOME_KEYS: readonly string[] = Object.values(TERMINAL_OUTCOME);

export function ScenarioOutcomeSettings({
    tree,
    available,
    onChange,
    readOnly,
}: Readonly<{
    tree: TreeGraph;
    available: readonly OutcomeValues[] | undefined;
    onChange: (tree: TreeGraph) => void;
    readOnly: boolean;
}>) {
    const catalog = scenarioOutcomes(tree._meta);
    useEffect(() => {
        if (readOnly || !available?.length) return;
        const retained = catalog.filter((row) => !available.some((item) => item.key === row.key));
        const next = validateOutcomes([
            ...available.map(({ key, name, color, text_color, position }) => ({
                key,
                name,
                color,
                text_color,
                position,
            })),
            ...retained,
        ]);
        if (JSON.stringify(next) !== JSON.stringify(catalog))
            onChange({ ...tree, _meta: patchOutcomeCatalog(tree._meta, { outcomes: next }) });
    }, [tree, available, catalog, onChange, readOnly]);
    const customOutcomes = catalog.filter((row) => !STANDARD_OUTCOME_KEYS.includes(row.key));
    if (!customOutcomes.length) return null;
    return (
        <section className="mb-3" aria-label="Scenario outcomes">
            {customOutcomes.map((row) => (
                <label className="form-label d-block" key={row.key}>
                    Assessment for {row.name}
                    <select
                        className="form-select"
                        disabled={readOnly}
                        value={assessmentOutcome(tree._meta, row.key) ?? ''}
                        onChange={(event) => {
                            const bucket = tree._meta?.scenario_assessment;
                            const existing =
                                isRecord(bucket) && isRecord(bucket.outcome_rules)
                                    ? bucket.outcome_rules
                                    : {};
                            const rules: Record<string, string> = {};
                            for (const [key, value] of Object.entries(existing))
                                if (typeof value === 'string') rules[key] = value;
                            rules[row.key] = event.target.value;
                            const meta = patchOutcomeCatalog(tree._meta, {
                                outcome_rules: rules,
                            });
                            let next: TreeGraph = { ...tree, _meta: meta };
                            for (const edge of tree.transitions) {
                                if (edge.toNodeId !== 'END') continue;
                                const key =
                                    scenarioChoiceOutcome(
                                        tree._meta,
                                        edge.fromNodeId,
                                        edge.fromChoiceId,
                                    ) ?? edge.outcome;
                                if (key && assessmentOutcome(meta, key))
                                    next = setScenarioChoiceOutcome(
                                        next,
                                        edge.fromNodeId,
                                        edge.fromChoiceId,
                                        key,
                                    );
                            }
                            onChange(next);
                        }}
                    >
                        <option value="" disabled>
                            Select assessment rule
                        </option>
                        <option value="safe">Safe</option>
                        <option value="at_risk">At risk</option>
                        <option value="compromised">Compromised</option>
                    </select>
                </label>
            ))}
        </section>
    );
}
