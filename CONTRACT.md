# Contract of `lib/loosePairs.js`

```js
pairLooseParts(stored, sent, checked) // -> Map(stored part object -> index in `sent`)
```

- `stored`, `sent`: arrays of entries `{ part, line, place }`, in the order of the lines. Every `part` is a plain object without an id.
  - `line`: a text that names the line (`'line:7'`, `'pos:0'`). The same text in `stored` and `sent` is the same line.
  - `place`: a number, the how-manieth part without an id it is in that line (0, 1, 2 ...).
- `checked`: an array of part objects, each the very object of one entry of `stored`. The caller asks about these; the other stored parts only
  take part in the pairing. It may be empty.
- The answer holds the very part objects of `stored` as keys. A stored part without a partner is not in it. No index is given twice.

Fields of a part (all may be missing, `null` or `''`; numbers may be stored as text):

| group | fields |
|---|---|
| key | `poNumber`, `description` |
| server fields | `source`, `status`, `sendPoId`, `allocatedFromStockOrderId`, `allocatedFromStockCompId` |
| terms | `quantity`, `unitCost`, `taxPercent`, `supplierId` |
| others | any other field: `notes`, `receivedQty`, dates, lists ... |

Example: the first stored part was taken from stock, the second one was bought. Both are called `bolt` and name `PO-1`.

```js
const a = { description: 'bolt', poNumber: 'PO-1', source: 'PROCUREMENT', status: 'ORDERED', quantity: 4, allocatedFromStockOrderId: 'S1' };
const b = { description: 'bolt', poNumber: 'PO-1', source: 'PROCUREMENT', status: 'ORDERED', quantity: 4 };
const at = (...parts) => parts.map((part, place) => ({ part, line: 'line:1', place }));
pairLooseParts(at(a, b), at({ ...a }, { ...b }), [b]); // Map { a => 0, b => 1 }; today: Map { b => 0 }
```

How the caller uses it: for each checked part it compares the stored part with its partner and refuses the save when a server field or a term was
changed, or when there is no partner ("it would be removed"). So a wrong partner means a refused save that changed nothing, or a changed part nobody sees.
