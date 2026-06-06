"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runWithConcurrency = runWithConcurrency;
// src/Utils/concurrency.ts
async function runWithConcurrency(items, concurrency, worker) {
    const limit = Math.max(1, concurrency | 0);
    let index = 0;
    const runners = new Array(limit).fill(0).map(async () => {
        while (true) {
            const i = index++;
            if (i >= items.length)
                break;
            await worker(items[i], i);
        }
    });
    await Promise.all(runners);
}
//# sourceMappingURL=concurrency.js.map