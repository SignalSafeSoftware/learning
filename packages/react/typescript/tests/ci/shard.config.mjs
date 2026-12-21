import base from '../../vitest.config.ts';

// Shards only collect V8 data. Each runtime replays all its blobs through the
// normal configuration, which enforces 100% per file and writes the LCOV report.
const collection = { ...base.test.coverage, reporter: [] };
delete collection.thresholds;
export default {
    ...base,
    test: { ...base.test, coverage: collection },
};
