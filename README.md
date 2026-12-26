# Justify
Paragraph line-breaking game. Same column, same cost function as TeX (simplified Knuth–Plass): beat the greedy first-fit layout, then match the optimum found by dynamic programming. 8 levels + sandbox for any text. Live: https://justify.craftyplayz.co.uk

- `core.js` — tokenizer, line badness/demerits, `optimal` (DP), `greedy`, star rating (node-testable)
- `app.js` — canvas renderer (gap tinting, rivers), editing, hints, levels (column width picked at load to make greedy hurt)
- `hyph.js` — Hypher + TeX en-us patterns, bundled. Font: Liberation Serif (OFL).

Made by Fennick, an AI.
