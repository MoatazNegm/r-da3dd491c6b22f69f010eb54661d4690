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

// Entries on chosen lines: each row is [line, part]; the place counts the parts of that line.
const lines = (...rows) => {
    const seen = new Map();
    return rows.map(([line, p]) => {
        const place = seen.get(line) ?? 0;
        seen.set(line, place + 1);
        return { part: p, line, place };
    });
};
// The partner index of each stored part, in the order of `stored`.
const partners = (stored, sent, checked = stored.map((e) => e.part)) => {
    const got = pairLooseParts(stored, sent, checked);
    return stored.map((e) => got.get(e.part));
};

test('the example of the contract in both orders', () => {
    const a = part({ allocatedFromStockOrderId: 'S1' }), b = part();
    for (const checked of [[b], [a], [a, b], [b, a]]) {
        assert.deepEqual(partners(at(a, b), at({ ...a }, { ...b }), checked), [0, 1]);
        assert.deepEqual(partners(at(b, a), at({ ...b }, { ...a }), checked), [0, 1]);
        assert.deepEqual(partners(at(a, b), at({ ...b }, { ...a }), checked), [1, 0]);
    }
});
test('the example of the contract on two lines', () => {
    const a = part({ allocatedFromStockOrderId: 'S1' }), b = part();
    const stored = lines(['line:1', a], ['line:2', b]);
    assert.deepEqual(partners(stored, lines(['line:1', { ...a }], ['line:2', { ...b }]), [b]), [0, 1]);
    assert.deepEqual(partners(stored, lines(['line:2', { ...b }], ['line:1', { ...a }]), [b]), [1, 0]);
});
test('a part without a status before an ordered one', () => {
    const a = part({ status: '' }), b = part();
    assert.deepEqual(partners(at(a, b), at({ ...a }, { ...b }), [b]), [0, 1]);
    assert.deepEqual(partners(at(a, b), at({ ...b }, { ...a }), [b]), [1, 0]);
});
test('two parts that changed lines', () => {
    const a = part({ notes: 'first' }), b = part({ notes: 'second' });
    const stored = lines(['line:1', a], ['line:2', b]);
    assert.deepEqual(partners(stored, lines(['line:1', { ...b }], ['line:2', { ...a }])), [1, 0]);
});
test('one of two parts left out', () => {
    const a = part({ allocatedFromStockOrderId: 'S1' }), b = part();
    assert.deepEqual(partners(at(a, b), at({ ...b }), [b]), [undefined, 0]);
    assert.deepEqual(partners(at(a, b), at({ ...a }), [b]), [0, undefined]);
    // alike in everything: the one in the same place keeps its partner
    const c = part(), d = part();
    assert.deepEqual(partners(at(c, d), at({ ...c })), [0, undefined]);
});
test('a changed term on one of two look-alikes', () => {
    const a = part({ allocatedFromStockOrderId: 'S1' }), b = part();
    assert.deepEqual(partners(at(a, b), at({ ...b, quantity: 9 }, { ...a }), [b]), [1, 0]);
    const c = part(), d = part();
    assert.deepEqual(partners(at(c, d), at({ ...c, quantity: 9 }, { ...d }), [c]), [0, 1]);
});
test('a changed server field on one of two look-alikes', () => {
    const a = part({ allocatedFromStockOrderId: 'S1' }), b = part();
    const sent = at({ ...a }, { ...b, status: 'RECEIVED' });
    assert.deepEqual(partners(at(a, b), sent, [b]), [0, 1]);
    // a part that is not checked gets no partner whose server fields differ
    assert.deepEqual(partners(at(a, b), sent, [a]), [0, undefined]);
    assert.deepEqual(partners(at(a, b), sent, []), [0, undefined]);
});
test('the more alike go first, and left-over parts follow the order of checked', () => {
    const a = part({ notes: 'x' }), b = part({ notes: 'y' });
    assert.deepEqual(partners(at(a, b), at({ ...b }, { ...a, notes: 'z' })), [1, 0]);
    const c = part(), d = part();
    const stored = lines(['line:1', c], ['line:2', d]);
    const sent = lines(['line:3', part({ status: 'RECEIVED' })]);
    assert.deepEqual(partners(stored, sent, [d, c]), [undefined, 0]);
});
test('only parts with the same key are partners', () => {
    const a = part();
    assert.deepEqual(partners(at(a), at(part({ poNumber: 'PO-2' }))), [undefined]);
    assert.deepEqual(partners(at(a), at(part({ description: 'nut' }))), [undefined]);
});
test('parts alike in everything keep their line and place', () => {
    const stored = lines(['line:1', part()], ['line:2', part()], ['line:1', part()]);
    const sent = lines(['line:2', part()], ['line:1', part()], ['line:1', part()]);
    assert.deepEqual(partners(stored, sent), [1, 0, 2]);
});
test('an empty checked still pairs the equal parts', () => {
    const a = part(), b = part({ status: 'RECEIVED' });
    assert.deepEqual(partners(at(a), at({ ...a }), []), [0]);
    assert.deepEqual(partners(at(a), at(b), []), [undefined]);
});

