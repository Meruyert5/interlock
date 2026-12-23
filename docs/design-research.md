# Interlock — design research

Date: 2026-12-23. The workbench is one static page about one idea: a tool call is
a key brought to a lock. This note records the skill review, the visual direction,
the tokens and the QA behind the page.

## 1. The 42-skill review

The starting point was the Instagram carousel by `dashi_agent`
(`instagram.com/p/DhBGnn8DUrC`, seven slides, 42 names across six layers). The
slides list names only — no repository URLs — so each name was matched to its
closest public GitHub source and installed under `~/.agents/skills/`.

| Layer | Carousel names | Installed as |
| --- | --- | --- |
| 01 Frontend / UI | `frontend-design`, `impeccable`, `taste-skill`, `animate`, `design-motion`, `theme-factory`, `figma-implement`, `playwright-mcp`, `brandkit`, `designer-skills` | `anthropics/skills` (`frontend-design`, `theme-factory`, `brand-guidelines`); `pbakaus/impeccable`; `Leonxlnx/taste-skill` (`taste-skill`, `taste-copywriting`); `emilkowalski/skills` (`animate`); `LottieFiles/motion-design-skill` + `kylezantos/design-motion-principles`; `figma/mcp-server-guide` (`figma-design-to-code` → `figma-implement`, `figma-use` → `figma-mcp`); `microsoft/playwright-mcp` (MCP server, not a skill); `Owl-Listener/designer-skills` (14 curated skills as `designer-*`) |
| 02 Graphics / Video | `nano-banana`, `banana-claude`, `canvas-design`, `algorithmic-art`, `remotion-superpowers`, `claude-remotion`, `blender-motion`, `ae-motion` | `kkoppenhaver/cc-nano-banana`; `AgriciDaniel/banana-claude` (`skills/banana`); `anthropics/skills` (`canvas-design`, `algorithmic-art`); `DojoCodingLabs/remotion-superpowers` (`remotion-production`); `haidrrrry/claude-remotion-skill` (`remotion-motion-graphics`); `MartinRapcan/blender-claude-skill`; `dha-aa/ae-motion` (`run-ae-motion`) |
| 03–04 Product / Systems | `hi-fi-mockups`, `brandkit-sync`, `slide-decks`, `figma-mcp`, `token-budgets`, `turn-repair`, `generative-ui`, `progressive-reveal`, `frustration-checks`, `feedback-loops` | `figma/mcp-server-guide` (`figma-generate-design` → `hi-fi-mockups`); `brand-guidelines` again; existing `slides` skill; `figma-use`; and from `Owl-Listener/ai-design-skills`: `context-window-design` → `token-budgets`, `conversation-patterns` → `turn-repair`, `generative-ui`, `progressive-disclosure` → `progressive-reveal`, `frustration-detection` → `frustration-checks`, `feedback-loops` |
| 05 Prompts / Behaviour | `system-structure`, `persona-architecture`, `tone-calibration`, `emotional-design`, `template-design`, `few-shot-patterns`, `chain-of-thought`, `constraint-spec` | `Owl-Listener/ai-design-skills`: `system-prompt-structure` → `system-structure`, `persona-architecture`, `tone-calibration`, `emotional-design`, `template-design`, `few-shot-patterns`, `chain-of-thought-design` → `chain-of-thought`, `constraint-specification` → `constraint-spec` |
| 06 Reliability / QA | `guardrails`, `trust-calibration`, `transparency-patterns`, `quality-rubrics`, `task-decomposition`, `handoff-protocols` | `Owl-Listener/ai-design-skills`: `guardrail-design` → `guardrails`, `trust-calibration`, `transparency-patterns`, `output-quality-rubrics` → `quality-rubrics`, `task-decomposition`, `handoff-protocols` |

`brandkit` and `brandkit-sync` map to the installed `brand-guidelines` skill.
`playwright-mcp` is an MCP server, not a `SKILL.md`. The carousel lists no URLs,
so a few names (`token-budgets`, `turn-repair`, `frustration-checks`, `feedback-loops`)
are mapped to the closest published skills rather than exact-name repos.

### Which one is best for this workbench

Ranked for the job — a small static frontend with one interactive, judged on
art direction, anti-generic discipline and how directly the guidance can be
applied:

