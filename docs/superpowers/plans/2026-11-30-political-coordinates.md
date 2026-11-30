# Political Coordinates and Beta Demo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace demo content with the Sanjar participant article, add reusable participant political-coordinate maps, and mark the first public version of «Павильон Вики» as beta.

**Architecture:** Keep the current static HTML/CSS/JavaScript architecture. Store participant coordinates alongside article data, render a small HTML/CSS map in the existing article factbox, and copy Sanjar’s supplied avatar into `assets/avatars/sanzhar.jpg`. No framework, build step, backend, or external dependency is added.

**Tech Stack:** Static HTML, CSS, browser JavaScript, Markdown data strings, Node syntax checks, Kimi browser verification.

**Spec:** `docs/superpowers/specs/2026-11-30-political-coordinates-design.md`

## Global Constraints

- Keep the site static and editable through `data/articles.js`.
- Use coordinate values in the inclusive range `-100…100`.
- `x < 0` means afинизм, `x > 0` means гринчизм; `y > 0` means долбоебизм, `y < 0` means похуизм.
- Sanjar is centered at `x: 0`, `y: 0`; «ггфорсизм» is a separate text label.
- Do not keep invented demo articles or obsolete `approved`/agreement UI.
- Do not push to GitHub without explicit user confirmation.

## Review Focus

- A centered participant (`x: 0`, `y: 0`) must place its marker exactly at the map center; covered by the coordinate-rendering test and browser check.
- Negative and positive coordinates must map to the correct left/right and top/bottom directions; covered by the coordinate-position test.
- Missing or malformed coordinates must not break articles; covered by the fallback rendering test.
- Removing all demo articles must leave empty category pages usable; covered by data assertions and browser checks.
- The supplied avatar must be loaded from the repository rather than recreated or replaced; covered by file existence and article browser check.

---

### Task 1: Add testable coordinate mapping and participant map markup

**Files:**
- Create: `assets/coordinates.js`
- Create: `tests/coordinates.test.js`
- Modify: `index.html:72-74` to load the coordinate helper before `assets/app.js`
- Modify: `assets/app.js:299-356` to render the map and separate ideology label in participant factboxes
- Modify: `assets/style.css:699-724` and responsive section to style the map, labels, and marker

**Interfaces:**
- Consumes: participant `coordinates: { x, y, label }` from article data.
- Produces: global `window.PavilionCoordinates` with `clamp(value)`, `position({x, y})`, and `label({x, y})`; `position` returns `{ left, top }` percentages where `x: 0, y: 0` returns `{ left: 50, top: 50 }`.

- [ ] **Step 1: Write the failing tests**

  In `tests/coordinates.test.js`, use Node’s built-in `node:test` and `node:assert/strict` to assert:
  - `position({ x: 0, y: 0 })` returns `left: 50, top: 50`;
  - `position({ x: -100, y: 100 })` returns `left: 0, top: 0`;
  - `position({ x: 100, y: -100 })` returns `left: 100, top: 100`;
  - out-of-range values are clamped;
  - missing values fall back to the center.

- [ ] **Step 2: Run the focused test and verify it fails for the missing helper**

  Run: `node --test tests/coordinates.test.js`

  Expected: FAIL because `assets/coordinates.js` and `PavilionCoordinates` do not exist yet.

- [ ] **Step 3: Implement `PavilionCoordinates` in `assets/coordinates.js`**

  Implement clamping to `-100…100` and convert the vertical axis with `top = 50 - y / 2`, so positive `y` goes upward. Keep the helper dependency-free and browser-loadable.

- [ ] **Step 4: Run the focused test and verify it passes**

  Run: `node --test tests/coordinates.test.js`

  Expected: PASS with all coordinate assertions green.

- [ ] **Step 5: Render the map in `viewArticle` for `uchastniki` articles**

  Add a factbox block containing four axis labels, crossed axes, a marker positioned from `PavilionCoordinates.position(article.coordinates)`, a readable numeric label, and `article.coordinates.label` as a separate text line. Do not render the block for non-participant articles.

