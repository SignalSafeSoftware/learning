import { renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useLearningHost } from '../../src/delivery/LearningHost.js';
it('requires an explicit host provider for learner delivery slots and errors', () => {
    expect(() => renderHook(() => useLearningHost())).toThrow(
        'Learning delivery requires a LearningHostContext provider.',
    );
});