| Rank | Skill | Why |
| --- | --- | --- |
| 1 | **`taste-skill`** (Leonxlnx, ~133k stars, v2.6) | The most opinionated and complete design-taste system. It assigns a direction from a studied library (we drew `instrument`: *one outcome leads to a demo*), names the AI-default tells to avoid (eyebrows, 01/02, uppercase mono labels, cards, cream defaults, glow), gives craft rules for drawn objects and data pictures, draws the wordmark from the page face, and runs a local browser check (`look.mjs`) for five viewports, controls and reflow. It is also in the carousel's own recommended start set. |
| 2 | `impeccable` (pbakaus, ~130k stars, v4.13) | Equally strong on design-director process (`shape`, `critique`, `bolder`, `quieter`, `distill`, `typeset`, `delight`) and the best source for a critique/QA layer. Heavier ceremony for a single page whose direction we wanted to commit to in one pass. |
| 3 | `design-motion-principles` (kylezantos, ~1.8k) | Best motion guidance for this case: frequency gate, duration ranges, a "motion audit" that catches AI-slop patterns. Used for the motion decisions below. |
| 4 | `design-motion` (LottieFiles, ~4.9k) | Sound universal motion principles (timing, easing, choreography, Disney principles). More textbook, less specific than rank 3. |
| 5 | `frontend-design` (Anthropic) | Concise, good taste checklist and the best catalogue of generated-page defaults; used as a cross-check, not as the main driver. |
| — | `designer-skills` (Owl-Listener), `taste-copywriting`, `animate` | Useful supporting references (critique, QA checklist, plain-language copy, micro-interaction craft), not the primary direction. |
| — | Layers 02–06 (video, 3D, prompt architecture, alignment) | Not needed for a static single-page workbench; installed and available. |

**Decision:** build the page with **`taste-skill`** as the primary skill and
**`design-motion-principles`** for motion. The carousel's own advice — start
with `taste-skill + animate + theme-factory + playwright-mcp` — agrees.

### What taste-skill changed in practice

- The generator dealt `instrument`, opening: *"Set one result under a short
  name. Defer the demo."* The hero keeps one result up top and puts the live
  demo in the next section.
- Its `craft.md` rules for drawn objects drove both figures: one light from the
  upper left, three-tone fills, a highlight stripe, a hard shadow, detail at
  three scales, and leaders ending in a ring on the part.
- `look.mjs` (1440 / 390 / 1024 / 768 / 320 px, plus 32 px reflow test) found
  and we fixed: decorative pin indices, a 3-line phone headline, 320 px reflow
  overflows in the chart, the hero figure and — after the redesign — the hero
  headline, rail figures and verdict; and it pointed at uppercase mono labels,
  which were moved onto Archivo so the mono face is reserved for code and data.
  Two notes are deliberately kept: the four-line poster headline and the
  "fewer than eight sections" depth heuristic (fewer sections is the brief).

## 2. Direction — Interlock Works, an open mechanised manual

Three art directions were attempted this session and two were rejected as too
safe or too flat: a manila "cutting bench" with stamps, then a bright porcelain
"open mechanism" with soft gradient parts. The final direction commits to a
different world entirely:

**One line:** *a signal-yellow screenprint workshop manual for a pin tumbler
where a tool call is a key, the policy is the lock, and the verdict is the
engine's own.*

**The visual world**

- **Field:** saturated signal yellow `#FFC81E`, finished with a faint noise
  grain, deep green-black ink `#16201A`, cream paper `#F7F0DD`, brick red
  `#C23117` / `#D53A1E` and pine green `#13653E`. No dark-mode dashboard, no
  cream serif, no soft cards, no rounded glass.
- **Print language:** one hard offset shadow per card (ink on yellow, yellow on
  ink), thick 3 px ink rules, registration crosses, figure bars (`FIG. 01 — PIN
  STACK / EXPLODED`), halftone dot fills, flat two/three-tone parts with heavy
  5–6 px ink outlines, dashed shear lines and ringed leaders. Blank keys are
  cream; the chosen key is painted yellow on an ink tile.
- **Type:** Alfa Slab One for display (the claim, section headers, verdicts,
  figures), Archivo (variable width/weight) for copy and caption strips,
  Fragment Mono for code, calls, messages and facts. Captions are uppercase
  Archivo — mono is reserved for machine data.
