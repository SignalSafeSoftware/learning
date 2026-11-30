import { useState } from 'react';
import NavModule from '#bootstrap/Nav';
const Nav = NavModule.default ?? NavModule;
import { fireEvent, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
    ScenarioGraphTabs,
    type ScenarioGraphView,
} from '../../src/scenarios/ScenarioGraphTabs.js';
import { renderAuthoring } from '../authoring/authoringRenderFixture.js';
it('defaults to Canvas without properties and keeps local JSON navigation', () => {
    renderAuthoring(
        <ScenarioGraphTabs
            canvas={<p>Canvas contents</p>}
            json={<textarea aria-label="Exact authored JSON" />}
        />,
    );
    expect(screen.getByRole('tab', { name: 'Canvas' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('tab', { name: 'Properties' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'JSON' }));
    expect(screen.getByRole('tab', { name: 'JSON' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText('Exact authored JSON')).toBeVisible();
});
it('uses host page authority and reveals JSON actions only in the JSON view', () => {
    const changed = vi.fn<(view: ScenarioGraphView) => void>();
    function Host() {
        const [view, setView] = useState<ScenarioGraphView>('properties');
        return (
            <ScenarioGraphTabs
                properties={<p>Owned metadata</p>}
                canvas={<p>Graph contents</p>}
                json={<p>Exact graph JSON</p>}
                jsonActions={<button>Copy authored JSON</button>}
                view={view}
                onViewChange={(next) => {
                    changed(next);
                    setView(next);
                }}
            />
        );
    }
    renderAuthoring(<Host />);
    expect(screen.getByRole('tab', { name: 'Properties' })).toHaveAttribute(
        'aria-selected',
        'true',
    );
    expect(screen.queryByRole('button', { name: 'Copy authored JSON' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Canvas' }));
    fireEvent.click(screen.getByRole('tab', { name: 'JSON' }));
    expect(changed.mock.calls).toEqual([['canvas'], ['markup']]);
    expect(screen.getByRole('button', { name: 'Copy authored JSON' })).toBeVisible();
    fireEvent.click(screen.getByRole('tab', { name: 'Properties' }));
    expect(screen.getByText('Owned metadata')).toBeVisible();
});
it('ignores unrelated navigation keys from a host JSON action slot', () => {
    const changed = vi.fn();
    renderAuthoring(
        <ScenarioGraphTabs
            canvas={<p>Graph canvas</p>}
            json={<p>Exact JSON</p>}
            jsonActions={<Nav.Link eventKey="export">Export authored JSON</Nav.Link>}
            view="markup"
            onViewChange={changed}
        />,
    );
    fireEvent.click(screen.getByText('Export authored JSON'));
    expect(changed).not.toHaveBeenCalled();
    expect(screen.getByRole('tab', { name: 'JSON' })).toHaveAttribute('aria-selected', 'true');
});
