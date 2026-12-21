import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LearnerScore } from '../../src/delivery/LearnerScore.js';

const score = {
    total: 0,
    awareness: -3,
    verification: 7,
    impulse_control: 1,
    damage_containment: 2,
};
describe('customer maintained assessment score presentation', () => {
    it('keeps all server-owned dimensions and signed values in a named score group', () => {
        render(<LearnerScore score={score} label="Attempt score" />);
        const group = screen.getByRole('region', { name: 'Attempt score' });
        for (const label of [
            'Total',
            'Awareness',
            'Verification',
            'Impulse control',
            'Damage containment',
        ]) {
            expect(within(group).getByText(label)).toBeInTheDocument();
        }
        for (const value of Object.values(score))
            expect(within(group).getByText(String(value))).toBeInTheDocument();
    });
    it('keeps decision and attempt scores separately named', () => {
        render(
            <>
                <LearnerScore score={score} label="Attempt score" />
                <LearnerScore score={{ ...score, total: 9 }} label="Decision 1 score" />
            </>,
        );
        expect(
            within(screen.getByRole('region', { name: 'Attempt score' })).getByText('0'),
        ).toBeInTheDocument();
        expect(
            within(screen.getByRole('region', { name: 'Decision 1 score' })).getByText('9'),
        ).toBeInTheDocument();
    });
    it('renders full persisted signed-integer score bounds without truncation', () => {
        render(
            <LearnerScore
                score={{ ...score, total: -2147483648, verification: 2147483647 }}
                label="Imported decision score"
            />,
        );
        const group = screen.getByRole('region', { name: 'Imported decision score' });
        expect(within(group).getByText('-2147483648')).toBeInTheDocument();
        expect(within(group).getByText('2147483647')).toBeInTheDocument();
    });
});
