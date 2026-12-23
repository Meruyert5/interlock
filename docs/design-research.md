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
| 1 | **`taste-skill`** (Leonxlnx, ~133k stars, v2.6) | The most opinionated and complete design-taste system. It assigns a direction from a studied library (we drew `instrument`: *one outcome leads to a demo*), names the AI-default tells to avoid (eyebrows, 01/02, uppercase mono labels, cards, cream defaults, glow), gives craft rules for drawn objects and data pictures, ships a type tool that draws the wordmark from the page face, and an offline browser check (`look.mjs`) for five viewports, controls and reflow. It is also in the carousel's own recommended start set. |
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
  name. Defer the demo."* That became the hero: the drawn `Interlock` wordmark,
  the two-tone claim, and one result — `153/153 test keys turn as expected` —
  with the demo in the next section.
- `type.mjs wordmark` drew `Interlock` from Bricolage Grotesque (weight 700,
  optical size 96) as outlines, joining the `lo`. The page loads Bricolage
  Grotesque (display + text) and DM Mono (code only).
- Its `craft.md` rules for drawn objects drove the finish of both figures: one
  light from the upper left, three-tone gradients 8–14 lightness points apart,
  hard metal bands, highlight and core lines, tight shadows, detail at three
  scales, and leaders ending in a ring on the part.
- Its "Finish" rules removed things earlier versions had: numbered sections,
  uppercase monospace tags, eyebrows, stamps, badges, soft glows, dark sections
  and card surfaces.
- `look.mjs` (1440 / 390 / 1024 / 768 / 320 px, plus 32 px reflow test) reported
  layout findings on both passes — decorative indices in the pin list, a 3-line
  phone headline, 320 px reflow overflows in the chart and the hero result
  figure — all fixed; see QA.

## 2. Direction — Open Mechanism

**One line:** *a bright, cut-open pin tumbler where a tool call is a key, the
policy is the lock, and the verdict is the engine's own.*

**Three moves that prove it**

1. **The name and the plate.** The hero is a two-column composition. Left: the
   drawn `Interlock` wordmark, the claim in two tones (*Every call checked.* /
   *Every block explained.*), one paragraph, the CTA and the corpus result
   (`153/153`). Right: **Fig. 00 — pin stack, exploded**, a celadon enamel plate
   with dot grid, registration crosses and caption. On it: a hatched bible cap
   with two screws and a bore, a coiled wire spring, a steel driver pin, the
   dashed shear line, a brass key pin, and the yellow key with bitting, milled
   groove, crescent highlight and shadow. Every part follows the craft rules:
   one light from the upper left, a three-tone gradient, a highlight stripe,
   chamfer and groove lines, a tight shadow, and leaders ending in rings.
