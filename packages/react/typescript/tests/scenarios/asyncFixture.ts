export function deferred<T>() {
    let accept: ((value: T) => void) | undefined;
    let decline: ((reason: unknown) => void) | undefined;
    const promise = new Promise<T>((resolve, reject) => {
        accept = resolve;
        decline = reject;
    });
    return {
        promise,
        resolve(value: T) {
            if (!accept) throw new Error('Missing deferred resolver');
            accept(value);
        },
        reject(reason: unknown) {
            if (!decline) throw new Error('Missing deferred rejection');
            decline(reason);
        },
    };
}