- [ ] **Step 6: Style the map and verify the browser-facing markup**

  Add the square map, axis lines, marker, labels, and mobile sizing in `assets/style.css`. Keep the existing brutalist borders and shadows; do not add a chart library.

- [ ] **Step 7: Run syntax and focused checks**

  Run: `node --test tests/coordinates.test.js && node --check assets/coordinates.js && node --check assets/app.js`

  Expected: all tests pass and both syntax checks exit successfully.

### Task 2: Replace demo data with Sanjar’s participant article and avatar

**Files:**
- Modify: `data/articles.js:1-285`
- Create: `assets/avatars/sanzhar.jpg`

**Interfaces:**
- Consumes: `PavilionCoordinates.position` rendering from Task 1.
- Produces: one `ARTICLES` object with id `sanzhar`, category `uchastniki`, supplied aliases/biography/facts, avatar path `assets/avatars/sanzhar.jpg`, and `coordinates: { x: 0, y: 0, label: "50 афина / 50 гринч" }` plus `ideology: "ггфорсизм"`.

- [ ] **Step 1: Copy the supplied avatar without transformation**

  Save the attached image as `assets/avatars/sanzhar.jpg` and verify it is a readable JPEG.

- [ ] **Step 2: Replace `ARTICLES` with only the Sanjar article**

  Remove all seven invented objects and set the article metadata from the supplied text: title `Санжар`, aliases `Санберс, jalle`, status `жив`, birth date `30.06.2009`, birthplace `Алматы, Казахстан`, nationality `V.I.P казах`, coordinates at the center, ideology `ггфорсизм`, and the supplied biography, «Павильон», media-life, and facts sections. Keep `related: []` and use the Sanjar avatar path.

- [ ] **Step 3: Add participant facts to the factbox**

  Extend the participant factbox to show aliases, status, date of birth, birthplace, nationality, and ideology when those fields exist, without affecting other article types.

- [ ] **Step 4: Verify data and asset checks**

  Run: `node --check data/articles.js && test -f assets/avatars/sanzhar.jpg && test "$(grep -c 'id: ' data/articles.js)" -eq 1`

  Expected: syntax passes, avatar exists, and exactly one article id remains.

### Task 3: Mark the first public beta demo and prepare the repository

**Files:**
- Modify: `index.html:6,34` to add `β` to the document/site name.
- Modify: `assets/app.js:211-213,441-470` if the visible title or author copy needs the same beta wording.
- Modify: `assets/style.css` only if the beta marker needs a small matching treatment.

**Interfaces:**
- Consumes: the single Sanjar article and coordinate map.
- Produces: visible `β` beside «вики» and beta-aware document titles/descriptions, without changing routing.

- [ ] **Step 1: Add the beta marker**

  Render `β` directly beside the existing «вики» label in the header/logo and update the page title to `Павильон Вики β`. Keep it small and readable on mobile.

- [ ] **Step 2: Run full local verification**

  Run: `node --test tests/coordinates.test.js && node --check assets/app.js && node --check assets/coordinates.js && node --check data/articles.js`

  Start the existing local server only for the verification session, then check in the browser:
  - `#/` shows one catalog record and beta marker;
  - `#/uchastniki` shows only Санжар;
  - `#/s/sanzhar` shows the real avatar, participant facts, centered coordinate marker, and «ггфорсизм» separately;
  - other category pages show their empty states without broken links;
  - mobile header and profile map do not overflow.

- [ ] **Step 3: Inspect the publishable tree**

  Run: `git status --short && git diff --check && git diff --stat`.

  Confirm there are no generated logs, temporary files, demo articles, or secrets. Do not run `git push` in this task.

- [ ] **Step 4: Stop at a publish-ready working tree**

  Report the exact changed files, the verification results, and the command that would publish to the existing `github` remote. Do not run `git commit` or `git push` until the user explicitly asks for those actions.
