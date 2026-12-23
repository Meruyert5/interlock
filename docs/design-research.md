# Interlock — design research

Date: 2026-12-23. The workbench is a single static page about one idea: a tool
call is a key brought to a lock. This note records the references, the direction
and the QA behind it.

## What was researched

Pinterest was browsed in the user's Chrome session. Pin detail pages and pin
clicks were behind Pinterest's login dialog on this machine, so the evidence is
the **public search-result grids** (captured as temporary session screenshots,
not committed) plus public domain sources the pins pointed to. No login-walled
page is claimed to have been read. Six public grids were opened and the
strongest families studied:

| Ref | Pinterest search (public grid) | What was observed |
| --- | --- | --- |
| P1 | `pin tumbler lock cutaway diagram pins` | Cutaway drawings of a cylinder: brass plug, a dark bible holding pin chambers, zig-zag springs, blue driver pins, key pins of different lengths resting on a key, the dashed edge called the **shear line**. A poster titled "A lock is a precise alignment system" in cream, blue and brass. |
| P2 | `locksmith key cutting machine brass key tags` | Bench key-cutting machines in enamel cream with orange cutting wheels, a vice clamping a brass-coloured key, walls of blanks, brass shavings, a hand-painted "Key Duplicate" sign in red/white/blue. |
| P3 | `vintage key bitting chart locksmith catalog key blanks` | Cream **product-information sheets** with rows of key line drawings, part numbers and tiny mono captions; brass blanks on a dark pegboard; "Keys made while you wait" lettered sign. |
| P4 | `key cabinet brass numbered key tags locksmith` | Grey steel and wood key cabinets with rows of hooks, numbered slots and coloured key tags; manila service tags with a punched hole and reinforced eyelet. |
| P5 | `locksmith shop sign hand painted keys made while you wait` | Key-shaped shop signs in bright signal yellow, black and red; gold/red sign painter lettering on glass; a yellow key silhouette on green. |
| P6 | `brass key macro keyhole closeup texture` | Aged brass keyhole escutcheons on dark wood, black keyhole silhouettes, verdigris on brass, a key ring on a worn door. |
| S1 | https://en.wikipedia.org/wiki/Pin_tumbler_lock | Domain terms used on the page: plug, bible, shear line, driver pins, key pins, springs, bitting, bolt. |
| S2 | https://en.wikipedia.org/wiki/Lock_and_key | Terms: bow, blade, bitting, keyway, key duplication as a subtractive cut. |

No video pins surfaced in the public grids (`video` elements = 0), so motion was
designed from the mechanism and the cutting-machine references rather than from
a watched clip. This is a recorded gap, not an invented observation.

## Direction

**One line:** *The Cutting Bench — a locksmith's work order where each tool call is cut as a key and proved against a pin tumbler lock.*

**Three moves that prove it**

1. **The key and keyhole are the hero illustration.** A brass keyhole escutcheon,
   a signal-yellow key and a manila tag (`K-01 / read_file / CUT path / RULE
   ops.toml`) form one composition on paper, with a red "CUT & PROVED" ink stamp.
2. **The cylinder is the whole product interaction, in one cutaway.** Picking a
   key from the rack slides it into the lock. Standard pins show as a steel driver
   over a bone key pin with a spring above; a pass aligns the pin boundary on the
   shear line, a fail lifts the key pin above it so the plug binds. Cleared keys
   slide the bolt and stamp the ticket **CLEARED**; refused keys jolt, ring the
   binding pin in red and stamp **REFUSED** with the rule, cut and allowed patterns.
3. **Every supporting section is locksmith paperwork.** The rule book is a
   pinning chart of all eight tools and eleven pins plus the real `read_file`
   policy cut; running Interlock is a terminal strip with a hazard edge like a
   bench machine; the footer is a plain colophon.

**What we deliberately did not do**

- No railway lever frames, lamps, block instruments, oscilloscopes, eight-view
  app shell, command palette, focus mode, register replay or benchmark matrix.
  One page, three supporting sections, one interactive.
- No named UI framework, no cards grid, no gradient text, no glassmorphism.
- No unrelated portfolio links or benchmark mentions on the workbench or in the
  README.
- Not the three AI-design defaults: the field is manila/ivory paper with black
  ink, signal yellow, brass and a single oxblood stamp colour — not cream serif
  terracotta, not near-black with an acid accent, not a broadsheet.

## Tokens