- **Composition:** a claim-led poster hero — *Every call / checked. / Every
  block / explained.* in ink and brick red — beside **Fig. 01**, a cream plate
  with the exploded pin stack over a yellow halftone disc. An ink facts rail
  (`153/153`, `8`, `11`, `0`) separates it from a full-width cream sheet
  (**Fig. 02**) holding the cutaway, the yellow key rack and a three-column
  readout. The rule book is an open cream spread with a ruled pinning chart;
  the bench is an ink band with a cream terminal card and hard yellow shadow;
  the footer is a print colour bar.

**What the figures do**

- **Fig. 01 — exploded pin stack:** ink bible cap with yellow bolts and red
  offset shadow, coiled yellow spring, steel driver pin, dashed shear line,
  brass key pin and the yellow key with bitting, milled groove, halftone
  shading and cream crest. Every part has a ringed leader on the right.
- **Fig. 02 — the cutaway:** an ink housing with yellow screws and engraved
  `PIN TUMBLER` plate, a hatched cream cut face, brass plug and dark keyway,
  chambers with steel caps and cream bores, coils with an ink/yellow wire,
  halftone-filled steel drivers and brass key pins, a heavy-outlined yellow key
  with halftone underside and a machined steel bolt with hex socket sliding in
  a dashed guide. One stack per check: pass pins meet the shear line, a binding
  pin lifts and turns red while its label and spring turn red, optional or
  unreached checks stay dashed at rest, an unlisted tool shows an empty dashed
  box and an uncut blade.
- **Supporting data pictures:** seven rack keys drawn with distinct bitting;
  a bold two-piece pin-stack glyph per tool in the chart; the canonical cut as
  an ink chip with `%2e%2e` highlighted, a red arrow block and a bordered chip.

**What was deliberately cut:** cards-in-a-grid dashboards, number eyebrows,
soft gradients, blur shadows, rounded-pill components, mono. Slab uppercase
labels, an app shell, extra views, stamps, decorative rules and any mention of
unrelated projects. Total: four page sections, one interactive, one page.

## 3. Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--yellow` | `#ffc81e` | page field, slab figures, chosen key, prompt blocks |
| `--ink` | `#16201a` | type, strips, housing, bench band |
| `--ink-2` / `--muted` | `#334136` / `#465446` | copy / captions (≥ 4.9:1 on yellow, 6:1 on cream) |
| `--cream` / `--cream-2` | `#f7f0dd` / `#efe4c9` | plates, sheets, message boxes |
| `--red` / `--red-ink` | `#d53a1e` / `#a92810` | blocked verdict, binding pin / small red text |
| `#c23117` | brick red | hero display line (3.6:1 large text on yellow) |
| `--green` | `#13653e` | allowed verdict, pass badges, terminal output |
| Halftone fills | steel `#c9d4d2` + `#5e7373`, brass `#f0b146` + `#b9771f`, key `#ffc81e` + `#e28e17` | patterned SVG dots on every machined part |
| Type | Alfa Slab One 400 · Archivo 100–900 / stretch 62–125% · Fragment Mono 400 | display · copy + captions · code and data |
| Scale | H1 `clamp(42px, 5.9vw, 5.6rem)` set four lines; H2 `clamp(2.1rem, 4.2vw, 3.7rem)`; body 17 px; hero plate 500 px; sheet cutaway spans the 1240 px sheet | poster hierarchy, legible figures |
| Geometry | 0 px on buttons/tags, 4–8 px on plates and sheets; borders 3 px; hard shadows 5–16 px offset, no blur | print poster, not app chrome |
| Motion | key slide 500 ms with overshoot · pin settle 300 ms (+60 ms stagger) · bolt 340 ms · bind jolt 300 ms · verdict 180 ms | skipped under `prefers-reduced-motion`; initial render static |

Fonts are self-hosted woff2 with OFL licences in `site/assets/fonts/`
(`AlfaSlabOne.woff2`, `Archivo.woff2`, `FragmentMono.woff2`). Every figure is
inline or generated SVG — no raster art and no generated images.

## 4. Decision log

