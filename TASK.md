# Task

Change `pairLooseParts` in `lib/loosePairs.js`. It pairs the stored parts that have no id with the sent ones. Today each checked part takes the
first sent part with its PO number and description, so a look-alike that stands before it is taken for it, and a save that changed nothing is refused.
Read `CONTRACT.md` first: it has the fields, the groups and an example.

## Rules
1. Only parts with the same key (`poNumber` and `description`) can be partners. A sent part has at most one partner, and so has a stored part.
2. **Every** stored part takes part, not only the checked ones: a part the caller does not ask about must still take its own sent part.
3. The most alike go first, in three steps. Each step is done for all stored parts before the next step starts:
   1. the whole part is the same (every field);
   2. the server fields and the terms are the same;
   3. the server fields are the same.

   Inside each step there are three rounds: the same line and place, then the same line, then any line. Each round is done for all stored parts
   before the next round starts. The order of `stored` and of `sent` decides what is left equal.
4. What is still left goes to the `checked` parts only, in the order of `checked`, in the same three rounds. So the
   caller sees what was changed on them. A part that is not checked never gets a partner whose server fields differ.
5. Equal means: a missing field, `undefined`, `null` and `''` are the same; a number and its text are the same (`4` and `'4'`); `source` and `status` without
   regard to capitals and outer spaces; objects and lists by their content. The order of the fields in a part does not matter.
6. An unchanged list always gives each stored part its own sent part: the one with the same line and place. When two parts are alike in everything,
   the line and the place decide, never a guess from one of the values.
7. Nothing that is handed in is changed. Odd values (a symbol, an object that refers to itself, a list instead of a text) do not throw.
8. 2000 stored and 2000 sent parts, also when all have one key, take well under 2 seconds.

No data is deleted or changed here; the function only answers.

## Files
Change `lib/loosePairs.js` and add your tests in `test/`. No packages. The name and arguments of the function stay.

## Done when
`npm test` passes, with your own tests for: the example of the contract in both orders and on two lines; a part without a status before an ordered one; two parts
that changed lines; one of two parts left out (the other one keeps its partner, the left-out one has none); a changed term and a changed server field on
one of two look-alikes; parts alike in everything; an empty `checked`; each part of rule 5; the input unchanged; the size of rule 8.
