import test from 'node:test';
import assert from 'node:assert/strict';
import { pairLooseParts } from '../lib/loosePairs.js';

const part = (m) => ({ description: 'bolt', poNumber: 'PO-1', source: 'PROCUREMENT', status: 'ORDERED', quantity: 4, unitCost: 100, ...m });
const at = (...parts) => parts.map((p, place) => ({ part: p, line: 'line:1', place }));

test('a bought part alone finds itself', () => {
    const b = part();
    assert.deepEqual([...pairLooseParts(at(b), at({ ...b }), [b])], [[b, 0]]);
});
test('a part taken from stock before a bought part keeps its own partner', () => {
    const a = part({ allocatedFromStockOrderId: 'S1' }), b = part();
    const got = pairLooseParts(at(a, b), at({ ...a }, { ...b }), [b]);
    assert.equal(got.get(b), 1);
    assert.equal(got.get(a), 0);
});
