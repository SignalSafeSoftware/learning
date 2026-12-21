import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import {
    OutcomeColorPreview,
    outcomeColorLabel,
} from '../../src/authoring/outcomeColorPresentation.js';
it.each([
    ['#198754', 'Success'],
    ['#DC3545', 'Danger'],
    ['#fd7e14', 'Orange'],
    ['#fff', 'White'],
    ['#a1b2c3', '#a1b2c3'],
    [null, 'Auto'],
])('labels %s as %s', (value, label) => {
    expect(outcomeColorLabel(value)).toBe(label);
});
it('shows a custom color without replacing its value', () => {
    render(<OutcomeColorPreview value="#a1b2c3" />);
    expect(screen.getByText('#a1b2c3')).toHaveAttribute('title', '#a1b2c3');
    expect(document.querySelector('[aria-hidden]')).toHaveStyle({ backgroundColor: '#a1b2c3' });
});
