# Tests

Browser tests for `index.html`. There is no `package.json` and nothing to install
inside the repo.

## What you need
- Node 18 or newer.
- [Playwright](https://playwright.dev) with a Chromium build. It is found
  automatically if it is installed globally or in `/opt/pw-browsers`; otherwise set
  `PLAYWRIGHT_PATH` (the playwright package folder) and/or `CHROMIUM_PATH`.
- poppler-utils (`pdfdetach`, `pdfinfo`, `pdftotext`, `pdftoppm`). They are the
  independent check that exported PDFs are valid and carry the right data.
- Optional: Python 3 with `pikepdf`, which adds the "re-saved by another PDF
  tool" checks. They are skipped if it is missing.

## Run
```
node tests/run.js          # everything
node tests/run.js unit     # one script (smoke, unit, ui, phase2, phase3, format, ai, layout, wording, chem or parts)
```
Output files (exported PDFs, screenshots) go to a temporary folder. Set
`PQ_TEST_OUT` to choose where, for example to look at the rendered pages. They are
never written into the repo.

## What each script covers
- `smoke.js`: the page loads over `file://`, no console errors, no network
  requests, Temml and mhchem work.
- `unit.js`: the pure logic on `window.PQ`: maths checking and the required notation
  list, readiness rules, payload validation against hostile input, migrations,
  merge planning, the PDF text/image rule, text widths, the PDF writer and reader
  (checked with poppler and, if present, `pikepdf` re-saves), and the reader's
  refusal of printed, foreign, truncated, corrupted and decompression-bomb files.
- `ui.js`: the app end to end with the network off: create and edit questions of
  every type, insert buttons, the unsaved-changes guard, export, wipe the
  database, import (the round trip), conflicts, refused files, delete
  confirmation, and other apps' storage left alone.

- `phase2.js`: stimuli (text, tables, images), image resizing and refusal of bad
  files, the question editor's stimulus/table/keep-order controls, the test builder,
  Version A/B previews and keys, and printing. Printing is checked by turning the
  paper into PDFs at Letter, Legal and A4 and reading them with poppler: page sizes,
  greyscale only, and a property test over many layouts asserting that no question,
  and no stimulus group that fits on a page, is ever split across pages. It also
  checks that deletes keep tests and questions in step, imports the real schema-1
  bank in `fixtures/` (written by app v0.1.0), and runs a full round trip. These
checks were written for the Phase 2 interface and now drive the Phase 3 one.

- `phase3.js`: question banks (create, rename, move a question, delete), the Home,
  Tests, Question Banks and Imports pages, per-bank export and importing a bank
  written by app v0.2.0, the Multipart question type, the equation dialog and typing
  between backticks, and the test editor: building the paper by button and by drag
  and drop (including joining a stimulus group), moving blocks, undo and redo,
  editing the title, instructions, Name/Class/Date lines and paper size on the paper,
  printing those options, version history (including the 50-save cap), the Check
  list, editing a question from the paper and the unsaved-changes guard.

- `format.js`: the Format menu (submenus, values, checks), schema 4 settings stored on
  the test only when changed, undo, history and the bank file, and what each setting
  does to the printed paper, measured with poppler: margins move the text, heading and
  text sizes scale, Classic and Condensed layouts, an untouched test printing exactly
  as before, plain black only, and a property test that no question or stimulus group
  splits across pages in any style, size and paper. Also the option layout (vertical, one
  line, 2×2 grid): fallbacks, per-question and per-part overrides, Version B, print positions
  measured with poppler, save/reload and the bank file.

- `ai.js`: `ai-instructions.md` and the JSON draft import. It extracts the example from
  the document and imports it for real (pasted, as a file, dropped, and through
  `tools/draft_to_bank_pdf.py`), checks the converter's refusals and leniencies, that a
  single-backslash LaTeX slip is repaired or refused (never silently corrupted), and that
  the script and the app convert a draft to the same content. Needs Python 3.

- `layout.js`: the right-click question menu, answer area (line / blank space / none, and
  per part), the "+ Add section" bars between questions, sorting the bank panel by level, the assessment-wide Answer area in the Format menu (default, per-question
  overrides in both directions, Version B, key, undo, History, save/reload, export round trip), writing space (presets, custom, saved), fill rest of page (printed and swept
  over many positions: no blank page, at most one page added), sections (add, edit, remove,
  re-anchoring when a question is removed, Version B, Check), the font (dialog, typed
  names, a mocked local-font list, printed fonts checked with `pdffonts`) and a property test
  that nothing splits across pages with all of these in play.

- `wording.js`: the site says "assessment", never "test", in any visible text: every page,
  menu, submenu, dialog, tooltip and label, the printed paper and the bank PDF's readable
  pages. Stored field names and the `tests/` folder are not visible text and are not checked.

- `chem.js`: naming and formula questions. Every compound in the lists reads back from its
  formula and from each accepted name, textbook compounds of each kind, typed names outside
  the lists, the explanations for slips (forgotten brackets, elements in the wrong order),
  the questions made in each style and direction, and the
  dialog on a bank page through to the paper.

- `parts.js`: shuffling the parts of a multipart question on Version B (seeded, the key and per-part
  options follow, keep-order on the question, in the editor and in AI drafts), parts of an
  assessment (sections with no words: added from the bar or the question menu, Version B shuffles
  only inside each, numbering, nothing printed, Add heading, remove) and the Check list hint.

`fixtures/bank-schema1-v0.1.0.pdf` (app v0.1.0), `fixtures/bank-schema2-v0.2.0.pdf`
(app v0.2.0) and `fixtures/bank-schema3-v0.3.0.pdf` (app v0.3.0) and `fixtures/bank-schema4-v0.5.0.pdf` (app v0.5.0) and `fixtures/bank-schema5-v0.6.1.pdf` (app v0.6.1) and `fixtures/bank-schema6-v0.7.0.pdf` (app v0.7.0) and `fixtures/bank-schema7-v0.8.0.pdf` (app v0.8.0) were produced by those versions before the schema moved on. Do not
regenerate them with a newer app: their job is to be old files.

These run in headless Chromium only. Firefox, Safari and iPad are not covered.
