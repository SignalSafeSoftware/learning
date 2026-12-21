import { ContentHttpError } from './client.js';

export function isAbortedRequest(error: unknown): boolean {
    return error instanceof DOMException && error.name === 'AbortError';
}

export function isStaffConflict(error: unknown): boolean {
    return error instanceof ContentHttpError && error.status === 409;
}
