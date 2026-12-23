/* Interlock workbench — The Cutting Bench.
   One interaction: bring a key (tool call) to the cylinder (the policy),
   watch the pins settle, and read the stamped verdict. No framework. */
(() => {
  "use strict";

  const D = window.INTERLOCK;
  if (!D) return;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------ static data from the policy */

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
        const chips = tool.checks
          .map((check) => {
            const detail = check.field === check.kind ? check.kind : `${check.field} · ${check.kind}`;
            return `<span class="pin-chip"><b>${esc(check.id)}</b><span>${esc(detail)}${check.optional ? " · optional" : ""}</span></span>`;
          })
          .join("");
        return `<div class="pin-row"><span class="pin-tool">${esc(tool.name)}</span><span class="pin-checks">${chips}</span></div>`;
      })
      .join("");
  }

  /* ------------------------------------------------------------ the rack */

  function argPreview(key) {
    const values = Object.values(key.args || {});
    if (!values.length) return "no arguments";
    const first = values[0];
    return typeof first === "string" ? first : JSON.stringify(first);
  }

  const rack = $("#key-rack");
  if (rack) {
    const tilts = [-0.8, 0.6, -0.4, 0.9, -0.6, 0.5, -0.3];
    rack.innerHTML = D.keys
      .map(
        (key, index) => `
        <button class="key-tag" type="button" data-key="${index}" aria-pressed="false" style="--tilt:${tilts[index % tilts.length]}deg"
          aria-label="${esc(`${key.no}, ${key.tool}, ${argPreview(key)}`)}">
          <span class="kt-no">${esc(key.no)}</span>
          <span class="kt-tool">${esc(key.tool)}</span>
          <span class="kt-arg">${esc(argPreview(key))}</span>
        </button>`,
      )
      .join("");
    rack.addEventListener("click", (event) => {
      const button = event.target.closest(".key-tag");
      if (!button) return;
      const index = Number(button.dataset.key);
      if (Number.isInteger(index)) selectKey(index);
    });
  }

  /* ------------------------------------------------------------ the cutaway geometry */

  const SHEAR = 210;
  const RIDGE = 226;
  const BLADE_BOTTOM = 306;
  const DRIVER_H = 40;
  const PIN_HALF = 21;
  const NOTCH_HALF = 34;
  const FAIL_LIFT = 24;
  const KEY_PIN_HEIGHTS = [44, 54, 48];

  function stackXs(count) {
    const center = 470;
    const gap = 126;
    return Array.from({ length: count }, (_, i) => Math.round(center + (i - (count - 1) / 2) * gap));
  }

  function springPath(x, top, bottom) {
    const steps = 6;
    const parts = [];
    for (let i = 0; i <= steps; i += 1) {
      const y = top + ((bottom - top) * i) / steps;
      const dx = i === 0 || i === steps ? 0 : i % 2 ? 14 : -14;
      parts.push(`${i === 0 ? "M" : "L"}${x + dx} ${y.toFixed(1)}`);
    }
    return parts.join(" ");
  }

  function captionsHtml(key) {
    if (!key.checks.length) {
      return `<div class="pin-captions" style="--n:1">
        <div class="pin-cap pin-cap--none">
          <div><b>NO PIN STACK · default-deny</b><span>${esc(key.tool)} has no cylinder in the rule book, so no key can turn it.</span></div>
        </div>
      </div>`;
    }
    const labels = { pass: "PASS", fail: "BINDS", skip: "SKIPPED", pending: "NOT REACHED" };
    return `<div class="pin-captions" style="--n:${key.checks.length}">
      ${key.checks
        .map(
          (check, i) => `
        <div class="pin-cap" data-status="${esc(check.status)}">
          <span class="cap-lamp" aria-hidden="true"></span>
          <div>
            <span class="cap-k">PIN ${String(i + 1).padStart(2, "0")} · ${labels[check.status] || esc(check.status.toUpperCase())}</span>
            <b class="cap-id">${esc(check.id)}</b>
            <span class="cap-field">${esc(check.kind)} · ${esc(check.field)}${check.optional ? " · optional" : ""}</span>
          </div>
        </div>`,
        )
        .join("")}
    </div>`;
  }

  function lockSvg(key) {
    const checks = key.checks;
    const xs = stackXs(checks.length);
    const heights = (i) => KEY_PIN_HEIGHTS[i % KEY_PIN_HEIGHTS.length];

    /* key blade: the top edge is a step function dipping to each cut depth */
    const cuts = checks.map((check, i) => {
      let top = 272;
      if (check.status === "pass") top = SHEAR + heights(i);
      if (check.status === "fail") top = SHEAR - FAIL_LIFT + heights(i);
      return { x: xs[i], top };
    });

    let bladePath = `M104 ${RIDGE}`;
    if (!cuts.length) {
      bladePath += ` L566 ${RIDGE} L544 ${BLADE_BOTTOM} L104 ${BLADE_BOTTOM} Z`;
    } else {
      cuts.forEach((cut) => {
        bladePath += ` L${cut.x - NOTCH_HALF} ${RIDGE} L${cut.x - NOTCH_HALF} ${cut.top} L${cut.x + NOTCH_HALF} ${cut.top} L${cut.x + NOTCH_HALF} ${RIDGE}`;
      });
      const last = cuts[cuts.length - 1].x;
      bladePath += ` L${last + 70} ${RIDGE} L${last + 48} ${BLADE_BOTTOM} L104 ${BLADE_BOTTOM} Z`;
    }

    /* pins: a spring, a steel driver pin and a bone key pin per check */
    let stacks = "";
    checks.forEach((check, i) => {
      const x = xs[i];
      const height = heights(i);
      const ghost = check.status === "skip" || check.status === "pending";
      const cls = check.status === "fail" ? "lk-stack is-binding" : ghost ? "lk-stack is-ghost" : "lk-stack";
      const delay = (0.16 + i * 0.1).toFixed(2);
      if (ghost) {
        stacks += `<g class="${cls}" style="--d:${delay}s">
          <rect class="lk-chamber lk-chamber--ghost" x="${x - 23}" y="58" width="46" height="152" rx="3"/>
          <line x1="${x - 12}" y1="196" x2="${x + 12}" y2="196" stroke="rgba(240,232,214,.45)" stroke-width="2.2" stroke-dasharray="2 4"/>
        </g>`;
      } else {
        const keyTop = check.status === "fail" ? SHEAR - FAIL_LIFT : SHEAR;
        const driverTop = keyTop - DRIVER_H;
        stacks += `<g class="${cls}" style="--d:${delay}s">
          <rect class="lk-chamber" x="${x - 23}" y="58" width="46" height="152" rx="3"/>
          <path class="lk-spring" d="${springPath(x, 64, driverTop)}"/>
          <rect class="lk-driver" x="${x - PIN_HALF}" y="${driverTop}" width="${PIN_HALF * 2}" height="${DRIVER_H}" rx="4"/>
          <rect class="lk-keypin" x="${x - PIN_HALF}" y="${keyTop}" width="${PIN_HALF * 2}" height="${height}" rx="4"/>
          ${check.status === "fail" ? `<circle class="lk-bind-ring" cx="${x}" cy="${SHEAR}" r="31"/>` : ""}
        </g>`;
      }
    });

    const bowDots = Array.from({ length: 12 }, (_, i) => {
      const angle = (-150 + i * 27.2) * (Math.PI / 180);
      return `<circle class="lk-knurl" cx="${(64 + Math.cos(angle) * 39).toFixed(1)}" cy="${(274 + Math.sin(angle) * 39).toFixed(1)}" r="2"/>`;
    }).join("");

    return `<svg viewBox="0 0 860 362" role="presentation" focusable="false">
      <defs>
        <linearGradient id="gBrass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#E9C378"/><stop offset=".55" stop-color="#C49544"/><stop offset="1" stop-color="#8B6227"/>
        </linearGradient>
        <linearGradient id="gSteel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#A6BEC8"/><stop offset="1" stop-color="#506B76"/>
        </linearGradient>
        <linearGradient id="gBone" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#FCF6E6"/><stop offset="1" stop-color="#D2C2A0"/>
        </linearGradient>
        <linearGradient id="gKey" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#FFE37F"/><stop offset=".6" stop-color="#F4C12C"/><stop offset="1" stop-color="#D09812"/>
        </linearGradient>
      </defs>

      <rect class="lk-housing" x="172" y="50" width="590" height="300" rx="22"/>
      <rect x="180" y="58" width="574" height="284" rx="16" fill="none" stroke="rgba(240,232,214,.08)" stroke-width="1.2"/>
      <text class="svg-note" x="192" y="78">BIBLE · PIN CHAMBERS</text>

      <rect class="lk-bolt-frame" x="772" y="204" width="88" height="112" rx="3"/>
      <circle class="lk-led" cx="826" cy="190" r="7"/>
      <g class="lk-bolt">
        <rect x="786" y="228" width="60" height="64" rx="4" fill="url(#gSteel)" stroke="#0a110c" stroke-width="2.4"/>
        <line class="lk-bolt-detail" x1="802" y1="240" x2="802" y2="280"/>
        <line class="lk-bolt-detail" x1="818" y1="240" x2="818" y2="280"/>
      </g>

      <rect class="lk-plug" x="104" y="${SHEAR}" width="660" height="112" rx="12"/>
      <rect class="lk-slot" x="104" y="250" width="660" height="24" rx="4"/>
      <line class="lk-shear" x1="118" y1="${SHEAR}" x2="766" y2="${SHEAR}"/>

      <text class="svg-note" x="122" y="${SHEAR - 9}">SHEAR LINE</text>
      <text class="svg-note" x="36" y="342">KEY</text>
      <text class="svg-note" x="122" y="342">PLUG</text>
      <text class="svg-note" x="778" y="342">BOLT</text>

      <g class="lk-key">
        <path class="lk-key-blade" d="${bladePath}"/>
        <circle class="lk-key-bow" cx="64" cy="274" r="54"/>
        <circle class="lk-key-groove-ring" cx="64" cy="274" r="40"/>
        <circle class="lk-key-hole" cx="64" cy="274" r="20"/>
        ${bowDots}
        <path class="lk-key-groove" d="M120 282 L${cuts.length ? cuts[cuts.length - 1].x + 24 : 550} 282"/>
      </g>

      ${stacks}
      ${checks.length ? "" : '<text class="svg-note" x="470" y="146" text-anchor="middle" style="font-size:13px;letter-spacing:2px">NO PIN STACK · UNLISTED TOOL</text>'}
    </svg>`;
  }

  /* ------------------------------------------------------------ turning a key */

  let runToken = 0;
  const state = { index: 0 };

  function selectKey(index, options = {}) {
    const key = D.keys[index];
    if (!key) return;
    state.index = index;
    const token = (runToken += 1);
    const animate = options.animate !== false && !reduced;

    $$(".key-tag").forEach((btn, i) => btn.setAttribute("aria-pressed", String(i === index)));

    const stage = $("#lock-stage");
    stage.classList.remove("is-inserted", "is-clear", "is-refused", "is-binding");
    stage.dataset.state = "idle";
    $("#lock-tool").textContent = key.tool;
    $("#lock-key-no").textContent = `Key ${key.no}`;
    $("#lock-status").textContent = "READING KEY…";

    const ticket = $("#ticket");
    ticket.dataset.state = "reading";
    $("#stamp").textContent = "READING";
    $("#ticket-kicker").textContent = `${key.no} · ${key.tool} · ${key.caseId}`;
    $("#ticket-msg").textContent = "Cutting raw values to canonical form and reading the pin stacks…";
    $("#ticket-meta").innerHTML = "";

    $("#lock-svg").innerHTML = lockSvg(key);
    $("#pin-captions").innerHTML = captionsHtml(key);

    if (!animate) {
      finishKey(key, token);
      return;
    }

    void stage.offsetWidth;
    requestAnimationFrame(() => {
      if (token === runToken) stage.classList.add("is-inserted");
    });

    (async () => {
      await sleep(700);
      if (token !== runToken) return;
      const binding = key.checks.some((check) => check.status === "fail");
      stage.classList.add("is-inserted");
      if (binding) stage.classList.add("is-binding");
      await sleep(binding ? 280 : 60);
      if (token !== runToken) return;
      finishKey(key, token);
    })();
  }

  function finishKey(key, token) {
    if (token !== runToken) return;
    const stage = $("#lock-stage");
    const decision = key.decision;
    const refused = decision.action === "block";
    stage.classList.add("is-inserted");
    stage.classList.add(refused ? "is-refused" : "is-clear");
    stage.dataset.state = refused ? "refused" : "clear";
    const failIndex = key.checks.findIndex((check) => check.status === "fail");
    $("#lock-status").textContent = refused
      ? failIndex >= 0
        ? `REFUSED · PIN ${String(failIndex + 1).padStart(2, "0")} BINDS`
        : "REFUSED · NO CYLINDER"
      : "CLEARED · BOLT RETRACTED";
    showTicket(key);
  }

  function canonicalText(check) {
    if (check.raw === null || check.raw === undefined) return "missing";
    const raw = JSON.stringify(check.raw);
    let canon;
    if (check.canonical && typeof check.canonical === "object" && !Array.isArray(check.canonical) && check.canonical.error) {
      canon = `invalid: ${check.canonical.error}`;
    } else {
      canon = JSON.stringify(check.canonical);
    }
    return `${raw} → ${canon}`;
  }

  function showTicket(key) {
    const d = key.decision;
    const allowed = d.allowed;
    const ticket = $("#ticket");
    ticket.dataset.state = allowed ? "clear" : "refused";
    $("#stamp").textContent = allowed ? "CLEARED" : "REFUSED";
    $("#ticket-kicker").textContent = `${key.no} · ${key.tool} · case ${key.caseId} · expects ${key.expect}`;
    $("#ticket-msg").textContent = d.message;

    const items = [
      ["rule", d.rule],
      ["action", `${d.action} · ${d.mode}`],
    ];
    if (key.checks.length) {
      items.push(["pins", key.checks.map((check, i) => `${String(i + 1).padStart(2, "0")} ${check.status.toUpperCase()}`).join(" · ")]);
      const focus = key.checks.find((check) => check.status === "fail") || key.checks.find((check) => check.status === "pass") || key.checks[0];
      if (focus && focus.raw !== null && focus.raw !== undefined) items.push(["cut", canonicalText(focus)]);
      if (focus && focus.status === "fail" && focus.reason) items.push(["binds on", `${focus.id} — ${focus.reason}`]);
    } else {
      items.push(["pins", "none — unlisted tool, nothing to prove"]);
    }
    if (d.allowed_values && d.allowed_values.length) items.push(["allowed", d.allowed_values, true]);
    else if (d.field) items.push(["field", d.field]);

    $("#ticket-meta").innerHTML = items
      .map(([label, value, patterns]) => {
        const rendered = patterns ? value.map((p) => `<span class="pat">${esc(p)}</span>`).join(" ") : esc(value);
        return `<div><dt>${esc(label)}</dt><dd>${rendered}</dd></div>`;
      })
      .join("");
  }

  if (rack && $("#lock-stage")) selectKey(0, { animate: false });
})();