| Choice | Decision | Trade-off |
| --- | --- | --- |
| World | Signal-yellow screenprint manual rather than porcelain editorial or dark dashboard. | Saturated field earns boldness; cream sheets and the ink bench band give the eye rests. |
| Hero | Claim-led four-line slab headline (ink + brick red) beside Fig. 01, with `Interlock` in the masthead and a facts rail below. | Deviates from the "two-line headline" heuristic by design; a poster stack carries more scale than a two-line fit. |
| Figures | One system for all art: thick ink outlines, flat halftone fills, hard offset shadows, registration crosses, ringed leaders. | No soft gradients or blur; every state must be shown through shape and colour, not lighting. |
| Cutaway | One stack per check at full sheet width; pass on the shear line, fail lifted 20 units and red, optional/unreached dashed, unlisted tool empty. | Physics is stylised and labelled; the readout always gives the engine's own result. |
| Mobile cutaway | SVG labels hidden below 760 px; the readout below carries ids, kinds, states and reasons. | Phones see the bold mechanism without labels; facts stay complete and legible. |
| Key rack | Idle keys are blank cream shapes; the chosen key is painted yellow on an ink tile. | One accent per state; no hover-only affordances. |
| Rule book | Cream spread with open editorial text and a ruled chart carrying pin-stack glyphs and highlighted `%2e%2e`. | No card around the chart; rules and rhythm carry it. |
| Bench | Ink band, cream terminal card with hard yellow shadow, yellow `$` prompts, red square bullets, colour-bar footer. | Strongest contrast at the close; the terminal is the one dark surface on the page. |

## 5. QA checklist — tested 2026-12-23

- [x] All 42 carousel names mapped to an installed skill or noted as MCP-only; evaluation logged above.
- [x] One committed visual world across every section; no unrelated projects, benchmarks or links on the page or in repo docs.
- [x] Contrast verified by Lighthouse accessibility (1) and token choices; state colours always carry a word as well as a colour.
- [x] Responsive at 390, 768, 1024 and 1440 px: `scrollWidth == clientWidth`, no uncontained overflowing element; 320 px reflow checked at 32 px root type.
- [x] Keyboard/focus: real `<button>` keys with `aria-pressed`, visible focus rings, native `<details>`, skip link, concise `role="status"` announcement on key change.
- [x] `prefers-reduced-motion: reduce`: key slide, pin settle, bolt slide, jolt and verdict fade do not run; the final state renders immediately.
- [x] No lorem, no placeholder brands, no invented figures: counts and verdicts come from `site/data.js`, built by `scripts/build_site.py`.
- [x] Lighthouse 13.8.0 (Chrome headless): accessibility 1, best-practices 1, SEO 1; no failed audits.
- [x] taste-skill `look.mjs` (5 viewports + strip + reflow): no layout findings; only the deliberate four-line headline and the fewer-than-eight-sections depth note remain.

### Test record

| Check | Result |
| --- | --- |
| Keys clicked in Chrome | K-01 allow (`Allowed`, `read-scope` pass, bolt out); K-02 `http_get` blocked (`get-url`, cut `%2e%2e` → `/admin`, allowed patterns listed); K-03 deny beats allow (`read-scope`, `/workspace/secrets/api.txt`); K-04 allow with `to-domain` pass, `subject-filter` pass, `attachments-scope` skipped; K-05 blocked (`subject-filter` binds red, `attachments-scope` not reached, 3 stacks); K-06 host lookalike blocked (`remote-host`); K-07 unlisted tool (`default-deny`, no pin stack, empty housing, uncut blade). All match `Guard.authorize()`. |
| Console | 0 page errors |
| Viewports | 390 / 768 / 1024 / 1440 px: all pass, no overflow (doc heights 5155 / 4641 / 3940 / 3819 px); phone nav one row; rack 4 columns on phones, 7 on tablet and desktop |
| `look.mjs` | 1440 / 390 / 1024 / 768 / 320 px in 5.8 s; reflow, mono-label, ordinal findings fixed across passes |
| `python -m pytest` | 174 passed |
| `python scripts/build_site.py --check` | up to date |
| `node --check site/interlock.js site/data.js` | syntax OK |
| Lighthouse 13.8.0 (a11y / best-practices / SEO) | 100 / 100 / 100 |