2. **The cutaway is the whole product (Fig. 01).** The same material system,
   rendered in SVG: enamel shell with a rim highlight, four machined screws
   and an engraved `PIN TUMBLER` nameplate; hatched cut face; brass plug with
   hard tone bands, specular line, core shadow and end caps; bored chambers
   with steel bushings and side-shaded bores; three-pass coiled springs; steel
   drivers and brass-ivory key pins with highlight stripes; a yellow key with
   shadow, milled groove, ridge highlights and bow; a machined steel bolt with
   a hex socket sliding in a dashed guide. Pass pins sit on the shear line; a
   binding pin lifts and turns red; skipped or unreached checks are drawn
   dashed at rest; an unlisted tool shows an empty hatched housing ("no pin
   stack"). Seven rendered keys lie on the ink rack; the chosen one inverts to
   ink on yellow. Part names and check ids use ringed leaders on desktop and
   hide on phones, where the readout list carries the same facts.
3. **The paperwork stays plain, but finished.** The rule book is editorial text
   beside a ruled pinning chart that carries a small pin-stack glyph per tool
   (one column per check, optional dashed), the canonical cut with `%2e%2e`
   highlighted, and the real TOML excerpt. The bench is a titled terminal
   (`Quickstart / bash`) and three limits. No stamps, no cards, no dashboard
   chrome.

**What was deliberately cut** — stamped tickets, numbered sections and
eyebrows, uppercase mono labels, two dark sections, the stat strip, the
separate pin-caption cards and the duplicated verdict heading. The page is
2999 px tall at 1440 px (the first rebuild was 3751 px) and has one interactive
instead of a multi-part tour. The first pass of this direction was rejected as
too plain: the figures read as wireframes, so the hero plate, materials,
shadows, leaders, glyph column and terminal header were added rather than
adding more sections or controls.

**Anti-references:** dark, rail-based, mono-labelled dashboards with glow
accents (generic to the security-tool genre), the previous manila-paper + ink +
stamp look, and flat diagram primitives with no light or material. `look.mjs`'s
"fewer than eight sections" note is a marketing-page heuristic and is
intentionally not followed: fewer sections is the brief.

## 3. Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--ground` | `#f1f2ee` | porcelain page ground (cool, not cream) |
| `--surface` | `#dfe9e3` | celadon enamel: stage mat and diagram background |
| `--ink` | `#152229` | type, rack plate, terminal, ink chrome |
| `--ink-2` / `--muted` | `#33444a` / `#56656b` | body copy / labels (≥ 4.9:1 on ground and surface) |
| `--yellow` | `#ffc93c` | the key, the chosen key button, the one CTA |
| `--red` | `#b53018` | blocked verdict, binding pin, deny markers |
| `--green` | `#1b6845` | allowed verdict, passed pin |
| `--on-ink` | `#f3f1e7` | type on ink |
| Brass | `#fae2a4 → #efc260 → #dda33e → #c0862c → #a46e1f` | plug, key pins; hard band at 34–37 % |
| Steel | `#f4f8f9 → #cfdde3 → #a9bec9 → #718c9a` | drivers, bolt, bushings, screws; hard band at 38–42 % |
| Key | `#ffec9a → #ffd557 → #ffc93c → #d9a018` | blade, bow, active rack key |
| Bone | `#fffbf0 → #f6e8c8 → #dcc495` | key pins |
| Enamel | `#dfede6 → #cfe2d9 → #b7d2c8` | shell, hero plate |
| Type | Bricolage Grotesque 200–800 · DM Mono 400/500 | display + text · code, calls, terminal |
| Scale | hero wordmark fills the left column (≈ 690 px at 1440); hero plate 560 px max; H2 `clamp(2.05rem, 4vw, 3.4rem)`; body 17 px; SVG labels 17–20 px | one big gesture, legible figures |
| Radius | 38 px hero plate, 28 px stage, 22 px rack/terminal, 16 px details, 12 px button | soft enamel forms, no pill-shaped everything |
| Motion | plate entrance 700 ms · key slide 500 ms · pin settle 300 ms (+50 ms stagger) · bolt 380 ms · bind jolt 340 ms · verdict 220 ms | skipped under `prefers-reduced-motion`; initial render is static |

All fonts are self-hosted woff2 with OFL licences in `site/assets/fonts/`.
Both figures are inline/generated SVG — no raster art, no generated images.

## 4. Decision log

| Choice | Decision | Trade-off |
| --- | --- | --- |
| Opening | Left column: drawn wordmark, two-tone claim, one paragraph, CTA, result. Right: the exploded pin-stack plate (Fig. 00). | The plate is a second view (exploded, at rest) rather than the live lock; it explains the parts, and the next section makes them move. |
| Figures | Two views of one system: exploded hero plate + side cutaway. Every part gets 2–4 tones, a highlight, groove/chamfer lines, a soft shadow and a ringed leader. | More SVG markup and CSS (≈ 25 KB CSS, 17 KB JS) and two blur filters; still zero raster assets and fast paint. |
| Illustration | Side cutaway in SVG; flat celadon / brass / steel / bone / yellow with one light from the upper left and hard metal bands. | A side cutaway cannot show plug rotation; "turn" is shown by pins on the shear line, the bolt sliding out and the verdict. |
| Pins | One stack per check; pass top = shear line; fail lifted 18 units; ghosts dashed at rest; no stack for default-deny. | Physics is stylised and labelled; the readout always states the real check result. |
| Mobile diagram | SVG callouts and caption hidden below 760 px; the readout carries ids, kinds, states and reasons; the hero plate keeps its labels. | Mobile loses part names on the cutaway; the diagram stays clean and the facts stay available. |
| Rule book | A tiny pin-stack glyph beside every tool; `%2e%2e` highlighted in the cut example; real TOML kept in `<details>`. | Adds a small inline SVG per row; makes pin counts visible at a glance. |
| Colour | Yellow is reserved for keys, the active key and the single CTA; red/green only for state. | No large brand-colour field; colour comes from the rendered figures and the ink rack. |
| Section heads | Two split heads (cylinder, bench) and one stacked head (rule book). | Slight rhythm change avoids three identical splits. |

## 5. QA checklist — tested 2026-12-23

- [x] All 42 carousel names mapped to an installed skill or noted as MCP-only; evaluation logged above.
- [x] Direction carried through all sections; figures are rendered plates, not wireframes; no unrelated projects, benchmarks or links on the page or in repo docs.
- [x] Text contrast verified by Lighthouse accessibility (1) and token choices; state colours always carry a word as well as a colour.
- [x] Responsive at 390, 768, 1024 and 1440 px: `scrollWidth == clientWidth`, no uncontained overflowing element; 320 px reflow checked at 32 px root type.
- [x] Keyboard/focus: real `<button>` keys with `aria-pressed`, visible focus rings, native `<details>`, skip link, concise `role="status"` announcement on key change.
- [x] `prefers-reduced-motion: reduce`: plate entrance, key slide, pin settle, bolt slide, jolt and verdict fade do not run; the final state renders immediately.
- [x] No lorem, no placeholder brands, no invented figures: counts and verdicts come from `site/data.js`, built by `scripts/build_site.py`.
- [x] Lighthouse 13.8.0 (Chrome headless): accessibility 1, best-practices 1, SEO 1; no failed audits.
- [x] taste-skill `look.mjs` (5 viewports + strip + reflow): no layout findings; only the "fewer than eight sections" depth note remains, by design.

### Test record

| Check | Result |
| --- | --- |
| Keys clicked in Chrome | K-01 allow (`Allowed`, `read-scope` pass, bolt out); K-02 `http_get` blocked (`get-url`, cut `%2e%2e` → `/admin`, allowed patterns listed); K-03 deny beats allow (`read-scope`, `/workspace/secrets/api.txt`); K-04 allow with `to-domain` pass, `subject-filter` pass, `attachments-scope` skipped; K-05 blocked (`subject-filter` binds red, `attachments-scope` not reached, 3 visible stacks); K-06 host lookalike blocked (`remote-host`); K-07 unlisted tool (`default-deny`, no pin stack, empty housing, uncut blade). All match `Guard.authorize()`. |
| Console | 0 page errors |
| Viewports | 390 / 768 / 1024 / 1440 px: all pass, no overflow, doc heights 4580 / 4228 / 3066 / 2999 px; phone nav one row; rack 4 columns on phones, 7 on tablet and desktop; hero result stays two lines at 390 and 320 |
| `look.mjs` | 1440 / 390 / 1024 / 768 / 320 px in 6.3 s; round-1 findings (pin indices, 3-line phone headline, 320 reflow) and the round-2 hero-figure 32 px reflow fixed |
| `python -m pytest` | 174 passed |
| `python scripts/build_site.py --check` | up to date |
| `node --check site/interlock.js site/data.js` | syntax OK |
| Lighthouse 13.8.0 (a11y / best-practices / SEO) | 100 / 100 / 100 |
