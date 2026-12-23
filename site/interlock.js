/* Interlock workbench — Open Mechanism.
   One interaction: pick a key from the rack, watch the pin-tumbler cutaway
   read its policy checks, and read the verdict Guard.authorize() returns.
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
        return `<div class="chart__row"><span class="chart__tool">${esc(tool.name)}</span><ul class="chart__pins">${pins}</ul></div>`;
      })
      .join("");
  }

  /* ------------------------------------------------------------ the rack */

  const BITTING = [
    [5, 4, 7, 5],
    [7, 5, 4, 6],
    [4, 6, 5, 7],
    [6, 4, 7, 4],
    [5, 7, 5, 6],
    [7, 4, 6, 5],
    [4, 5, 7, 6],
  ];

  function keyArt(index) {
    const depths = BITTING[index % BITTING.length];
    let top = "M26 14";
    depths.forEach((depth, n) => {
      const x = 29 + n * 17;
      top += ` L${x} 14 L${x + 2} ${14 + depth} L${x + 11} ${14 + depth} L${x + 13} 14`;
    });
    top += " L98 14 L98 28 L26 28 Z";
    return `<svg class="key__art" viewBox="0 0 104 42" aria-hidden="true" focusable="false">
      <path class="k-fill" d="${top}"/>
      <circle class="k-fill" cx="15" cy="21" r="11.5"/>
      <circle class="k-hole" cx="15" cy="21" r="4.4"/>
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
  const CHAMBER_TOP = 80;
  const CHAMBER_HALF = 26;
  const PIN_HALF = 24;
  const DRIVER_H = 42;
  const LIFT = 18;
  const RIDGE = 228;
  const BLADE_BOTTOM = 308;
  const KEYPIN_H = [42, 52, 46];

  function stackXs(count) {
    const center = 500;
    const gap = 132;
    return Array.from({ length: count }, (_, i) => Math.round(center + (i - (count - 1) / 2) * gap));
  }

  function springPath(x, top, bottom) {
    const steps = 6;
    const span = Math.max(24, bottom - top);
    const parts = [];
    for (let i = 0; i <= steps; i += 1) {
      const y = top + (span * i) / steps;
      const dx = i === 0 || i === steps ? 0 : i % 2 ? 14 : -14;
      parts.push(`${i === 0 ? "M" : "L"}${x + dx} ${y.toFixed(1)}`);
    }
    return parts.join(" ");
  }

  function lockSvg(key) {
    const checks = key.checks;
    const xs = stackXs(checks.length);
    const heights = (i) => KEYPIN_H[i % KEYPIN_H.length];
    const open = key.decision.action === "allow";

    /* blade: top edge dips to each pin's cut depth */
    const cuts = checks.map((check, i) => {
      const pinTop = check.status === "fail" ? SHEAR - LIFT : SHEAR;
      return { x: xs[i], top: pinTop + heights(i) };
    });
    let blade = `M126 ${RIDGE}`;
    if (!cuts.length) {
      blade += ` L610 ${RIDGE} L590 ${BLADE_BOTTOM} L126 ${BLADE_BOTTOM} Z`;
    } else {
      cuts.forEach((cut) => {
        blade += ` L${cut.x - 34} ${RIDGE} L${cut.x - 34} ${cut.top} L${cut.x + 34} ${cut.top} L${cut.x + 34} ${RIDGE}`;
      });
      const last = cuts[cuts.length - 1].x;
      blade += ` L${last + 88} ${RIDGE} L${last + 70} ${BLADE_BOTTOM} L126 ${BLADE_BOTTOM} Z`;
    }
    const grooveEnd = cuts.length ? cuts[cuts.length - 1].x + 46 : 592;

    /* one stack per check: chamber, spring, steel driver, bone key pin */
    const marks = { pass: "✓", fail: "✕", skip: "–", pending: "·" };
    let stacks = "";
    checks.forEach((check, i) => {
      const x = xs[i];
      const kh = heights(i);
      const ghost = check.status === "skip" || check.status === "pending";
      const fail = check.status === "fail";
      const pinTop = fail ? SHEAR - LIFT : SHEAR;
      const driverTop = pinTop - DRIVER_H;
      const cls = `lk-stack${fail ? " is-binding" : ""}${ghost ? " is-ghost" : ""}`;
      const labelY = i % 2 === 0 ? 36 : 16;
      const label = `<line class="lk-leader lk-leader--dash" x1="${x}" y1="${labelY + 10}" x2="${x}" y2="78"/>
        <text class="lk-label" data-status="${esc(check.status)}" x="${x}" y="${labelY}" text-anchor="middle">${marks[check.status] || "·"} ${esc(check.id)}</text>`;
      const ghostKeyTop = SHEAR;
      const ghostDriverTop = SHEAR - DRIVER_H;
      stacks += `${label}
        <g class="${cls}" style="--i:${i}">
          <rect class="${ghost ? "lk-chamber lk-chamber--ghost" : "lk-chamber"}" x="${x - CHAMBER_HALF}" y="${CHAMBER_TOP}" width="${CHAMBER_HALF * 2}" height="${SHEAR - CHAMBER_TOP}" rx="9"/>
          <path class="lk-spring" d="${springPath(x, 88, ghost ? ghostDriverTop : driverTop)}"/>
          <rect class="lk-driver" x="${x - PIN_HALF}" y="${ghost ? ghostDriverTop : driverTop}" width="${PIN_HALF * 2}" height="${DRIVER_H}" rx="6"/>
          <rect class="lk-keypin" x="${x - PIN_HALF}" y="${ghost ? ghostKeyTop : pinTop}" width="${PIN_HALF * 2}" height="${kh}" rx="6"/>
        </g>`;
    });

    /* part names point at the first stack, at its real heights */
    let parts = "";
    if (checks.length) {
      const fx = xs[0];
      const firstFail = checks[0].status === "fail";
      const firstTop = firstFail ? SHEAR - LIFT : SHEAR;
      const firstDriver = firstTop - DRIVER_H;
      const rows = [
        ["spring", 100, (88 + firstDriver) / 2],
        ["driver pin", 142, firstDriver + DRIVER_H / 2],
        ["key pin", 186, firstTop + heights(0) / 2],
      ];
      rows.forEach(([name, labelY, targetY]) => {
        parts += `<line class="lk-leader" x1="${fx - 64}" y1="${labelY - 4}" x2="${fx - CHAMBER_HALF - 2}" y2="${targetY}"/>
          <text class="lk-part" x="${fx - 70}" y="${labelY}" text-anchor="end">${name}</text>`;
      });
    }

    const lastX = checks.length ? xs[xs.length - 1] : 500;
    const noteX = checks.length ? lastX + 62 : 660;
    const emptyBox = checks.length
      ? ""
      : `<rect class="lk-emptybox" x="368" y="86" width="264" height="118" rx="18"/>
         <text class="lk-empty" x="500" y="138" text-anchor="middle">no pin stack</text>
         <text class="lk-empty-sub" x="500" y="162" text-anchor="middle">this tool is not in the policy</text>`;

    return `<svg viewBox="0 0 1040 420" role="presentation" focusable="false" data-verdict="${open ? "allow" : "block"}">
      <defs>
        <linearGradient id="lkBrass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#f7d88e"/><stop offset=".36" stop-color="#eebd5c"/><stop offset=".38" stop-color="#dda33f"/><stop offset="1" stop-color="#b77b27"/>
        </linearGradient>
        <linearGradient id="lkSteel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#eef4f6"/><stop offset=".42" stop-color="#c8d7de"/><stop offset=".45" stop-color="#a0b6c1"/><stop offset="1" stop-color="#758f9c"/>
        </linearGradient>
        <linearGradient id="lkBone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fffbf0"/><stop offset=".55" stop-color="#f4e8ca"/><stop offset="1" stop-color="#dfcda6"/>
        </linearGradient>
        <linearGradient id="lkKey" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ffe17b"/><stop offset=".45" stop-color="#ffc93c"/><stop offset="1" stop-color="#e9ad1f"/>
        </linearGradient>
      </defs>

      <rect class="lk-housing" x="128" y="52" width="748" height="320" rx="30"/>
      <text class="lk-note lk-note--muted" x="128" y="36">bible</text>
      <line class="lk-leader" x1="160" y1="42" x2="176" y2="60"/>

      <rect class="lk-plug" x="150" y="${SHEAR}" width="696" height="134" rx="20"/>
      <rect class="lk-slot" x="150" y="250" width="640" height="50" rx="8"/>
      <line class="lk-shear" x1="150" y1="${SHEAR}" x2="846" y2="${SHEAR}"/>

      ${emptyBox}

      <g class="lk-key">
        <path class="lk-key-blade" d="${blade}"/>
        <circle class="lk-key-bow" cx="74" cy="281" r="54"/>
        <circle cx="58" cy="262" r="9" fill="#fff" opacity=".32"/>
        <circle class="lk-key-hole" cx="74" cy="281" r="20"/>
        <path class="lk-key-groove" d="M132 288 L${grooveEnd} 288"/>
      </g>

      ${stacks}

      <g class="lk-bolt${open ? " lk-bolt--open" : ""}">
        <rect x="836" y="246" width="114" height="58" rx="9"/>
        <line class="lk-bolt-line" x1="864" y1="258" x2="864" y2="292"/>
        <line class="lk-bolt-line" x1="880" y1="258" x2="880" y2="292"/>
      </g>

      ${parts}
      <text class="lk-note" x="${noteX}" y="${SHEAR - 10}">shear line</text>
      <text class="lk-note" x="${noteX}" y="330">plug</text>
      <text class="lk-note lk-note--muted" x="74" y="396" text-anchor="middle">key</text>
      <text class="lk-note lk-note--muted" x="904" y="342" text-anchor="middle">bolt</text>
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