| Token | Value | Use |
| --- | --- | --- |
| `--paper` | `#efe6d2` | page field (manila work-order paper) |
| `--paper-3` | `#f7f0df` | card/tag highlights |
| `--ink` | `#121711` | type, rules, lock housing, terminal |
| `--yellow` | `#f2bd24` | signal yellow: key, selected tag, highlight, CTAs |
| `--red` | `#c63f2b` | oxblood stamp, pin bind, hazard marks |
| `--clear` | `#1f6a45` | cleared stamp (text on paper) |
| `--brass` | `#b7893a` | escutcheon, eyelets, key gradients |
| `--dark` / `--dark-3` | `#101712` / `#080d0a` | cutting bench, terminal, footer |
| `--dark-text` / `--dark-muted` | `#f0e8d6` / `#a8ae9e` | type on the bench |
| `--display` | Archivo Black | hero and section headings, stamps |
| `--body` | Archivo 400–700 | prose and controls |
| `--mono` | IBM Plex Mono 400–600 | labels, data, ticket, terminal |
| Space / radius | 4 px base; 0–3 px corners (crisp tags/plates), 50% only for holes/lamps | |
| Motion | key insert 580 ms `cubic-bezier(.16,1,.3,1)`; pin settle 440 ms spring; bolt 550 ms; stamp-in 260 ms; bind jolt 360 ms | skipped under `prefers-reduced-motion` |

All fonts are self-hosted woff2 with OFL licences in `site/assets/fonts/`.

## Decision log

| Reference | Decision | Trade-off |
| --- | --- | --- |
| P1 cutaway | Draw a side cutaway in SVG: housing/bible, brass plug, dashed shear line, spring, steel driver, bone key pin, key with bitting cuts. Pins are generated from the selected case's real checks. | A side cutaway cannot show plug rotation, so "turn" is shown by pin alignment, the bind ring, the bolt retracting and the stamped ticket. |
| P1/S1 | A binding pin sits above the shear line (lifted by the shallow cut) and gets a red dashed ring and a red LED; pass pins sit exactly on the line and the LED turns green. | Slightly stylised physics; the mapping to pass/fail is labelled in the pin captions. |
| P2/P3 | Dark cutting-bench section with grid paper and hazard-striped terminal edge; paper section for the pinning chart. | Strong light/dark rhythm; keeps the light page from reading as beige-only. |
| P4/P5 | Key rack is a stack of manila tags with clipped corners, punched eyelets and alternating tilts; selected tag turns signal yellow. | Seven curated keys, not all 153; the count and 153/153 result are stated on the rack foot. |
| P5/P6 | Yellow key + brass escutcheon + red ink stamp on manila; huge Archivo Black headline with "CHECKED." on a yellow highlight. | Only two accent families (yellow primary, red state/stamp); no extra colours. |
| S1/S2 | Copy and labels use real locksmith words: pin, spring, driver, shear line, bitting/cut, cylinder, bolt, rack, ticket. | No fake bitting codes; keys are labeled by their real case ids. |

## QA checklist — tested 2026-12-23

- [x] Public Pinterest grids opened across six searches; login wall, missing video pins and temporary screenshots recorded above.
- [x] Direction is carried through all sections; no unrelated links or benchmark mentions remain in the page or README.
- [x] Text contrast verified by Lighthouse accessibility (1) and token choices; red/green states also carry text labels.
- [x] Responsive at 390, 768, 1024 and 1440 px: `scrollWidth == clientWidth`, no uncontained overflowing element.
- [x] Keyboard/focus: real buttons for keys and nav links, visible focus rings, native `details` for the policy excerpt, skip link.
- [x] `prefers-reduced-motion: reduce`: no slide/settle/bolt/stamp animation; final state rendered immediately.
- [x] No lorem, no placeholder brands, no invented figures: all counts and verdicts come from `site/data.js`, built by `scripts/build_site.py`.
- [x] Lighthouse 13.8.0 (Chrome 159 headless): accessibility 1, best-practices 1, SEO 1; no failed audits.

### Test record

| Check | Result |
| --- | --- |
| Keys clicked in Chrome | K-01 allow (`CLEARED · BOLT RETRACTED`, pins `01 PASS`); K-02 url cut `%2e%2e → /admin` (`REFUSED · PIN 01 BINDS`); K-03 deny beats allow (`read-scope`); K-04 allow with `01 PASS · 02 PASS · 03 SKIP`; K-05 `01 PASS · 02 FAIL · 03 PENDING`; K-06 host lookalike blocked; K-07 unlisted tool `NO PIN STACK · default-deny` (`REFUSED · NO CYLINDER`) |
| Console | 0 page errors |
| Viewports | 390 / 768 / 1024 / 1440 px: all pass, no overflow |
| `python -m pytest` | 174 passed |
| `python scripts/build_site.py --check` | up to date |
| `node --check site/interlock.js site/data.js` | syntax OK |
| Lighthouse 13.8.0 (a11y / best-practices / SEO) | 100 / 100 / 100 |
