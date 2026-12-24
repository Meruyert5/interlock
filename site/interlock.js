/* Interlock Works — the pin-tumbler sheet.
   Pick a key on the rack; the screenprint cutaway reads its policy checks in
   order, and the verdict is the one Guard.authorize() returns. No framework. */
(() => {
  "use strict";

  const D = window.INTERLOCK;
  if (!D) return;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

  const INK = "#1A251E";
  const CREAM = "#F7F0DC";
  const YELLOW = "#FFC81E";
  const RED = "#C63A20";

  /* ------------------------------------------------------------ static numbers + policy */

  $$("[data-count]").forEach((el) => {
    const key = el.dataset.count;
    if (D.meta[key] !== undefined) el.textContent = String(D.meta[key]);
  });

  /* rail numerals count up once when the rail enters view */
  const rail = $(".rail");
  const railNums = rail ? $$("[data-count]", rail) : [];
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (rail && railNums.length && "IntersectionObserver" in window && !reduced) {
    const targets = railNums.map((el) => ({ el, to: Number(el.textContent) || 0 }));
    const run = () => {
      const started = performance.now();
      const dur = 950;
      const step = (now) => {
        const p = Math.min(1, (now - started) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        targets.forEach(({ el, to }) => {
          el.textContent = String(Math.round(to * eased));
        });
        if (p < 1) {
          requestAnimationFrame(step);
        } else {
          targets.forEach(({ el, to }) => {
            el.textContent = String(to);
          });
        }
      };
      requestAnimationFrame(step);
    };
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          io.disconnect();
          run();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(rail);
  }

  const excerpt = $("#policy-excerpt");
  if (excerpt) excerpt.textContent = D.policyExcerpt;

  /* small screenprint pin stack beside each tool in the chart */
  function pinGlyph(tool) {
    const n = tool.checks.length;
    const width = Math.max(28, n * 15 - 5);
    const pins = tool.checks
      .map((check, i) => {
        const x = i * 15;
        const dashed = check.optional ? ' stroke-dasharray="3.4 2.6"' : "";
        const stroke = check.optional ? "#2B4BC4" : INK;
        const top = check.optional ? "#F7F0DC" : "#C3D2DD";
        const bottom = check.optional ? "#F7F0DC" : "#F0B146";
        return `<rect x="${x}" y="2" width="11" height="14" rx="2.5" fill="${top}" stroke="${stroke}" stroke-width="2.4"${dashed}/>
          <rect x="${x}" y="19" width="11" height="15" rx="2.5" fill="${bottom}" stroke="${stroke}" stroke-width="2.4"${dashed}/>`;
      })
      .join("");
    return `<svg class="pin-glyph" viewBox="0 0 ${width} 36" width="${width}" height="36" aria-hidden="true" focusable="false">${pins}</svg>`;
  }

  const chart = $("#pin-chart");
  if (chart) {
    chart.innerHTML = D.pinChart
      .map((tool) => {
        const pins = tool.checks
          .map((check) => {
            const meta = [check.field === check.kind ? check.kind : `${check.field} · ${check.kind}`];
            if (check.allow) meta.push(`${check.allow} allow`);
            if (check.deny) meta.push(`${check.deny} deny`);
            if (check.optional) meta.push("optional");
            return `<li class="chip"><b>${esc(check.id)}</b><span>${esc(meta.join(" · "))}</span></li>`;
          })
          .join("");
        return `<div class="chart__row">
          <span class="chart__tool">${esc(tool.name)}</span>
          ${pinGlyph(tool)}
          <ul class="chart__pins">${pins}</ul>
        </div>`;
      })
      .join("");
  }

  /* ------------------------------------------------------------ the rack */

  const BITTING = [
    [6, 4, 8, 5],
    [8, 5, 4, 7],
    [5, 8, 6, 9],
    [7, 4, 8, 5],
    [6, 9, 5, 7],
    [8, 5, 7, 6],
    [4, 7, 9, 5],
  ];

  function keyArt(index) {
    const depths = BITTING[index % BITTING.length];
    let top = "M35 16";
    depths.forEach((depth, n) => {
      const x = 39 + n * 18;
      top += ` L${x} 16 L${x + 2} ${16 + depth} L${x + 12} ${16 + depth} L${x + 14} 16`;
    });
    top += " L118 16 L126 25 L118 34 L35 34 Z";
    return `<svg class="key__art" viewBox="0 0 134 52" aria-hidden="true" focusable="false">
      <path class="k-blade" d="${top}"/>
      <circle class="k-bow" cx="20" cy="26" r="14"/>
      <path class="k-shine" d="M9 22A14 14 0 0 1 24 12"/>
      <circle class="k-hole" cx="20" cy="26" r="5.5"/>
      <path class="k-groove" d="M40 27H106"/>
    </svg>`;
  }

  function argPreview(key) {
    const entries = Object.entries(key.args || {});
    if (!entries.length) return "no arguments";
    return entries.map(([name, value]) => `${name} ${typeof value === "string" ? value : JSON.stringify(value)}`).join(", ");
  }

  const rack = $("#key-rack");
  if (rack) {
    rack.innerHTML = D.keys
      .map(
        (key, index) => `
        <button class="key" type="button" data-key="${index}" aria-pressed="false"
          aria-label="${esc(`${key.no}, ${key.tool}, ${argPreview(key)}`)}">
          ${keyArt(index)}
          <span class="key__no">${esc(key.no)}</span>
          <span class="key__tool">${esc(key.tool)}</span>
        </button>`,
      )
      .join("");
    rack.addEventListener("click", (event) => {
      const button = event.target.closest(".key");
      if (!button) return;
      const index = Number(button.dataset.key);
      if (Number.isInteger(index)) selectKey(index);
    });
  }

  /* ------------------------------------------------------------ the cutaway drawing */

  const SHEAR = 232;
  const CHAMBER_TOP = 114;
  const BORE_HALF = 34;
  const SLEEVE_HALF = 40;
  const PIN_HALF = 30;
  const DRIVER_H = 50;
  const LIFT = 20;
  const RIDGE = 252;
  const BLADE_BOTTOM = 338;
  const KEYPIN_H = [48, 60, 52];

  function stackXs(count) {
    const center = 600;
    const gap = 150;
    return Array.from({ length: count }, (_, i) => Math.round(center + (i - (count - 1) / 2) * gap));
  }

  function springPath(x, top, bottom) {
    const steps = 8;
    const span = Math.max(30, bottom - top);
    const parts = [];
    for (let i = 0; i <= steps; i += 1) {
      const y = top + (span * i) / steps;
      const dx = i === 0 || i === steps ? 0 : i % 2 ? 24 : -24;
      parts.push(`${i === 0 ? "M" : "L"}${(x + dx).toFixed(1)} ${y.toFixed(1)}`);
    }
    return parts.join(" ");
  }

  function boltScrew(x, y) {
    return `<g transform="rotate(-30 ${x} ${y})">
      <circle cx="${x}" cy="${y}" r="10" fill="${YELLOW}" stroke="${INK}" stroke-width="3.6"/>
      <path d="M${x - 5.4} ${y}H${x + 5.4}" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>
    </g>`;
  }

  function lockSvg(key) {
    const checks = key.checks;
    const xs = stackXs(checks.length);
    const heights = (i) => KEYPIN_H[i % KEYPIN_H.length];
    const open = key.decision.action === "allow";

    /* key blade: top edge dips to each pin's cut depth */
    const cuts = checks.map((check, i) => {
      const pinTop = check.status === "fail" ? SHEAR - LIFT : SHEAR;
      return { x: xs[i], top: pinTop + heights(i) };
    });
    const notch = 38;
    let blade = `M124 ${RIDGE}`;
    if (!cuts.length) {
      blade += ` L846 ${RIDGE} L828 ${BLADE_BOTTOM} L124 ${BLADE_BOTTOM} Z`;
    } else {
      cuts.forEach((cut) => {
        blade += ` L${cut.x - notch} ${RIDGE} L${cut.x - notch} ${cut.top} L${cut.x + notch} ${cut.top} L${cut.x + notch} ${RIDGE}`;
      });
      const last = cuts[cuts.length - 1].x;
      blade += ` L${last + 96} ${RIDGE} L${last + 78} ${BLADE_BOTTOM} L124 ${BLADE_BOTTOM} Z`;
    }
    const grooveEnd = cuts.length ? cuts[cuts.length - 1].x + 52 : 826;

    let ridges = `M132 259H${cuts.length ? cuts[0].x - notch - 4 : 842}`;
    if (cuts.length) {
      ridges = `M132 259H${cuts[0].x - notch - 4}`;
      for (let i = 0; i < cuts.length - 1; i += 1) ridges += `M${cuts[i].x + notch + 4} 259H${cuts[i + 1].x - notch - 4}`;
      ridges += `M${cuts[cuts.length - 1].x + notch + 4} 259H${cuts[cuts.length - 1].x + 90}`;
    }

    /* one stack per check */
    const marks = { pass: "✓", fail: "✕", skip: "–", pending: "·" };
    let stacks = "";
    checks.forEach((check, i) => {
      const x = xs[i];
      const kh = heights(i);
      const ghost = check.status === "skip" || check.status === "pending";
      const fail = check.status === "fail";
      const pinTop = fail ? SHEAR - LIFT : SHEAR;
      const driverTop = pinTop - DRIVER_H;
      const top = ghost ? SHEAR - DRIVER_H : driverTop;
      const kt = ghost ? SHEAR : pinTop;
      const cls = `lk-stack${fail ? " is-binding" : ""}${ghost ? " is-ghost" : ""}`;
      const labelY = i % 2 === 0 ? 38 : 14;
      const wire = springPath(x, 120, top - 2);
      const capFill = ghost ? "#F7F0DC" : "url(#lkSteelPat)";
      const capDash = ghost ? ' stroke-dasharray="8 6"' : "";
      const label = `<line class="lk-leader" x1="${x}" y1="${labelY + 10}" x2="${x}" y2="82"/>
        <circle class="lk-ring" cx="${x}" cy="88" r="5.5"/>
        <text class="lk-label" data-status="${esc(check.status)}" x="${x}" y="${labelY}" text-anchor="middle">${marks[check.status] || "·"} ${esc(check.id)}</text>`;
      stacks += `${label}
        <g class="${cls}" style="--i:${i}">
          <rect x="${x - SLEEVE_HALF}" y="94" width="${SLEEVE_HALF * 2}" height="20" rx="6" fill="${capFill}" stroke="${INK}" stroke-width="5"${capDash}/>
          <rect class="lk-bore" x="${x - BORE_HALF}" y="${CHAMBER_TOP}" width="${BORE_HALF * 2}" height="${SHEAR - CHAMBER_TOP}" rx="6"/>
          <path class="lk-wire-out" d="${wire}"/>
          <path class="lk-wire-in" d="${wire}"/>
          <path class="lk-wire-hi" d="${springPath(x - 1.6, 119, top - 3)}"/>
          <rect class="lk-driver" x="${x - PIN_HALF}" y="${top}" width="${PIN_HALF * 2}" height="${DRIVER_H}" rx="6"/>
          <rect class="lk-hi" x="${x - 18}" y="${top + 8}" width="10" height="${DRIVER_H - 16}" rx="3"/>
          <path class="lk-groove" d="M${x - 17} ${top + DRIVER_H - 11}H${x + 17}"/>
          <rect class="lk-keypin" x="${x - PIN_HALF}" y="${kt}" width="${PIN_HALF * 2}" height="${kh}" rx="6"/>
          <rect class="lk-hi lk-hi--warm" x="${x - 18}" y="${kt + 8}" width="10" height="${kh - 16}" rx="3"/>
          <path class="lk-groove" d="M${x - 17} ${kt + kh - 11}H${x + 17}"/>
        </g>`;
    });

    /* part names with leaders to the first stack */
    let parts = "";
    if (checks.length) {
      const fx = xs[0];
      const firstFail = checks[0].status === "fail";
      const firstTop = firstFail ? SHEAR - LIFT : SHEAR;
      const firstDriver = firstTop - DRIVER_H;
      const rows = [
        ["spring", 148, (120 + firstDriver) / 2],
        ["driver pin", 182, firstDriver + DRIVER_H / 2],
        ["key pin", 216, firstTop + heights(0) / 2],
      ];
      const labelX = fx - 100;
      rows.forEach(([name, ly, ty]) => {
        parts += `<line class="lk-leader" x1="${labelX + 8}" y1="${ly - 6}" x2="${fx - 50}" y2="${ty}"/>
          <circle class="lk-ring" cx="${fx - 45}" cy="${ty}" r="5.5"/>
          <text class="lk-part" x="${labelX}" y="${ly}" text-anchor="end">${name}</text>`;
      });
      parts += `<text class="lk-part lk-part--plain" x="180" y="140">bible</text>`;
    }

    const lastX = checks.length ? xs[xs.length - 1] : 600;
    const noteX = checks.length ? lastX + 94 : 820;
    const emptyBox = checks.length
      ? ""
      : `<rect class="lk-emptybox" x="420" y="126" width="360" height="108" rx="12"/>
         <text class="lk-empty" x="600" y="172" text-anchor="middle">no pin stack</text>
         <text class="lk-empty-sub" x="600" y="200" text-anchor="middle">this tool is not in the policy</text>`;

    return `<svg class="cutaway" viewBox="0 0 1240 520" role="presentation" focusable="false" data-verdict="${open ? "allow" : "block"}">
      <defs>
        <pattern id="lkField" width="14" height="14" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="1.5" fill="${INK}" opacity=".13"/>
        </pattern>
        <pattern id="lkHatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="9" stroke="${INK}" stroke-width="2" opacity=".1"/>
        </pattern>
        <pattern id="lkSteelPat" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
          <rect width="7" height="7" fill="#C3D2DD"/>
          <circle cx="2.4" cy="2.4" r="1.9" fill="#3E5C7A" opacity=".5"/>
        </pattern>
        <pattern id="lkBrassPat" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
          <rect width="7" height="7" fill="#F0B146"/>
          <circle cx="2.4" cy="2.4" r="1.9" fill="#B9771F" opacity=".55"/>
        </pattern>
        <pattern id="lkYellowPat" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
          <rect width="7" height="7" fill="${YELLOW}"/>
          <circle cx="2.4" cy="2.4" r="1.9" fill="#E28E17" opacity=".6"/>
        </pattern>
        <pattern id="lkCutPat" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="9" stroke="${INK}" stroke-width="2" opacity=".09"/>
        </pattern>
        <clipPath id="lkClipPlug"><rect x="180" y="${SHEAR}" width="780" height="144" rx="14"/></clipPath>
        <clipPath id="lkClipBlade"><path d="${blade}"/></clipPath>
        <clipPath id="lkClipBow"><circle cx="96" cy="304" r="64"/></clipPath>
        <clipPath id="lkClipBolt"><rect x="962" y="258" width="150" height="94" rx="10"/></clipPath>
      </defs>

      <!-- sheet field + registration -->
      <rect width="1240" height="520" fill="url(#lkField)"/>
      <g stroke="${INK}" stroke-width="3" stroke-linecap="square" opacity=".55">
        <path d="M20 28h16M28 20v16"/><path d="M1204 28h16M1212 20v16"/>
        <path d="M20 492h16M28 484v16"/><path d="M1204 492h16M1212 484v16"/>
      </g>

      <!-- housing: ink shell with hard shadow -->
      <rect x="133" y="73" width="912" height="372" rx="20" fill="${INK}" opacity=".16"/>
      <rect x="125" y="65" width="912" height="372" rx="20" fill="${INK}"/>
      <rect x="125" y="65" width="912" height="372" rx="20" fill="url(#lkHatch)"/>
      <path d="M152 75H1010" stroke="${CREAM}" stroke-opacity=".45" stroke-width="3.4" stroke-linecap="round"/>
      <text x="180" y="93" font-family="'Fragment Mono', monospace" font-size="12" letter-spacing="2" fill="${CREAM}" opacity=".8">PIN TUMBLER</text>
      ${boltScrew(149, 89)}${boltScrew(1013, 89)}${boltScrew(149, 413)}${boltScrew(1013, 413)}

      <!-- cut face -->
      <rect x="158" y="97" width="846" height="308" rx="10" fill="${CREAM}" stroke="${INK}" stroke-width="5"/>
      <rect x="158" y="97" width="846" height="308" rx="10" fill="url(#lkCutPat)"/>

      <!-- key opening through the shell -->
      <rect x="118" y="274" width="78" height="44" rx="8" fill="${INK}"/>

      <!-- brass plug -->
      <rect x="180" y="${SHEAR}" width="780" height="144" rx="14" fill="#F0B146"/>
      <g clip-path="url(#lkClipPlug)">
        <rect x="180" y="${SHEAR}" width="780" height="144" fill="url(#lkBrassPat)"/>
        <rect x="198" y="${SHEAR + 13}" width="744" height="10" rx="5" fill="${CREAM}" opacity=".85"/>
        <rect x="180" y="356" width="780" height="22" fill="${INK}" opacity=".2"/>
        <path d="M214 240V370M926 240V370" stroke="${INK}" stroke-width="4" opacity=".25"/>
      </g>
      <rect x="180" y="${SHEAR}" width="780" height="144" rx="14" fill="none" stroke="${INK}" stroke-width="6"/>

      <!-- keyway slot + shear line -->
      <rect x="180" y="270" width="746" height="50" rx="10" fill="${INK}"/>
      <line class="lk-shear" x1="192" y1="${SHEAR}" x2="960" y2="${SHEAR}" stroke="${INK}" stroke-width="4" stroke-dasharray="12 9"/>

      <!-- empty housing for an unlisted tool -->
      ${emptyBox}

      <!-- yellow key -->
      <g class="lk-key">
        <path d="${blade}" transform="translate(9 11)" fill="${INK}" opacity=".16"/>
        <circle cx="105" cy="315" r="64" fill="${INK}" opacity=".16"/>
        <path d="${blade}" fill="${YELLOW}"/>
        <g clip-path="url(#lkClipBlade)">
          <rect x="110" y="306" width="860" height="36" fill="url(#lkYellowPat)"/>
          <path class="lk-key-ridge" d="${ridges}"/>
          <path class="lk-key-groove" d="M140 304H${grooveEnd}"/>
          <path class="lk-key-groove-hi" d="M140 311H${grooveEnd}"/>
        </g>
        <path d="${blade}" fill="none" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
        <circle cx="96" cy="304" r="64" fill="${YELLOW}"/>
        <g clip-path="url(#lkClipBow)">
          <path d="M30 304 A66 66 0 0 0 162 304 L162 380 L30 380 Z" fill="url(#lkYellowPat)"/>
          <circle cx="96" cy="304" r="51" fill="none" stroke="${INK}" stroke-width="4"/>
          <path d="M52 279A50 50 0 0 1 118 252" fill="none" stroke="${CREAM}" stroke-width="9" stroke-linecap="round"/>
        </g>
        <circle cx="96" cy="304" r="64" fill="none" stroke="${INK}" stroke-width="6"/>
        <circle cx="96" cy="304" r="26" fill="${CREAM}" stroke="${INK}" stroke-width="6"/>
      </g>

      ${stacks}

      <!-- machined bolt in its guide -->
      <rect class="lk-guide" x="972" y="244" width="212" height="124" rx="12"/>
      <g class="lk-bolt${open ? " lk-bolt--open" : ""}">
        <rect x="962" y="258" width="150" height="94" rx="10" fill="#C3D2DD"/>
        <g clip-path="url(#lkClipBolt)">
          <rect x="962" y="258" width="150" height="94" fill="url(#lkSteelPat)"/>
          <rect x="974" y="268" width="126" height="9" rx="4.5" fill="${CREAM}" opacity=".9"/>
          <path d="M996 262V350M1014 262V350" stroke="${INK}" stroke-width="4" opacity=".3"/>
          <circle cx="1068" cy="304" r="19" fill="${INK}"/>
        </g>
        <circle cx="1068" cy="304" r="19" fill="${INK}" stroke="${INK}" stroke-width="4"/>
        <circle cx="1068" cy="304" r="7.5" fill="#C3D2DD"/>
        <rect x="962" y="258" width="150" height="94" rx="10" fill="none" stroke="${INK}" stroke-width="5.5"/>
      </g>

      ${parts}
      <line class="lk-leader" x1="${noteX - 30}" y1="${SHEAR - 12}" x2="${noteX - 14}" y2="${SHEAR - 3}"/>
      <circle class="lk-ring" cx="${noteX - 33}" cy="${SHEAR}" r="5.5"/>
      <text class="lk-part lk-part--plain" x="${noteX}" y="${SHEAR - 12}">shear line</text>
      <text class="lk-part lk-part--plain" x="${noteX}" y="358">plug</text>
      <text class="lk-part lk-part--plain" x="96" y="474" text-anchor="middle">key</text>
      <text class="lk-part lk-part--plain" x="1096" y="404" text-anchor="middle">bolt</text>
    </svg>`;
  }

  /* ------------------------------------------------------------ the readout */

  const STATE_WORD = { pass: "pass", fail: "binds", skip: "skipped", pending: "not reached" };

  function callText(key) {
    const entries = Object.entries(key.args || {});
    if (!entries.length) return `${key.tool}()`;
    return `${key.tool}(${entries.map(([name, value]) => `${name}=${JSON.stringify(value)}`).join(", ")})`;
  }

  function canonicalText(value) {
    if (value && typeof value === "object" && !Array.isArray(value) && "error" in value) {
      return `invalid: ${value.error}`;
    }
    return JSON.stringify(value);
  }

  function readoutHtml(key) {
    const d = key.decision;
    const allowed = d.action === "allow";
    const facts = [
      ["rule", esc(d.rule || "—")],
      ["action", esc(`${d.action} · ${d.mode}`)],
    ];
    if (d.field && d.value !== undefined) facts.push(["value", esc(JSON.stringify(d.value))]);

    const focus =
      key.checks.find((check) => check.status === "fail") ||
      key.checks.find((check) => check.status === "pass" && check.raw !== null && check.raw !== undefined);
    if (focus && focus.raw !== null && focus.raw !== undefined) {
      const raw = JSON.stringify(focus.raw);
      const cut = canonicalText(focus.canonical);
      if (raw !== cut) facts.push(["cut", `${esc(raw)} <span class="arrow" aria-hidden="true">→</span> ${esc(cut)}`]);
    }

    if (d.allowed_values && d.allowed_values.length) {
      facts.push(["allowed", d.allowed_values.map((pattern) => `<span class="pat">${esc(pattern)}</span>`).join(" ")]);
    }

    const factsHtml = `<dl class="facts">${facts
      .map(([label, value]) => `<div class="fact"><dt>${esc(label)}</dt><dd>${value}</dd></div>`)
      .join("")}</dl>`;

    let pinsHtml;
    if (key.checks.length) {
      pinsHtml = `<ol class="pins">${key.checks
        .map(
          (check) => `<li class="pin" data-status="${esc(check.status)}">
            <span class="pin__state">${esc(STATE_WORD[check.status] || check.status)}</span>
            <span class="pin__id"><b>${esc(check.id)}</b><span>${esc(check.kind)} · ${esc(check.field)}${check.optional ? " · optional" : ""}</span></span>
            ${check.status === "fail" && check.reason ? `<span class="pin__why">${esc(check.reason)}</span>` : ""}
          </li>`,
        )
        .join("")}</ol>`;
    } else {
      pinsHtml = `<p class="pins__none">No pin stack. This tool is not listed in the policy, so <code>default-deny</code> blocks the call before any check runs.</p>`;
    }

    return `<div class="readout__verdict-wrap">
        <p class="readout__verdict" data-state="${allowed ? "allow" : "block"}">${allowed ? "Allowed" : "Blocked"}</p>
        <p class="readout__call">${esc(callText(key))}</p>
        <p class="readout__msg">${esc(d.message)}</p>
      </div>
      <div class="readout__facts">
        <h3 class="readout__label">Decision</h3>
        ${factsHtml}
      </div>
      <div class="readout__pins">
        <h3 class="readout__label">Pin stack</h3>
        ${pinsHtml}
      </div>`;
  }

  /* ------------------------------------------------------------ turning a key */

  function selectKey(index, options = {}) {
    const key = D.keys[index];
    if (!key) return;
    const allowed = key.decision.action === "allow";
    const initial = options.initial === true;

    $$(".key").forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));

    const stage = $("#stage");
    if (!initial) stage.classList.remove("is-static");
    stage.dataset.verdict = allowed ? "allow" : "block";
    $("#stage-key").textContent = `${key.no} · ${key.tool}`;
    $("#stage-case").textContent = `case ${key.caseId}`;
    $("#lock-svg").innerHTML = lockSvg(key);
    $("#readout").innerHTML = readoutHtml(key);
    if (!initial) {
      $("#announce").textContent = `${key.no}, ${key.tool}: ${allowed ? "allowed" : "blocked"}. ${key.decision.reason}.`;
    }
  }

  const stage = $("#stage");
  if (stage && rack && D.keys.length) {
    stage.classList.add("is-static");
    selectKey(0, { initial: true });
  }
})();
