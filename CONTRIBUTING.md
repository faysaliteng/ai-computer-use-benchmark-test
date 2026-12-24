# Contributing

Thank you for helping. The most useful things, in this order:

1. **Results** of programs you know well, on new draws. See [Share a result](README.md#share-a-result).
2. **Corrections.** Did we start your program badly, or judge something wrongly? Open an issue. If you have the
   result file and what the program printed, add them.
3. **New tasks**, and support for more systems.

## Rules for changes

- **A seed must keep its draw.** Published results hang on it. So do not add, remove or reorder a call of the dice in
  `pages/`, `desk/` or `windows/`, and do not change a sentence. `npm test` compares old draws with
  `test/fixtures/` and fails if you do.
- A new page changes every draw of 30 pages. So it comes with a new number for `--pages`, and the old numbers
  keep giving the old draws, as `--pages 26` does today.
- **Every task needs a judge that looks at what happened**, never at what the program says. Add a right solution and
  a likely wrong one to the tests.
- No logins, no payments, no CAPTCHAs, no real names or data.
- No dependencies.
- Nothing private in results or examples: no keys, no folders of yours, no mail addresses.

## Tests

```
npm test
```

They need no screen: `test/no-screen.js` makes sure that nothing can open a window while they run. If you change
`mac/look.swift`, also run `npm run test:mac-helper` on a Mac. It builds the helper and checks how it measures a
photo and a film. It opens no window either.
