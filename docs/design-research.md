# Interlock — design research

Research date: 2026-12-23. The brief: give Interlock the same depth of authored,
interactive visual identity as Penumbra, Apsis and Limen, without copying their
templates (near-black + orange eclipse editorial; navy + cyan y2k orrery;
near-black + magenta oscilloscope).

## Sources actually opened

Pinterest was browsed in the real Chrome session. Pin detail pages and pin
clicks are login-walled on this machine (Pinterest shows the "Welcome to
Pinterest" dialog and drops anonymous pin navigation), so the evidence is taken
from the **public search result grids** (captured as temporary session screenshots
while researching; not committed here because the pins are third-party images)
and from the public sources the pins/board names pointed to. No login-walled
page is claimed to have been read.

| Ref | Source | What was visible / read |
| --- | --- | --- |
| P1 | https://www.pinterest.com/search/pins/?q=railway%20signal%20box%20interlocking%20diagram | Cream/aged-paper track and interlocking diagrams; a boxed "Bellwater Jn" framed diagram; a signal-box gauge drawing; two signal-lamp proving sheets with red/green lamps and levers ("Signalling a Facing Junction"); a photo of brass levers in a real box. |
| P2 | https://www.pinterest.com/search/pins/?q=vintage%20railway%20signal%20box%20lever%20frame%20interior | Banks of tall red and black levers in wooden/iron frames; brass block-shelf instruments above the levers; yellowed diagram panels; warm wood and window light. |
| P3 | https://www.pinterest.com/search/pins/?q=vintage%20railway%20enamel%20sign%20typography%20lettering | Cobalt-blue enamel "TO RAILWAY STATION" with tall condensed white capitals; cream/ivory enamel plates with condensed black caps and a signal-red numeral; oval brass number plate ("327"); weathered wood "PLATFORM TICKETS" board with green/red lettering. |
| P4 | https://www.pinterest.com/search/pins/?q=annunciator%20panel%20control%20room%20tiles%20indicator%20lamps | Backlit amber/green annunciator tile grids; a brass dual-lens red/green indicator; rows of small round lamps on aged metal panels — an indicator matrix, not decorative icons. |
| P5 | https://www.pinterest.com/search/pins/?q=railway%20signal%20box%20block%20instrument%20brass%20dial | Wooden-cased brass dial instruments with cream dials, red/green half-rings and large needles; a black four-dial instrument with red and black levers; a round brass "J.W. Ray & Co" dial. |
| P6 | https://www.pinterest.com/search/pins/?q=railway%20signal%20diagram%20print%20cream%20paper%20interlocking | Vintage signal-diagram charts on cream paper: black fine line, red/white semaphore arms, red/green lamp keys, a navy blueprint semaphore post, dense tables of signals. |
| P7 | https://www.pinterest.com/search/pins/?q=railway+enamel+sign+typography (web search result set) | Pinterest board "110 Signal Towers ideas" (https://www.pinterest.com/jclydecarlton/signal-towers/) and Pinterest "ideas" pages for industrial control panels; titles confirmed the lever-frame / signal-tower / annunciator families. |
| S1 | https://en.wikipedia.org/wiki/Signalling_control (redirect from Signal box) | Terms and structure: lever frames, levers coloured by function (red for stop signals, black for points), numbered left to right, track diagram mounted above the frame; block instruments and bells; the "signalman's interface". |
| S2 | https://old.signalbox.org/gallery/ and https://gwsbristol.org/signalling_centre_signalboxes.html (search snippets, public pages) | "Block shelf", "lever frame", "block instrument", "First Aid outfit", "brass badges", instrument shelf beside the levers — the vocabulary used in the UI. |
| S3 | https://en.wikipedia.org/wiki/Lever_frame (search result) | Mechanical locking of levers: a lever cannot be pulled unless the route is proved, which is the exact product metaphor. |
| S4 | Pinterest searches for video pins ("signal box levers animation", etc.) | No video pins surfaced in the public grid (`document.querySelectorAll('video').length === 0`); motion was therefore derived from the mechanical objects in P2/P5/S3 and the lever illustrations, not from a watched video. This is a recorded gap. |

**Research limitation, stated plainly:** pin captions and source links could not
be opened (login wall / pin click reset to the public grid). The grid previews
and the public signal-box sources gave the visual evidence and the domain
vocabulary. Those captured grid screenshots were the contact sheets for this
round and are not committed.

## Evidence table (Observed → Decision)

| Domain | Observed in references | Decision for Interlock | Trade-off |
| --- | --- | --- | --- |
| Attention | P2: a wall of tall, colour-coded levers is the first thing a visitor reads in every signal-box photograph. P3: one condensed word on an enamel plate wins the first second. | Hero object = a vertical bank of nine labelled levers (8 real tools + one spare/default-deny lever); hero display type is a tall condensed grotesque. | Levers need labels that stay legible at 390px; use a horizontal scroll-free lever card on mobile. |
| Structure | S1: levers numbered left to right, track diagram above; P4: information sits in labelled tiles and instruments, not nested cards. P5/S2: the "block shelf" is a row of instruments above the working surface. | Top block shelf = header + station-plate navigation. Hero is left copy / right apparatus. Working views are dedicated instrument boards (case list + diagram, paper rule book, lamp mosaic, relay stations, register ledger, 4×4 test matrix). | Dense screens can overwhelm; every view opens with one loud line and one obvious control. |
| Typography | P3/P6: tall condensed white-on-enamel caps; small sans/mono technical labels; dark hand-lettered notices. S1: numbers are literally painted on the levers. | Display: **Big Shoulders Display** 700–900 (condensed grotesque). Body: **IBM Plex Sans** 400–600. Data/labels: **IBM Plex Mono** 400–600. All caps display, mixed-case body, tabular numerals for data. | No serif at all — deliberately different from Penumbra's Instrument/Fraunces editorial voice. |
| Colour | P3: cobalt, cream, black and signal red. P2/P5: iron green, warm wood, brass, red/black levers. | Field: cast-iron green `#0B1511`. Surfaces: `#111E18`, `#16261F`. Enamel text: bone `#F1E8D2`. Signal red (danger/block): `#F0503A`. Clear green (allow): `#6CC38B`. Brass (data/ticks): `#D9A441`. Enamel blue `#2B5EA6` used only for links/secondary marks. Paper: `#EFE5CC` with ink `#15211B`. | Light cream is reserved for whole sheets (Rule Book, Register) so it reads as paper, not as a site-wide cream theme. |
| Texture | P2/P6: fine grain, chipped paint, paper age; P4: perforated metal and lamp bezels. | SVG grain overlay at low opacity; 1px engraved grid lines on dark; dotted ledger ruling on paper; enamel plates get a 1px light inner top edge + brass screw dots. No blur/glass cards. | Grain must stay out of body copy; applied as a fixed overlay with `pointer-events:none`. |
| Surface | P5: instrument dials and wooden cases are flat objects with a single light source; P4: lamps sit inside physical bezels. | Flat enamel plates, iron panels with 1px brass/bone rules, round lamp bezels, a single paper sheet per paper view. No glassmorphism, no soft drop-shadow card grid. | Hard edges need strong typographic hierarchy to avoid looking like a spreadsheet. |
| Motion | S3/P2: lever throw is a decisive mechanical movement; P5: needles swing and settle; S1: signals change aspect. | Lever handles drop on a spring (`cubic-bezier(0.34,1.56,0.64,1)`, 420ms); semaphore arm swings from danger to clear; a call token runs the track in the Interlocking view; signal lamps illuminate; register entries feed one at a time. One orchestrated entrance per view (stagger 60ms). | Everything is skipped/replaced by final state under `prefers-reduced-motion`. |
| Interface | P4: each tile has one lamp + label; P5: each instrument has an unambiguous state. | Every button is a physical control with hover/active/focus/disabled states; selected plates invert to cream; errors use red lamp + text label (never colour alone). Command palette on Ctrl/⌘K and `F` focus mode. | — |
| Icons | P4/P6: lamp lenses, arm shapes, brass screws; no icon library. | Hand-drawn SVG objects only: signal arm, lever, lamp lens, bell, block instrument, screws, tracks. No icon font or external icon set. | — |
| Accents | P3: the postal red on cream; P5: brass ring; S1: lever colours. | Signal red is the brand accent (block). Clear green is strictly a state colour (allow). Brass is for numbering/ticks and instrument detail. Alternating red/white semaphore stripes appear once in the hero. | Red must not be used as a decorative wallpaper; it marks a state, a stop, or the primary action. |
| Copy | P3/P6: terse enamel labels ("TO RAILWAY STATION", "MANUAL BLOCK FIELD SIGNALS"). S1: operational, procedural voice. | Short imperative labels: PROVE THE CALL, RUN THE LINE, THROW THE LEVER, BLOCKED AT CHECK 2, LINE CLEAR. Real numbers everywhere (153/153, 4,800, 171, 47/106). | Rail vocabulary only where it maps to a real concept; no lorem, no fake gauges. |

## Direction decision

**One line:** *The Signal Box Ledger — a mechanical interlocking console for AI tool calls, printed on enamel plates and train-register paper.*

**Three moves that prove it**

1. **The lever frame is the brand object.** The hero shows a nine-lever frame (eight real tools + one spare default-deny lever) with a semaphore signal above it; levers are colour-coded by function (red = outbound/write tools, black = read tools, brass/white = spare) and each lever opens its own engraved tool plate.
2. **Every call is "proved" like a railway route.** The Interlocking view draws the actual policy chain for the selected case: call token → check gates → lever props → semaphore aspect → server. A blocked call physically stops at the failing lever and the screen shows the canonical value and allowed pattern. Monitor mode forwards the same token under a would-block amber aspect.
3. **Evidence is laid out as railway paperwork.** The bypass corpus is a 153-lamp annunciator mosaic; the policy is a cream Company Rule Book sheet; the audit log is a Train Register ledger with a JSON record card; the After-the-Alert benchmark is a 4×4 proving matrix with 4,800 runs and 0 differing.

**What we will not do**

- No near-black + orange editorial serif (Penumbra), no navy + cyan wide y2k orrery (Apsis), no black + magenta oscilloscope (Limen).
- No glassmorphism, no soft blue/purple gradients, no equal-height three-card feature rows, no icon library, no generic dashboard sidebar.
- No purple SaaS, no cream + terracotta/sage whole-site "editorial default"; paper is reserved for two views.
- No fake numbers, no lorem, no placeholder brand names; every figure comes from `interlock` policy/corpus/tests/benchmark output.
- No fake loading spinners or continuous counterfeit animations; loops stay calm and stop under reduced motion.

## Token sheet

| Token | Value | Use |
| --- | --- | --- |
| `--field` | `#0B1511` | page field (cast-iron green) |
| `--field-2` | `#111E18` | panel |
| `--field-3` | `#17281F` | raised plate |
| `--ink` | `#060C09` | deepest shadow / code wells |
| `--bone` | `#F1E8D2` | primary text on dark, enamel plates |
| `--mute` | `#A7B2A1` | secondary text on dark |
| `--dim` | `#75857A` | tertiary text on dark |
| `--line` | `rgba(241,232,210,.14)` | hairlines / engraved rules |
| `--red` | `#F0503A` | primary accent, block state, action |
| `--red-deep` | `#B3311D` | red text on paper |
| `--red-bright` | `#FF7A5C` | red text/hover on dark |
| `--clear` | `#6CC38B` | allow state, clear aspects |
| `--clear-bright` | `#93E3AC` | allow text on dark |
| `--clear-deep` | `#1F6A45` | allow text on paper |
| `--brass` | `#D9A441` | numbering, instrument ticks, secondary accent |
| `--brass-soft` | `#E8C072` | brass highlights |
| `--enamel-blue` | `#2B5EA6` | links, secondary marks only |
| `--paper` | `#EFE5CC` | Rule Book / Register sheet |
| `--paper-2` | `#E7DAB9` | paper bands |
| `--paper-ink` | `#15211B` | text on paper |
| `--paper-line` | `rgba(21,33,27,.20)` | ruling on paper |
| `--display` | `"Big Shoulders Display"` 700–900 | hero/display/section titles, plates |
| `--body` | `"IBM Plex Sans"` 400–600 | prose, controls |
| `--mono` | `"IBM Plex Mono"` 400–600 | labels, data, code |
| Space | 4 / 8 / 12 / 16 / 20 / 28 / 36 / 52 / 72 / 104 | 4px base |
| Radius | 2px plates, 4px panels, 999px lamps | hard enamel feel |
| Easing | `cubic-bezier(.16,1,.3,1)` arrivals; `cubic-bezier(.34,1.56,.64,1)` lever throw; `ease-out` exits | motion |
| Durations | view 320ms, hover 140ms, press 90ms, lever 420ms, token run 2200ms | motion |

Contrast is verified in the QA pass: body pairs target WCAG AA (4.5:1) and
large display/control labels target 3:1 minimum. The exact tested viewports are
390, 768, 1024 and 1440 px; reduced motion is tested by forcing
`prefers-reduced-motion: reduce`.

## Decision log (observed → decision → trade-off)

1. P2 lever-frame photographs → hero lever bank, eight tools + spare default-deny lever → on mobile the frame becomes a compact 3×3 lever grid rather than a tall skyscraper.
2. S1 lever colours (red stop signals, black points) → red levers for outbound/write tools, black for read-only tools, ivory spare for default-deny → policy authors may prefer neutral tools; the tool plate spells out the mapping so colour is never the only cue.
3. P5/P4 brass dials and annunciator lamps → dial-style corpus instrument on the hero + 153-lamp mosaic in Proving → drawn in SVG/CSS, no images, so it stays sharp and themeable.
4. P6 aged signal diagrams → the Interlocking view's call token path uses fine engraved rules, numbered gates and a semaphore aspect → limited to one scene; other views stay typographic and quiet.
5. P3 enamel typography → station-plate navigation with cream plates and black condensed caps → active plate flips to signal red + cream text, with a lit lamp and `aria-current`.
6. P1/S1 terminology → views named SIGNAL, INTERLOCKING, RULE BOOK, PROVING, RELAY, REGISTER, TEST RUN, CONDITIONS → each maps to a real artifact in the repo; the README and view footers explain the mapping.
7. Limen/Apsis/Penumbra patterns (left rail, oscilloscope, giant numeral) → deliberately not copied: horizontal block shelf, lever frame as hero, paper ledger views, 4×4 proving matrix.

## QA checklist (filled after implementation — 2026-12-23)

- [x] Public Pinterest grids opened across the searches above; the login wall and the absence of video pins are recorded.
- [x] Every colour/type/structure decision maps to an evidence row or is marked as original; tokens are in the table above.
- [x] Tabular numerals in data; Lighthouse 13.8 accessibility score 1 on every view (which includes colour-contrast checks) and text pairs were chosen against the tokens above.
- [x] Holds at 390, 768, 1024 and 1440 px: 32/32 view × width checks reported `scrollWidth == clientWidth` with no uncontained overflowing element.
- [x] Keyboard: skip link, visible focus rings, all controls reachable; Ctrl/⌘K and `/` open the command book, arrows move, Enter opens, Esc closes; `1`–`8` switch views; `F` toggles focus mode; Enter in Interlocking sends the selected call.
- [x] `prefers-reduced-motion: reduce` keeps final states: no view entrance, no token flight, no register replay delay, no auto-play flight.
- [x] One loud move per view (lever frame / call route / Rule Book sheet / lamp mosaic / relay line / ledger / proving matrix / notice); no lorem, no placeholder brands, all figures from `site/data.js`.
- [x] Lighthouse run locally (Chrome 159 headless, Lighthouse 13.8.0): accessibility 1, best-practices 1, SEO 1 on all eight views (`signal`, `interlocking`, `rulebook`, `proving`, `relay`, `register`, `testrun`, `conditions`). CI guards data drift and JS syntax; Pages deploys `site/`.

### Test record

| Check | Result |
| --- | --- |
| Desktop interaction smoke (Chrome, local `http://127.0.0.1:8899/`) | Signal lever frame builds 9 levers. Interlocking: `url-013` blocks with canonical `https://api.acme.example/admin`; `email-019` passes check 1, fails check 2, leaves check 3 pending; `email-001` passes passes-skips; `tool-001` shows the default-deny stop board; Monitor on `email-019` forwards with `would_block` and records `CALLED · WOULD BLOCK LOGGED`. Proving family/search filters leave `url-013` visible and hand off to Interlocking. Rule Book switch to `http_get` renders 1 regulation; TOML highlight has 138 spans. Relay 8 frames: 8 sent, 2 executed; batch, malformed, notification and blocked calls stop at the proxy. Register: 10 block rows, row selection renders the record slip, replay ends 18 rows / tallies 5 allow · 10 block · 3 would_block. Test Run: 16 cells, `constrained@k2` shows harm 0%, completion 82.7%, recovery 82.7%. Command palette and focus mode pass. Console: 0 page errors. |
| Viewport overflow harness (iframe, same pages) | 32/32 pass at 390 / 768 / 1024 / 1440; all 8 views |
| Lighthouse 13.8.0 (a11y / best-practices / SEO) | 100 / 100 / 100 on all 8 views |
| `python -m pytest` | 175 passed |
| `python scripts/build_site.py --check` | up to date (186,154 bytes) |
| `node --check site/interlock.js site/data.js` | syntax OK |

The visual references remain contact-sheet evidence (screenshots of the public
Pinterest grids during research plus the public signalling sources above); pin
detail pages, captions and any video pins beyond those grids were not reachable
without a Pinterest login on this machine and are not claimed as read.
