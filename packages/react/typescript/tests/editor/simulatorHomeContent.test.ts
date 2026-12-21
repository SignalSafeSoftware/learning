import { expect, it, vi } from 'vitest';
import { readHomeContent } from '@signalsafe/simulator-editor-react/simulatorHomeContent';
import { emptySimulatorStore } from '@signalsafe/simulator-core/apps/contracts';
import {
    simulatorHomeContent,
    simulatorHomeContentValue,
} from '../../src/simulators/preview/simulatorHomeContent.js';
import { simulatorPreviewData } from '../../src/simulators/preview/simulatorPreviewData.js';
import { createSimulatorPreviewStore } from '../../src/simulators/preview/simulatorPreviewStore.js';
it('reads authored Home data after serialization and seeds the isolated preview', async () => {
    const home = readHomeContent({});
    const now = '2026-11-09T10:00:00Z';
    home.vault.items = [
        {
            id: 'one',
            title: 'Note',
            folder: 'Training',
            type: 'note',
            username: '',
            value: '',
            site: '',
            notes: 'Fictional',
            createdAt: now,
            updatedAt: now,
        },
    ];
    home.vault.folders.push('Training');
    home.settings.appearance = { background: '#112233', accent: '#abcdef' };
    const document = JSON.parse(
        JSON.stringify({
            content_json: { retained: true, simulator_home: home },
            simulator_json: {
                entry_point: { app: 'home', screen: 'home' },
                home: { home: { widgets: [{ id: 'old', label: 'Preserved' }] } },
            },
        }),
    );
    expect(simulatorHomeContent(document)).toEqual(home);
    const data = simulatorPreviewData(document);
    expect(data.secrets[0]?.title).toBe('Note');
    expect(data.vaultFolders).toContain('Training');
    const store = createSimulatorPreviewStore(emptySimulatorStore(), vi.fn());
    store.updateAuthored(data);
    expect((await store.page('secrets', {})).records).toEqual(home.vault.items);
    const changed = { ...data, secrets: [{ ...home.vault.items[0]!, title: 'Updated' }] };
    store.updateAuthored(changed);
    expect((await store.get('secrets', 'one'))?.title).toBe('Updated');
    store.updateAuthored({ ...data, secrets: [] });
    expect((await store.page('secrets', {})).records).toEqual([]);
    expect(document.simulator_json.home.home.widgets[0].label).toBe('Preserved');
});
it('keeps malformed authored data available for repair and uses an empty safe preview', () => {
    const document = { content_json: { simulator_home: { vault: 'invalid' } } };
    expect(simulatorHomeContentValue(document)).toEqual({ vault: 'invalid' });
    expect(simulatorHomeContent(document).vault.items).toEqual([]);
});
