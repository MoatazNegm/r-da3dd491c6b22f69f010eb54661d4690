// Which sent part stands for which stored part, for parts without an id. See CONTRACT.md.
// stored, sent: [{ part, line, place }]; checked: the stored parts the caller asks about. Returns Map(stored part -> index in sent).
import { createHash } from 'node:crypto';

const KEY = ['poNumber', 'description'];
const SERVER = ['source', 'status', 'sendPoId', 'allocatedFromStockOrderId', 'allocatedFromStockCompId'];
const TERMS = ['quantity', 'unitCost', 'taxPercent', 'supplierId'];
const EMPTY = '~';

const isEmpty = (v) => v === undefined || v === null || v === '';

// The text of a value that holds no other values; undefined for the ones that do.
const single = (v) => {
    if (isEmpty(v)) return EMPTY;
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'bigint') return JSON.stringify(String(v));
    if (typeof v !== 'object') return `${typeof v}:${JSON.stringify(String(v))}`;
    if (v instanceof Date) return `date:${v.getTime()}`;
};

// The end of an object or list: what is written there, and which one is left.
class End {
    constructor(of, mark) {
        this.of = of;
        this.mark = mark;
    }
}

// A value as a text: two values are equal when their texts are. Walked with an own stack, so no depth of nesting throws.
const text = (value) => {
    let out = '';
    const open = new Map(); // the objects we are inside of
    // What is still to be written, the next one last: a text as it is, an object or list to walk, or its End.
    const todo = [single(value) ?? value];
    while (todo.length) {
        const v = todo.pop();
        if (typeof v === 'string') {
            out += v;
        } else if (v instanceof End) {
            out += v.mark;
            open.delete(v.of);
        } else if (open.has(v)) {
            out += `@${open.get(v)}`;
        } else {
            open.set(v, open.size);
            if (Array.isArray(v) || v instanceof Set || v instanceof Map) {
                out += `${v.constructor?.name}[`;
                todo.push(new End(v, ']'));
                const items = Array.from(v);
                for (let i = items.length - 1; i >= 0; i--) {
                    todo.push(single(items[i]) ?? items[i]);
                    if (i) todo.push(',');
                }
            } else {
                out += '{';
                todo.push(new End(v, '}'));
                const names = Object.keys(v).sort().filter((name) => !isEmpty(v[name]));
                for (let i = names.length - 1; i >= 0; i--) {
                    const x = v[names[i]];
                    todo.push(single(x) ?? x, `${i ? ',' : ''}${JSON.stringify(names[i])}:`);
                }
            }
        }
    }
    return out;
};

// A long text as its digest, for use in a Map key. V8 hashes a text of more than 16383 characters by its length alone,
// so long keys of one length all collide and every lookup compares them one by one. No digest is like a short text:
// those all hold one of " : [ { ~ @.
const short = (s) => (s.length > 64 ? createHash('sha256').update(s).digest('base64') : s);

// The texts one part is compared by: its key, and one for each of the three steps. Each is short.
const describe = ({ part, line, place }) => {
    const plain = { ...part };
    for (const name of ['source', 'status']) {
        if (typeof plain[name] === 'string') plain[name] = plain[name].trim().toLowerCase();
    }
    const fields = new Map([...KEY, ...SERVER, ...TERMS].map((name) => [name, short(text(plain[name]))]));
    const of = (names) => names.map((name) => fields.get(name)).join('|');
    return {
        part,
        key: of(KEY),
        steps: [short(text(plain)), of([...KEY, ...SERVER, ...TERMS]), of([...KEY, ...SERVER])],
        spot: short(JSON.stringify([line, place])),
        line: short(JSON.stringify(line)),
    };
};

// Same line and place, then same line, then any line.
const ROUNDS = [(e) => e.spot, (e) => e.line, () => ''];

export const pairLooseParts = (stored, sent, checked) => {
    const out = new Map(), used = new Set();
    const from = stored.map(describe), to = sent.map(describe);

    // One round: each of `parts` that has no partner takes the first free sent part with the same bucket name.
    const round = (parts, name) => {
        const buckets = new Map();
        to.forEach((e, i) => {
            if (used.has(i)) return;
            const id = name(e);
            if (!buckets.has(id)) buckets.set(id, { list: [], next: 0 });
            buckets.get(id).list.push(i);
        });
        for (const e of parts) {
            const bucket = !out.has(e.part) && buckets.get(name(e));
            if (!bucket || bucket.next >= bucket.list.length) continue;
            const i = bucket.list[bucket.next++];
            used.add(i);
            out.set(e.part, i);
        }
    };

    for (let step = 0; step < 3; step++) {
        for (const at of ROUNDS) round(from, (e) => `${e.steps[step]}\n${at(e)}`);
    }

    // What is left: only the checked parts, by the key alone.
    const byPart = new Map(from.map((e) => [e.part, e]));
    const asked = checked.map((p) => byPart.get(p)).filter(Boolean);
    for (const at of ROUNDS) round(asked, (e) => `${e.key}\n${at(e)}`);
    return out;
};
