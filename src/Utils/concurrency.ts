// src/Utils/concurrency.ts
export async function runWithConcurrency<T>(
    items: T[],
    concurrency: number,
    worker: (item: T, index: number) => Promise<void>
): Promise<void> {
    const limit = Math.max(1, concurrency | 0);
    let index = 0;

    const runners = new Array(limit).fill(0).map(async () => {
        while (true) {
            const i = index++;
            if (i >= items.length) break;
            await worker(items[i], i);
        }
    });

    await Promise.all(runners);
}