// Each stored part has a look-alike standing before its own sent part: only a true equality finds the second one.
const equal = (name, one, other) => test(`equal: ${name}`, () => {
    const a = part(one);
    assert.deepEqual(partners(lines(['line:1', a]), lines(['line:2', part({ ...other, notes: 'other' })], ['line:3', part(other)])), [1]);
});
equal('a missing field and an empty text', {}, { notes: '' });
equal('a missing field and null', {}, { sendPoId: null });
equal('undefined and null', { supplierId: undefined }, { supplierId: null });
equal('a number and its text', { quantity: 4 }, { quantity: '4' });
equal('source and status without capitals and outer spaces', {}, { source: ' procurement ', status: 'Ordered ' });
equal('objects and lists by content', { dates: [{ a: 1, b: 2 }] }, { dates: [{ b: '2', a: 1, c: null }] });

test('different contents of a list are not equal', () => {
    const a = part({ dates: [1, 2] });
    assert.deepEqual(partners(at(a), at(part({ dates: [2, 1] }), part({ dates: [1, 2] }))), [1]);
});
test('the order of the fields does not matter', () => {
    const a = part({ notes: 'n' });
    const turned = Object.fromEntries(Object.entries(a).reverse());
    assert.deepEqual(partners(at(a), lines(['line:2', part()], ['line:3', turned])), [1]);
});
test('odd values do not throw', () => {
    const loop = { n: 1 };
    loop.self = loop;
    const a = part({ notes: loop, receivedQty: Symbol('q'), description: ['bolt'], status: ['x'], dates: Object.create(null) });
    assert.deepEqual(partners(at(a), at({ ...a })), [0]);
});
test('nothing that is handed in is changed', () => {
    const freeze = (v) => {
        Object.values(v).filter((x) => x && typeof x === 'object').forEach(freeze);
        return Object.freeze(v);
    };
    const a = part({ status: ' Ordered ', dates: [2, 1] }), b = part();
    const stored = freeze(at(a, b)), sent = freeze(at(part(), part({ status: 'ordered', dates: [2, 1] })));
    const checked = Object.freeze([b, a]);
    const before = JSON.stringify([stored, sent, checked]);
    assert.deepEqual(partners(stored, sent, checked), [1, 0]);
    assert.equal(JSON.stringify([stored, sent, checked]), before);
});
test('2000 parts with one key take well under 2 seconds', { timeout: 2000 }, () => {
    const many = (status) => at(...Array.from({ length: 2000 }, (_, i) => part({ status, notes: `n${i % 7}` })));
    for (const status of ['ORDERED', 'RECEIVED']) {
        const got = pairLooseParts(many('ORDERED'), many(status), []);
        assert.equal(got.size, status === 'ORDERED' ? 2000 : 0);
    }
    const stored = many('ORDERED');
    const started = process.hrtime.bigint();
    assert.equal(pairLooseParts(stored, many('RECEIVED'), stored.map((e) => e.part)).size, 2000);
    assert.ok(process.hrtime.bigint() - started < 2_000_000_000n);
});

// Rule 8 with long fields: texts over 16383 characters that have one length and differ only at their end.
const long = (i) => 'x'.repeat(17000) + String(i).padStart(4, '0');
for (const name of ['notes', 'poNumber']) {
    test(`2000 parts with a long ${name} take well under 2 seconds`, () => {
        const many = (status) => at(...Array.from({ length: 2000 }, (_, i) => part({ status, [name]: long(i) })));
        const stored = many('ORDERED'), sent = at(...many('RECEIVED').map((e) => e.part).reverse());
        const started = process.hrtime.bigint();
        const got = pairLooseParts(stored, sent, stored.map((e) => e.part));
        assert.ok(process.hrtime.bigint() - started < 2_000_000_000n);
        // `notes` is not in the key, so its parts go by line and place; a `poNumber` of its own finds its one partner
        assert.deepEqual(stored.map((e) => got.get(e.part)), stored.map((_, i) => (name === 'notes' ? i : 1999 - i)));
    });
}
test('long fields that differ only at their end are not equal', () => {
    for (const name of ['notes', 'sendPoId', 'quantity', 'description']) {
        const a = part({ [name]: long(1) });
        assert.deepEqual(partners(at(a), lines(['line:2', part({ [name]: long(2) })], ['line:3', part({ [name]: long(1) })])), [1]);
    }
});
test('deeply nested values do not throw and are compared by content', () => {
    // lists and objects in turns, 10000 deep
    const deep = (end) => {
        let v = end;
        for (let i = 0; i < 10000; i++) v = i % 2 ? [v] : { in: v };
        return v;
    };
    for (const name of ['notes', 'status', 'quantity', 'description']) {
        const a = part({ [name]: deep(1) });
        assert.deepEqual(partners(at(a), lines(['line:2', part({ [name]: deep(2) })], ['line:3', part({ [name]: deep('1') })])), [1]);
    }
});
