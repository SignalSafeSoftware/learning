/** Keep the asynchronous client contract while executing each in-memory request immediately. */
export function sampleRequest<T>(operation: () => T): Promise<T> {
    try {
        return Promise.resolve(operation());
    } catch (error) {
        return Promise.reject(error);
    }
}
