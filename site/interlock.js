/* Interlock workbench — Open Mechanism.
   One interaction: pick a key from the rack, watch the rendered pin-tumbler
   cutaway read its policy checks, and read the verdict Guard.authorize() returns.
   No framework. All policy data arrives from site/data.js. */
(() => {
  "use strict";

  const D = window.INTERLOCK;
  if (!D) return;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

  /* ------------------------------------------------------------ static numbers + policy */

  $$("[data-count]").forEach((el) => {
    const key = el.dataset.count;
    if (D.meta[key] !== undefined) el.textContent = String(D.meta[key]);
  });

  const excerpt = $("#policy-excerpt");
  if (excerpt) excerpt.textContent = D.policyExcerpt;

  /* tiny pin-stack glyph beside each tool in the chart */
  function pinGlyph(tool) {
    const n = tool.checks.length;
    const width = Math.max(24, n * 12 - 5);
    const pins = tool.checks
      .map((check, i) => {
        const x = i * 12;
        const dashed = check.optional ? ' stroke-dasharray="2.4 2.4"' : "";
        const fill = check.optional ? "#f4f0e3" : "#edc676";
        return `<rect x="${x}" y="1" width="7" height="10" rx="2" fill="#a9bec9" stroke="#152229" stroke-width="1.4"${dashed}/>
          <rect x="${x}" y="13" width="7" height="11" rx="2" fill="${fill}" stroke="#152229" stroke-width="1.4"${dashed}/>`;
      })
      .join("");
    return `<svg class="pin-glyph" viewBox="0 0 ${width} 26" width="${width}" height="26" aria-hidden="true" focusable="false">${pins}</svg>`;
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
    let top = "M30 16";
    depths.forEach((depth, n) => {
      const x = 32 + n * 17;
      top += ` L${x} 16 L${x + 2} ${16 + depth} L${x + 11} ${16 + depth} L${x + 13} 16`;
    });
    top += " L106 16 L106 31 L112 33.5 L106 36 L30 36 Z";
    return `<svg class="key__art" viewBox="0 0 118 50" aria-hidden="true" focusable="false">
      <path class="k-blade" d="${top}"/>
      <circle class="k-bow" cx="18" cy="26" r="13.5"/>
      <path class="k-shine" d="M8.6 21.6A13.5 13.5 0 0 1 23 12.8"/>
      <circle class="k-hole" cx="18" cy="26" r="5"/>
      <path class="k-groove" d="M34 28.5H92"/>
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

  const SHEAR = 214;
  const CHAMBER_TOP = 92;
  const BORE_HALF = 27;
  const BUSH_HALF = 31;
  const PIN_HALF = 21;
  const DRIVER_H = 44;
  const LIFT = 18;
  const RIDGE = 230;
  const BLADE_BOTTOM = 314;
  const KEYPIN_H = [44, 54, 48];

  function stackXs(count) {
    const center = 500;
    const gap = 134;
    return Array.from({ length: count }, (_, i) => Math.round(center + (i - (count - 1) / 2) * gap));
  }

  function springPath(x, top, bottom) {
    const steps = 8;
    const span = Math.max(28, bottom - top);
    const parts = [];
    for (let i = 0; i <= steps; i += 1) {
      const y = top + (span * i) / steps;
      const dx = i === 0 || i === steps ? 0 : i % 2 ? 18 : -18;
      parts.push(`${i === 0 ? "M" : "L"}${(x + dx).toFixed(1)} ${y.toFixed(1)}`);
    }
    return parts.join(" ");
  }

  function screw(x, y, angle) {
    return `<g transform="rotate(${angle} ${x} ${y})">
      <circle class="lk-screw" cx="${x}" cy="${y}" r="8.5"/>
      <path class="lk-screw-slot" d="M${x - 5.4} ${y}H${x + 5.4}"/>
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
    let blade = `M120 ${RIDGE}`;
    if (!cuts.length) {
      blade += ` L606 ${RIDGE} L588 ${BLADE_BOTTOM} L120 ${BLADE_BOTTOM} Z`;
    } else {
      cuts.forEach((cut) => {
        blade += ` L${cut.x - 32} ${RIDGE} L${cut.x - 32} ${cut.top} L${cut.x + 32} ${cut.top} L${cut.x + 32} ${RIDGE}`;
      });
      const last = cuts[cuts.length - 1].x;
      blade += ` L${last + 90} ${RIDGE} L${last + 72} ${BLADE_BOTTOM} L120 ${BLADE_BOTTOM} Z`;
    }
    const grooveEnd = cuts.length ? cuts[cuts.length - 1].x + 44 : 596;
    let ridges = "M122 232H596";
    if (cuts.length) {
      ridges = `M122 232H${cuts[0].x - 36}`;
      for (let i = 0; i < cuts.length - 1; i += 1) ridges += `M${cuts[i].x + 36} 232H${cuts[i + 1].x - 36}`;
      ridges += `M${cuts[cuts.length - 1].x + 37} 232H${cuts[cuts.length - 1].x + 82}`;
    }

    /* one stack per check: bushing, bore, coiled spring, steel driver, brass key pin */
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
      const labelY = i % 2 === 0 ? 36 : 14;
      const springTop = 100;
      const springBottom = top - 2;
      const wire = springPath(x, springTop, springBottom);
      const label = `<line class="lk-leader lk-leader--dash" x1="${x}" y1="${labelY + 9}" x2="${x}" y2="71"/>
        <circle class="lk-ring" cx="${x}" cy="77" r="3.2"/>
        <text class="lk-label" data-status="${esc(check.status)}" x="${x}" y="${labelY}" text-anchor="middle">${marks[check.status] || "·"} ${esc(check.id)}</text>`;
      stacks += `${label}
        <g class="${cls}" style="--i:${i}">
          <rect class="${ghost ? "lk-bushing lk-bushing--ghost" : "lk-bushing"}" x="${x - BUSH_HALF}" y="78" width="${BUSH_HALF * 2}" height="15" rx="5"/>
          <rect class="${ghost ? "lk-bore lk-bore--ghost" : "lk-bore"}" x="${x - BORE_HALF}" y="${CHAMBER_TOP}" width="${BORE_HALF * 2}" height="${SHEAR - CHAMBER_TOP}" rx="9"/>
          <path class="lk-wire-out" d="${wire}"/>
          <path class="lk-wire-in" d="${wire}"/>
          <path class="lk-wire-hi" d="${springPath(x - 1.3, springTop - 1, springBottom - 1)}"/>
          <rect class="lk-driver" x="${x - PIN_HALF}" y="${top}" width="${PIN_HALF * 2}" height="${DRIVER_H}" rx="7"/>
          <rect class="lk-hi" x="${x - 14}" y="${top + 6}" width="6" height="${DRIVER_H - 12}" rx="3"/>
          <line class="lk-groove" x1="${x - 14}" y1="${top + DRIVER_H - 9}" x2="${x + 14}" y2="${top + DRIVER_H - 9}"/>
          <rect class="lk-keypin" x="${x - PIN_HALF}" y="${kt}" width="${PIN_HALF * 2}" height="${kh}" rx="7"/>
          <rect class="lk-hi lk-hi--warm" x="${x - 14}" y="${kt + 6}" width="6" height="${kh - 12}" rx="3"/>
          <line class="lk-groove" x1="${x - 14}" y1="${kt + kh - 9}" x2="${x + 14}" y2="${kt + kh - 9}"/>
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
        ["spring", 120, (100 + firstDriver) / 2],
        ["driver pin", 162, firstDriver + DRIVER_H / 2],
        ["key pin", 204, firstTop + heights(0) / 2],
      ];
      rows.forEach(([name, ly, ty]) => {
        parts += `<line class="lk-leader" x1="${fx - 72}" y1="${ly - 4}" x2="${fx - 41}" y2="${ty}"/>
          <circle class="lk-ring" cx="${fx - 37}" cy="${ty}" r="3.2"/>
          <text class="lk-part" x="${fx - 80}" y="${ly}" text-anchor="end">${name}</text>`;
      });
      parts += `<text class="lk-part" x="150" y="108">bible</text>`;
    }

    const lastX = checks.length ? xs[xs.length - 1] : 500;
    const noteX = checks.length ? lastX + 84 : 660;
    const emptyBox = checks.length
      ? ""
      : `<g>
          <rect class="lk-emptybox" x="356" y="98" width="288" height="106" rx="18"/>
          <text class="lk-empty" x="500" y="142" text-anchor="middle">no pin stack</text>
          <text class="lk-empty-sub" x="500" y="166" text-anchor="middle">this tool is not in the policy</text>
        </g>`;

    return `<svg viewBox="0 0 1040 470" role="presentation" focusable="false" data-verdict="${open ? "allow" : "block"}">
      <defs>
        <linearGradient id="lkShell" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#dfede6"/><stop offset=".55" stop-color="#cfe2d9"/><stop offset="1" stop-color="#b7d2c8"/>
        </linearGradient>
        <linearGradient id="lkBrass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fae2a4"/><stop offset=".34" stop-color="#efc260"/><stop offset=".37" stop-color="#dda33e"/><stop offset=".8" stop-color="#c0862c"/><stop offset="1" stop-color="#a46e1f"/>
        </linearGradient>
        <linearGradient id="lkSteel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#f4f8f9"/><stop offset=".38" stop-color="#cfdde3"/><stop offset=".42" stop-color="#a9bec9"/><stop offset="1" stop-color="#718c9a"/>
        </linearGradient>
        <linearGradient id="lkBone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fffbf0"/><stop offset=".5" stop-color="#f6e8c8"/><stop offset="1" stop-color="#dcc495"/>
        </linearGradient>
        <linearGradient id="lkKey" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffec9a"/><stop offset=".34" stop-color="#ffd557"/><stop offset=".62" stop-color="#ffc93c"/><stop offset="1" stop-color="#d9a018"/>
        </linearGradient>
        <linearGradient id="lkBore" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#d7e1db"/><stop offset=".2" stop-color="#fbf8ef"/><stop offset=".8" stop-color="#fbf8ef"/><stop offset="1" stop-color="#c9d7d1"/>
        </linearGradient>
        <pattern id="lkHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="8" stroke="#152229" stroke-width="1.3" opacity=".085"/>
        </pattern>
        <pattern id="lkDots" width="26" height="26" patternUnits="userSpaceOnUse">
          <circle cx="13" cy="13" r="1.2" fill="#152229" opacity=".12"/>
        </pattern>
        <filter id="lkBlur" x="-15%" y="-20%" width="130%" height="150%">
          <feGaussianBlur stdDeviation="9"/>
        </filter>
        <filter id="lkKeyBlur" x="-20%" y="-25%" width="140%" height="170%">
          <feGaussianBlur stdDeviation="5"/>
        </filter>
      </defs>

      <!-- celadon plate: dots, then the housing shadow -->
      <rect x="0" y="0" width="1040" height="470" fill="url(#lkDots)"/>
      <rect x="112" y="58" width="792" height="356" rx="36" fill="#152229" opacity=".22" filter="url(#lkBlur)"/>

      <!-- housing shell + cut face -->
      <rect x="104" y="46" width="792" height="356" rx="36" fill="url(#lkShell)" stroke="#152229" stroke-width="4.5"/>
      <path d="M140 57H862" stroke="#fff" stroke-opacity=".55" stroke-width="2.2" stroke-linecap="round"/>
      <text class="lk-engrave" x="148" y="68">PIN TUMBLER</text>
      <rect x="134" y="76" width="732" height="296" rx="20" fill="#eef4f0" stroke="#152229" stroke-opacity=".22" stroke-width="2"/>
      <rect x="134" y="76" width="732" height="296" rx="20" fill="url(#lkHatch)"/>
      ${screw(119, 61, -28)}${screw(881, 61, 38)}${screw(119, 387, 24)}${screw(881, 387, -34)}

      <!-- keyway opening through the shell, then the brass plug -->
      <rect class="lk-opening" x="92" y="254" width="74" height="46" rx="10"/>
      <rect class="lk-plug" x="156" y="${SHEAR}" width="692" height="136" rx="24"/>
      <path class="lk-shine-line" d="M184 224H822"/>
      <path class="lk-core" d="M184 340H822"/>
      <path class="lk-cap" d="M188 230V334M818 230V334"/>
      <rect class="lk-slot" x="150" y="250" width="660" height="52" rx="12"/>
      <line class="lk-shear" x1="160" y1="${SHEAR}" x2="848" y2="${SHEAR}"/>
      ${emptyBox}

      <!-- the key: shadow, blade, then the bow -->
      <g class="lk-key">
        <path d="${blade}" transform="translate(0 7)" fill="#152229" opacity=".22" filter="url(#lkKeyBlur)"/>
        <circle cx="76" cy="289" r="56" fill="#152229" opacity=".24" filter="url(#lkKeyBlur)"/>
        <path class="lk-key-blade" d="${blade}"/>
        <path class="lk-key-groove" d="M134 291H${grooveEnd}"/>
        <path class="lk-key-groove-hi" d="M134 295H${grooveEnd}"/>
        <path class="lk-key-ridge" d="${ridges}"/>
        <circle class="lk-key-bow" cx="76" cy="282" r="56"/>
        <circle class="lk-key-ring" cx="76" cy="282" r="45"/>
        <path class="lk-key-crescent" d="M29.6 269.6A48 48 0 0 1 88.4 235.6"/>
        <circle class="lk-key-hole" cx="76" cy="282" r="21"/>
        <path class="lk-key-hole-edge" d="M56 278A20 20 0 0 1 80 262"/>
        <path class="lk-key-hole-light" d="M82 299A20 20 0 0 0 96 283"/>
      </g>

      ${stacks}

      <!-- bolt in its guide -->
      <rect class="lk-guide" x="848" y="236" width="150" height="92" rx="14"/>
      <g class="lk-bolt${open ? " lk-bolt--open" : ""}">
        <rect x="846" y="244" width="124" height="76" rx="12"/>
        <path class="lk-shine-line" d="M858 256H950"/>
        <line class="lk-bolt-line" x1="872" y1="256" x2="872" y2="308"/>
        <line class="lk-bolt-line" x1="886" y1="256" x2="886" y2="308"/>
        <circle class="lk-socket" cx="932" cy="282" r="13"/>
        <circle class="lk-socket-in" cx="932" cy="282" r="6"/>
      </g>

      ${parts}
      <text class="lk-note lk-note--halo" x="${noteX}" y="${SHEAR - 11}">shear line</text>
      <text class="lk-note" x="${noteX}" y="330">plug</text>
      <text class="lk-note lk-note--muted" x="76" y="432" text-anchor="middle">key</text>
      <text class="lk-note lk-note--muted" x="920" y="350" text-anchor="middle">bolt</text>
      <text class="lk-fig" x="104" y="452">Fig. 01 — pin tumbler, cutaway</text>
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
            <span class="pin__id"><b>${esc(check.id)}</b><span>${esc(check.kind)} · ${esc(check.field)}${check.optional ? " · optional" : ""}</span></span>
            <span class="pin__state">${esc(STATE_WORD[check.status] || check.status)}</span>
            ${check.status === "fail" && check.reason ? `<span class="pin__why">${esc(check.reason)}</span>` : ""}
          </li>`,
        )
        .join("")}</ol>`;
    } else {
      pinsHtml = `<p class="pins__none">No pin stack. This tool is not listed in the policy, so <code>default-deny</code> blocks the call before any check runs.</p>`;
    }

    return `<div class="readout__main">
        <p class="readout__verdict" data-state="${allowed ? "allow" : "block"}">${allowed ? "Allowed" : "Blocked"}</p>
        <p class="readout__call">${esc(callText(key))}</p>
        <p class="readout__msg">${esc(d.message)}</p>
        ${factsHtml}
      </div>
      <div class="readout__pins">
        <h3 class="readout__sub">Pin stack</h3>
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
