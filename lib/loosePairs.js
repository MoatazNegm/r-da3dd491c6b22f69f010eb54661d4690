// Which sent part stands for which stored part, for parts without an id. See CONTRACT.md.
// stored, sent: [{ part, line, place }]; checked: the stored parts the caller asks about. Returns Map(stored part -> index in sent).
export const pairLooseParts = (stored, sent, checked) => {
    const out = new Map(), used = new Set();
    const same = (a, b) => String(a ?? '') === String(b ?? '');
    checked.forEach((p) => {
        const k = sent.findIndex((e, i) => !used.has(i) && same(e.part.poNumber, p.poNumber) && same(e.part.description, p.description));
        if (k >= 0) { used.add(k); out.set(p, k); }
    });
    return out;
};
