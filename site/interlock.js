/* Interlock workbench — hand-written, no framework, no dependencies. */
(() => {
  "use strict";

  const D = window.INTERLOCK;
  if (!D) return;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
  const pad2 = (n) => String(n).padStart(2, "0");
  const fmtPct = (v) => {
    const p = Math.round(v * 1000) / 10;
    return `${Number.isInteger(p) ? p : p.toFixed(1)}%`;
  };
  const fmtInt = (n) => Number(n).toLocaleString("en-US");
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rate = (ms) => (reduceMotion ? 0 : ms);

  const VIEWS = ["signal", "interlocking", "rulebook", "proving", "relay", "register", "testrun", "conditions"];
  const VIEW_TITLES = {
    signal: "Signal",
    interlocking: "Interlocking",
    rulebook: "Rule Book",
    proving: "Proving",
    relay: "Relay",
    register: "Register",
    testrun: "Test Run",
    conditions: "Conditions",
  };

  const CASES = D.cases;
  const CASE = Object.fromEntries(CASES.map((c) => [c.id, c]));
  const FAMILY_ORDER = D.meta.families.map((f) => f.name);
  const FAMILY_LABEL = { path: "PATH", url: "URL", host: "HOST", email: "EMAIL", default: "DEFAULT", schema: "SCHEMA" };
  const POLICYTLOOL = Object.fromEntries(D.policy.tools.map((t) => [t.name, t]));
  const TOOL_ORDER = D.policy.tools.map((t) => t.name);
  const TOOL_SHORT = {
    read_file: "READ",
    write_file: "WRITE",
    http_get: "GET",
    http_post: "POST",
    fetch_json: "JSON",
    send_email: "EMAIL",
    share_doc: "SHARE",
    sync_remote: "SYNC",
  };
  const READ_ONLY = new Set(D.hero.read_only);

  let liveTimer = 0;
  function announce(text) {
    const el = $("#live");
    if (!el) return;
    el.textContent = "";
    window.clearTimeout(liveTimer);
    liveTimer = window.setTimeout(() => {
      el.textContent = text;
    }, 30);
  }

  /* ------------------------------------------------------------ formatting helpers */

  function lampClass(tone) {
    return { clear: "lamp--clear", red: "lamp--red", warn: "lamp--warn", dim: "lamp--dim" }[tone] || "lamp--dim";
  }
  function setLamp(el, tone) {
    if (!el) return;
    el.classList.remove("lamp--clear", "lamp--red", "lamp--warn", "lamp--dim");
    el.classList.add(lampClass(tone));
  }
  function fmtVal(value) {
    if (value === null || value === undefined) return "∅ missing";
    if (typeof value === "string") return JSON.stringify(value);
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  function highlightJson(value) {
    const text = typeof value === "string" ? value : JSON.stringify(value, null, 2);
    return esc(text).replace(
      /(&quot;(?:[^&]|&(?!quot;))*?&quot;)(\s*:)?|\b(true|false|null)\b|-?\b\d+(?:\.\d+)?\b/g,
      (match, str, colon, bool) => {
        if (str) return colon ? `<span class="tok-k">${str}</span>${colon}` : `<span class="tok-s">${str}</span>`;
        if (bool) return `<span class="tok-n">${match}</span>`;
        return `<span class="tok-n">${match}</span>`;
      },
    );
  }
  function highlightToml(text) {
    return text
      .split("\n")
      .map((line) => {
        let cut = line.length;
        let inStr = false;
        for (let i = 0; i < line.length; i += 1) {
          const ch = line[i];
          if (ch === '"' && line[i - 1] !== "\\") inStr = !inStr;
          if (ch === "#" && !inStr) {
            cut = i;
            break;
          }
        }
        const code = line.slice(0, cut);
        const comment = line.slice(cut);
        let html = "";
        for (const part of code.split(/("(?:[^"\\]|\\.)*")/g)) {
          if (!part) continue;
          if (part.startsWith('"')) {
            html += `<span class="tok-s">${esc(part)}</span>`;
            continue;
          }
          let chunk = esc(part);
          if (/^\s*\[/.test(part)) {
            html += `<span class="tok-h">${chunk}</span>`;
            continue;
          }
          chunk = chunk.replace(/^(\s*)([A-Za-z0-9_.-]+)(\s*=)/, '$1<span class="tok-k">$2</span>$3');
          chunk = chunk.replace(/\b(true|false)\b/g, '<span class="tok-n">$1</span>');
          chunk = chunk.replace(/\b(\d+)\b/g, '<span class="tok-n">$1</span>');
          html += chunk;
        }
        if (comment) html += `<span class="tok-c">${esc(comment)}</span>`;
        return html;
      })
      .join("\n");
  }
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      area.remove();
      return ok;
    }
  }
  function flashButton(button, text) {
    if (!button) return;
    if (!button.dataset.label) button.dataset.label = button.textContent;
    button.textContent = text;
    window.setTimeout(() => {
      if (button.dataset.label) button.textContent = button.dataset.label;
    }, 1500);
  }

  /* ------------------------------------------------------------ global chrome / clock */

  function tickClock() {
    const el = $("#top-utc");
    if (el) el.textContent = new Date().toISOString().slice(11, 19);
  }

  function updateTopMode() {
    const monitor = state.ix.monitor;
    const el = $("#top-mode");
    const lamp = $("#top-mode-lamp");
    if (el) el.textContent = monitor ? "MONITOR" : "ENFORCE";
    setLamp(lamp, monitor ? "warn" : "clear");
    document.body.dataset.mode = monitor ? "monitor" : "enforce";
  }

  function setBinds() {
    $$('[data-bind="version"]').forEach((el) => {
      el.textContent = D.meta.version;
    });
    const tests = D.meta.tests;
    const corpus = `${D.meta.total_cases}/${D.meta.total_cases}`;
    const set = (sel, text) => {
      const el = $(sel);
      if (el) el.textContent = text;
    };
    set("#hero-corpus", `${corpus} CASES PROVED`);
    set("#hero-tests", `${tests} TESTS`);
    set("#stat-tests", String(tests));
    const statTools = $("#stat-tools");
    if (statTools) statTools.innerHTML = `${D.meta.tools}<span class="stat-v-s"> tools</span>`;
    set("#stat-checks", String(D.meta.checks));
    const testsSub = $("#stat-tests-sub");
    if (testsSub) testsSub.textContent = "Python 3.11–3.13 · ruff clean";
  }

  /* ------------------------------------------------------------ state */

  const state = {
    view: "signal",
    focus: false,
    ix: { family: "all", caseId: "url-013", monitor: false, auto: false, running: false },
    proving: { family: "all", query: "", selectedId: CASES[0].id },
    rb: { tool: TOOL_ORDER[0] },
    register: { filter: "all", selectedIndex: 0, replaying: false, replayToken: 0 },
    testrun: { selectedKey: "revise@k2" },
    relay: { nextId: 1, sent: 0, executed: 0, audit: 0, busy: false, logCount: 0 },
  };

  /* ============================================================ 01 SIGNAL — lever frame */

  function initHero() {
    const frame = $("#lever-frame");
    const apparatus = $(".hero-apparatus");
    const readout = $("#lever-readout");
    if (!frame) return;
    const levers = D.policy.tools.map((tool, i) => ({
      key: tool.name,
      no: pad2(i + 1),
      name: TOOL_SHORT[tool.name] || tool.name.toUpperCase().slice(0, 5),
      tone: READ_ONLY.has(tool.name) ? "iron" : "red",
      tool,
    }));
    levers.push({ key: "__spare__", no: "09", name: "SPARE", tone: "spare", tool: null });

    frame.innerHTML = levers
      .map(
        (lever) => `
      <button class="lever lever--${lever.tone}" type="button" data-lever="${esc(lever.key)}" aria-pressed="false"
        aria-label="${esc(`${lever.no} ${lever.name} lever — ${lever.tool ? `${lever.tool.name}: ${lever.tool.checks.length} check${lever.tool.checks.length === 1 ? "" : "s"}` : "spare: default deny for unlisted tools"}; throw lever`)}">
        <span class="lever-no" aria-hidden="true">${lever.no}</span>
        <span class="lever-slot" aria-hidden="true"><span class="lever-handle"></span></span>
        <span class="lever-name" aria-hidden="true">${esc(lever.name)}</span>
      </button>`,
      )
      .join("");

    function reset() {
      $$(".lever", frame).forEach((btn) => btn.classList.remove("is-thrown"));
      $$(".lever", frame).forEach((btn) => btn.setAttribute("aria-pressed", "false"));
      apparatus.classList.remove("is-clear");
      readout.innerHTML =
        'Throw a lever to read its rule. The frame is drawn from the real policy: <b>8 tools + 1 spare</b>.';
    }

    function describe(tool) {
      if (!tool) {
        return (
          '<span class="ro-tag">SPARE LEVER · DEFAULT DENY</span>' +
          "There is no table for an unlisted tool. <b>default = \"deny\"</b> refuses every call to the tool with rule <b>default-deny</b>, and monitor mode records it as <b>would_block</b>."
        );
      }
      const count = tool.checks.length;
      const parts = tool.checks.map((check) => {
        const allow = check.allow.length ? `allow ${check.allow.map((p) => `<code>${esc(p)}</code>`).join(" ")}` : "no allow patterns";
        const deny = check.deny.length ? ` · deny ${check.deny.map((p) => `<code>${esc(p)}</code>`).join(" ")}` : "";
        return `<code>${esc(check.id)}</code> ${esc(check.kind)} on <b>${esc(check.field)}</b>${check.optional ? " (optional)" : ""} — ${allow}${deny}`;
      });
      const tag = READ_ONLY.has(tool.name) ? "BLACK LEVER · READ-ONLY" : "RED LEVER · OUTBOUND / WRITE";
      return (
        `<span class="ro-tag">${tag}</span><b>${esc(tool.name)}</b> — ${count} check${count === 1 ? "" : "s"} in order: ${parts.join(" · ")}.`
      );
    }

    frame.addEventListener("click", (event) => {
      const btn = event.target.closest(".lever");
      if (!btn) return;
      const wasThrown = btn.classList.contains("is-thrown");
      reset();
      if (wasThrown) {
        announce("Lever returned. Signal at danger.");
        return;
      }
      btn.classList.add("is-thrown");
      btn.setAttribute("aria-pressed", "true");
      apparatus.classList.add("is-clear");
      const lever = levers.find((item) => item.key === btn.dataset.lever);
      readout.innerHTML = describe(lever.tool);
      announce(`${lever.tool ? lever.tool.name : "Spare lever"} thrown. Signal clear.`);
    });

    reset();
  }

  /* ============================================================ 02 INTERLOCKING */

  let ixRunToken = 0;
  let ixEnterTimer = 0;
  let autoTimer = 0;

  function ixFilteredCases() {
    if (state.ix.family === "all") return CASES;
    return CASES.filter((c) => c.family === state.ix.family);
  }

  function initInterlocking() {
    const chips = $("#ix-family-chips");
    const list = $("#ix-case-list");
    if (!list) return;

    const familyCounts = Object.fromEntries(D.meta.families.map((f) => [f.name, f.total]));
    chips.innerHTML =
      `<button class="chip" type="button" data-ix-fam="all" aria-pressed="true">ALL ${D.meta.total_cases}</button>` +
      D.meta.families
        .map(
          (f) =>
            `<button class="chip" type="button" data-ix-fam="${esc(f.name)}" aria-pressed="false">${esc(FAMILY_LABEL[f.name] || f.name)} ${familyCounts[f.name]}</button>`,
        )
        .join("");

    chips.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-ix-fam]");
      if (!chip) return;
      state.ix.family = chip.dataset.ixFam;
      syncIxChips();
      renderIxList();
      const visible = ixFilteredCases();
      if (!visible.some((c) => c.id === state.ix.caseId) && visible.length) {
        selectIxCase(visible[0].id);
      }
    });

    list.addEventListener("click", (event) => {
      const row = event.target.closest(".case-row");
      if (!row) return;
      selectIxCase(row.dataset.case);
    });

    $("#ix-send").addEventListener("click", () => runIx());
    $("#ix-auto").addEventListener("click", () => setAuto(!state.ix.auto));
    $("#ix-monitor").addEventListener("click", () => setIxMonitor(!state.ix.monitor));

    // Enter inside the interlocking view sends the selected call.
    document.addEventListener("keydown", (event) => {
      if (state.view !== "interlocking" || event.key !== "Enter" || event.defaultPrevented) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target.closest("input, textarea, select, [contenteditable], .palette")) return;
      if (target.closest("#ix-send, #ix-auto, #ix-monitor, .chip, .plate, .btn, button:not(.case-row)")) return;
      const row = target.closest(".case-row");
      if (row) {
        event.preventDefault();
        if (state.ix.caseId !== row.dataset.case) selectIxCase(row.dataset.case);
        runIx();
      } else if (target.closest("#view-interlocking")) {
        event.preventDefault();
        runIx();
      }
    });

    renderIxList();
    selectIxCase(state.ix.caseId);
  }

  function syncIxChips() {
    $$("#ix-family-chips [data-ix-fam]").forEach((chip) => {
      chip.setAttribute("aria-pressed", String(chip.dataset.ixFam === state.ix.family));
    });
  }

  function renderIxList() {
    const list = $("#ix-case-list");
    const items = ixFilteredCases();
    $("#ix-case-count").textContent = String(items.length);
    list.innerHTML = items
      .map((c) => {
        const selected = c.id === state.ix.caseId;
        return `
        <button class="case-row" type="button" role="option" aria-selected="${selected}" data-case="${esc(c.id)}">
          <i class="lamp ${c.expect === "allow" ? "lamp--clear" : "lamp--red"}" aria-hidden="true"></i>
          <span class="case-main">
            <span class="case-top"><b>${esc(c.id)}</b><i>${esc(c.tool)}</i></span>
            <span class="case-note">${esc(c.note)}</span>
          </span>
        </button>`;
      })
      .join("");
  }

  function selectIxCase(id, options = {}) {
    const c = CASE[id];
    if (!c) return;
    state.ix.caseId = id;
    const list = $("#ix-case-list");
    const listRect = list.getBoundingClientRect();
    $$(".case-row", list).forEach((row) => {
      const on = row.dataset.case === id;
      row.setAttribute("aria-selected", String(on));
      if (on && options.scroll !== false) {
        const rowRect = row.getBoundingClientRect();
        if (rowRect.top < listRect.top) list.scrollTop -= listRect.top - rowRect.top + 6;
        else if (rowRect.bottom > listRect.bottom) list.scrollTop += rowRect.bottom - listRect.bottom + 6;
      }
    });
    $("#ix-case-id").textContent = c.id;
    $("#ix-tool-id").textContent = c.tool;
    $("#ix-family-id").textContent = `${FAMILY_LABEL[c.family] || c.family} · EXPECT ${c.expect.toUpperCase()}`;
    $("#ix-agent-tool").textContent = c.tool;
    const metaEl = $("#ix-route-meta");
    if (metaEl) {
      metaEl.textContent = c.checks.length
        ? `ROUTE · ${c.checks.length} GATE${c.checks.length === 1 ? "" : "S"} · ${D.policy.default.toUpperCase()} BY DEFAULT`
        : "ROUTE · DEFAULT-DENY BOARD";
    }
    buildIxGates(c);
    renderRuleShelf(c);
    renderSlip(c);
    resetIxVisuals(c);
  }

  function buildIxGates(c) {
    const tool = POLICYTLOOL[c.tool];
    const gatesEl = $("#ix-gates");
    const mobileEl = $("#ix-mobile-gates");
    let gates = "";
    let mobile = `<div class="m-station"><b>AGENT</b><span>${esc(c.tool)}</span></div>`;
    if (!tool) {
      gates += `
        <div class="gate gate--stop" data-gate="stop">
          <span class="gate-lamp" aria-hidden="true"></span>
          <span class="gate-no">NO ENTRY</span>
          <span class="stop-board" aria-hidden="true">STOP</span>
          <span class="gate-id">default-deny</span>
          <span class="gate-kind">unlisted tool</span>
        </div>`;
      mobile += `
        <div class="m-gate" data-mgate="stop">
          <span class="lamp lamp--dim" aria-hidden="true"></span>
          <div><b>default-deny</b><small>unlisted tool: ${esc(c.tool)} has no table in the rule book</small></div>
          <span class="m-gate-state">NO ENTRY</span>
        </div>`;
    } else {
      c.checks.forEach((ch, index) => {
        gates += `
          <div class="gate" data-gate="${index}">
            <span class="gate-lamp" aria-hidden="true"></span>
            <span class="gate-no">CHECK ${index + 1} / ${c.checks.length}</span>
            <span class="gate-lever" aria-hidden="true"><span class="gate-handle"></span></span>
            <span class="gate-id">${esc(ch.id)}</span>
            <span class="gate-kind">${esc(ch.kind)} · ${esc(ch.field)}${ch.optional ? " · optional" : ""}</span>
          </div>`;
        mobile += `
          <div class="m-gate" data-mgate="${index}">
            <span class="lamp lamp--dim" aria-hidden="true"></span>
            <div><b>${esc(ch.id)}</b><small>${esc(ch.kind)} on ${esc(ch.field)}${ch.optional ? " · optional" : ""}</small></div>
            <span class="m-gate-state">CHECK ${index + 1}</span>
          </div>`;
      });
    }
    mobile += `<div class="m-station" data-mstation="server"><b>UPSTREAM</b><span>not called</span></div>`;
    gatesEl.innerHTML = gates;
    mobileEl.innerHTML = mobile;
  }

  function renderRuleShelf(c) {
    const tool = POLICYTLOOL[c.tool];
    const shelf = $("#ix-rule-shelf");
    const meta = $("#ix-shelf-meta");
    if (!tool) {
      meta.textContent = "DEFAULT-DENY";
      shelf.innerHTML =
        '<div class="slip-empty">No table for <b>' +
        esc(c.tool) +
        '</b> exists in the rule book. <code>default = "deny"</code> refuses the call with rule <code>default-deny</code>.</div>';
      return;
    }
    meta.textContent = `${tool.name} · ${tool.checks.length} CHECK${tool.checks.length === 1 ? "" : "S"} · MODE ${(tool.effective_mode || "enforce").toUpperCase()}`;
    shelf.innerHTML = tool.checks
      .map((check) => {
        const allowRow = check.allow.length
          ? check.allow.map((p) => `<span class="pat pat--allow">${esc(p)}</span>`).join("")
          : '<span class="pat pat--null">— none (deny-only)</span>';
        const denyRow = check.deny.length
          ? check.deny.map((p) => `<span class="pat pat--deny">${esc(p)}</span>`).join("")
          : '<span class="pat pat--null">— none</span>';
        return `
          <div class="shelf-check">
            <div class="shelf-check-head">
              <span class="sc-id">${esc(check.id)}</span>
              <span class="sc-field">${esc(check.field)}</span>
              <span class="sc-kind">${esc(check.kind)}</span>
              ${check.optional ? '<span class="sc-opt">optional</span>' : ""}
              <span class="sc-mode">deny → allow</span>
            </div>
            <div class="pat-row"><span class="pat-lab">ALLOW</span>${allowRow}</div>
            <div class="pat-row"><span class="pat-lab">DENY</span>${denyRow}</div>
          </div>`;
      })
      .join("");
  }

  function checkValueHtml(check) {
    const raw = check.raw;
    const missing = raw === null || raw === undefined;
    if (missing) return '<span class="raw">∅ missing</span>';
    let canHtml;
    if (check.canonical && typeof check.canonical === "object" && !Array.isArray(check.canonical) && check.canonical.error) {
      canHtml = `<span class="can">invalid: ${esc(check.canonical.error)}</span>`;
    } else {
      canHtml = `<span class="can">${esc(fmtVal(check.canonical))}</span>`;
    }
    return `<span class="raw">${esc(fmtVal(raw))}</span><span class="arw" aria-hidden="true">→</span>${canHtml}`;
  }

  function renderSlip(c) {
    const slip = $("#ix-slip");
    if (!c.checks.length) {
      slip.innerHTML =
        '<div class="slip-empty">No check ran: the tool is not in the rule book, so <code>default-deny</code> decides the call without touching the arguments.</div>';
      return;
    }
    slip.innerHTML = c.checks
      .map((check, index) => {
        const pending = check.status === "fail" ? "is-fail" : "is-pass";
        return `
          <div class="slip-row" data-slip="${index}">
            <i class="lamp lamp--dim" aria-hidden="true"></i>
            <div class="slip-name">
              <b>${esc(check.id)}</b>
              <span>${esc(check.kind)} · ${esc(check.field)}${check.optional ? " · optional" : ""}</span>
            </div>
            <div class="slip-values">
              ${checkValueHtml(check)}
              <span class="why"></span>
            </div>
          </div>`;
      })
      .join("");
  }

  function resetIxVisuals(c) {
    const route = $("#ix-route");
    route.dataset.state = "idle";
    $$(".gate", route).forEach((gate) => gate.classList.remove("is-active", "is-pass", "is-fail", "is-warn", "is-skip"));
    $$(".m-gate", $("#ix-mobile-gates")).forEach((gate) => {
      gate.classList.remove("is-active", "is-pass", "is-fail", "is-warn", "is-skip");
      setLamp($(".lamp", gate), "dim");
      const stateEl = $(".m-gate-state", gate);
      if (stateEl) {
        const idx = Number(gate.dataset.mgate);
        stateEl.textContent = Number.isFinite(idx) ? `CHECK ${idx + 1}` : "NO ENTRY";
      }
    });
    $$(".slip-row", $("#ix-slip")).forEach((row) => {
      row.classList.remove("is-pass", "is-fail", "is-warn", "is-skip");
      setLamp($(".lamp", row), "dim");
      const why = $(".why", row);
      if (why) {
        why.textContent = "";
        why.className = "why";
      }
    });
    const server = $("#ix-server");
    server.classList.remove("is-called", "is-refused", "is-warned");
    $("#ix-server-sub").textContent = "NOT CALLED";
    const mServer = $('[data-mstation="server"]', $("#ix-mobile-gates"));
    if (mServer) {
      const span = $("span", mServer);
      if (span) span.textContent = "not called";
      mServer.style.borderColor = "";
    }
    const token = $("#ix-token");
    token.classList.remove("is-visible", "is-blocked", "is-warned");
    token.style.transform = "translate(0px, -50%)";
    setIxStage("dim", "READY");
    renderDecision({
      state: "idle",
      verdict: c ? "ROUTE LOADED · AWAITING SEND" : "AWAITING THE LEVER",
      message: c ? `Press SEND CALL to prove ${c.id}.` : "Select a case and send the call.",
      meta: [],
    });
  }

  function setIxStage(tone, text) {
    setLamp($("#ix-state-lamp"), tone);
    $("#ix-state-text").textContent = text;
  }

  function renderDecision({ state: decisionState, verdict, message, meta }) {
    const box = $("#ix-decision");
    box.dataset.state = decisionState;
    setLamp($("#ix-decision-lamp"), decisionState === "allow" ? "clear" : decisionState === "block" ? "red" : decisionState === "warn" ? "warn" : "dim");
    $("#ix-verdict").textContent = verdict;
    $("#ix-message").textContent = message;
    $("#ix-decision-meta").innerHTML = meta
      .map((item) => {
        if (item.patterns) {
          return `<div class="dm"><span class="dm-k">${esc(item.k)}</span><span class="dm-patterns">${item.patterns
            .map((p) => `<span class="pat pat--allow">${esc(p)}</span>`)
            .join("")}</span></div>`;
        }
        return `<div class="dm"><span class="dm-k">${esc(item.k)}</span><span class="dm-v">${esc(item.v)}</span></div>`;
      })
      .join("");
  }

  function renderDecisionFromDecision(d, monitor) {
    const decisionState = d.action === "allow" ? "allow" : d.action === "would_block" ? "warn" : "block";
    const verdict =
      decisionState === "allow"
        ? monitor
          ? "ALLOWED · MONITOR MODE"
          : "ALLOWED · LINE CLEAR"
        : decisionState === "warn"
          ? "WOULD BLOCK · FORWARDED IN MONITOR"
          : "BLOCKED · SIGNAL AT DANGER";
    const meta = [
      { k: "RULE", v: d.rule },
      { k: "ACTION", v: `${d.action} · ${d.mode}` },
    ];
    if (d.field) meta.push({ k: "FIELD", v: d.field });
    if (d.value) meta.push({ k: "CANONICAL VALUE", v: d.value });
    if (d.allowed_values && d.allowed_values.length) meta.push({ k: "ALLOWED", patterns: d.allowed_values });
    renderDecision({ state: decisionState, verdict, message: d.message, meta });
  }

  async function runIx() {
    const c = CASE[state.ix.caseId];
    if (!c) return;
    if (state.ix.running) return;
    const run = ++ixRunToken;
    state.ix.running = true;
    const monitor = state.ix.monitor;
    const d = monitor ? c.monitor : c.decision;
    const canAnimate = !reduceMotion && window.matchMedia("(min-width: 761px)").matches;
    const wait = (ms) => sleep(canAnimate ? ms : 0);
    const alive = () => run === ixRunToken && state.view === "interlocking";
    const finish = () => {
      if (run === ixRunToken) state.ix.running = false;
    };
    try {
      resetIxVisuals(c);
      setIxStage("warn", "PROVING");
      renderDecision({
        state: "idle",
        verdict: "PROVING THE CALL",
        message: `Running ${c.id} through the ${c.checks.length ? `${c.checks.length} check${c.checks.length === 1 ? "" : "s"}` : "default-deny board"}…`,
        meta: [],
      });
      const route = $("#ix-route");
      const token = $("#ix-token");
      const gates = $$(".gate", route);
      const mGates = $$(".m-gate", $("#ix-mobile-gates"));
      const slipRows = $$(".slip-row", $("#ix-slip"));
      const unlisted = !POLICYTLOOL[c.tool];
      const wouldBlock = d.action === "would_block";

      if (canAnimate) {
        const rr = route.getBoundingClientRect();
        const agent = $(".station--agent", route).getBoundingClientRect();
        token.style.transform = `translate(${agent.right - rr.left - 18}px, -50%)`;
        token.classList.add("is-visible");
        await wait(40);
      }
      if (!alive()) return;

      if (unlisted) {
        const gate = gates[0];
        const mGate = mGates[0];
        gate?.classList.add("is-active");
        mGate?.classList.add("is-active");
        if (canAnimate && gate) {
          const rr = route.getBoundingClientRect();
          const gr = gate.getBoundingClientRect();
          token.style.transform = `translate(${gr.left - rr.left + gr.width / 2 - token.offsetWidth - 14}px, -50%)`;
        }
        await wait(340);
        if (!alive()) return;
        const tone = d.allowed ? (wouldBlock ? "is-warn" : "is-pass") : "is-fail";
        gate?.classList.remove("is-active");
        gate?.classList.add(tone);
        if (mGate) {
          mGate.classList.remove("is-active");
          mGate.classList.add(tone);
          const st = $(".m-gate-state", mGate);
          if (st) st.textContent = wouldBlock ? "WOULD BLOCK" : d.allowed ? "PASSED" : "BLOCKED";
          setLamp($(".lamp", mGate), d.allowed ? (wouldBlock ? "warn" : "clear") : "red");
        }
        if (!d.allowed) token.classList.add("is-blocked");
        else if (wouldBlock) token.classList.add("is-warned");
        await wait(160);
      } else {
        for (let i = 0; i < c.checks.length; i += 1) {
          if (!alive()) return;
          const check = c.checks[i];
          const gate = gates[i];
          const mGate = mGates[i];
          const slip = slipRows[i];
          gate?.classList.add("is-active");
          mGate?.classList.add("is-active");
          if (canAnimate && gate) {
            const rr = route.getBoundingClientRect();
            const gr = gate.getBoundingClientRect();
            token.style.transform = `translate(${gr.left - rr.left + gr.width / 2 - token.offsetWidth - 14}px, -50%)`;
          }
          await wait(300);
          if (!alive()) return;
          const failed = check.status === "fail";
          const cls = failed ? (wouldBlock ? "is-warn" : "is-fail") : check.status === "skip" ? "is-skip" : "is-pass";
          gate?.classList.remove("is-active");
          gate?.classList.add(cls);
          if (mGate) {
            mGate.classList.remove("is-active");
            mGate.classList.add(cls);
            const st = $(".m-gate-state", mGate);
            if (st) st.textContent = failed ? (wouldBlock ? "WOULD BLOCK" : "BLOCKED") : check.status === "skip" ? "SKIPPED" : "PROVED";
            setLamp($(".lamp", mGate), failed ? (wouldBlock ? "warn" : "red") : check.status === "skip" ? "dim" : "clear");
          }
          if (slip) {
            slip.classList.remove("is-pass", "is-fail", "is-warn", "is-skip");
            slip.classList.add(cls);
            setLamp($(".lamp", slip), cls === "is-pass" ? "clear" : cls === "is-fail" ? "red" : cls === "is-warn" ? "warn" : "dim");
            const why = $(".why", slip);
            if (why) {
              if (failed) {
                why.textContent = check.reason || "failed";
                why.className = "why";
              } else if (check.status === "skip") {
                why.textContent = "optional · absent";
                why.className = "why why--skip";
              }
            }
          }
          if (failed) {
            if (wouldBlock) token.classList.add("is-warned");
            else token.classList.add("is-blocked");
            break;
          }
          await wait(140);
          if (!alive()) return;
        }
      }

      if (d.allowed) {
        // allowed in enforce (all checks passed) or forwarded in monitor mode
        if (canAnimate) {
          const rr = route.getBoundingClientRect();
          const sr = $("#ix-server").getBoundingClientRect();
          token.style.transform = `translate(${sr.left - rr.left + sr.width / 2 - token.offsetWidth / 2}px, -50%)`;
          await wait(470);
          if (!alive()) return;
          token.classList.remove("is-visible");
        }
      }

      if (!alive()) return;
      route.dataset.state = d.action === "allow" ? "allow" : d.action === "would_block" ? "warn" : "block";
      const server = $("#ix-server");
      server.classList.remove("is-called", "is-refused", "is-warned");
      const mServer = $('[data-mstation="server"]', $("#ix-mobile-gates"));
      const mServerSpan = mServer ? $("span", mServer) : null;
      if (d.action === "block") {
        server.classList.add("is-refused");
        $("#ix-server-sub").textContent = "NOT CALLED";
        if (mServer) mServer.style.borderColor = "rgba(240,80,58,.55)";
        if (mServerSpan) mServerSpan.textContent = "not called · refused";
        setIxStage("red", "BLOCKED · SIGNAL AT DANGER");
      } else if (d.action === "would_block") {
        server.classList.add("is-called", "is-warned");
        $("#ix-server-sub").textContent = "CALLED · WOULD BLOCK LOGGED";
        if (mServer) mServer.style.borderColor = "rgba(217,164,65,.6)";
        if (mServerSpan) mServerSpan.textContent = "called · would_block logged";
        setIxStage("warn", "MONITOR · WOULD BLOCK");
      } else {
        server.classList.add("is-called");
        $("#ix-server-sub").textContent = "CALLED · EXECUTED";
        if (mServer) mServer.style.borderColor = "rgba(108,195,139,.55)";
        if (mServerSpan) mServerSpan.textContent = "called · executed";
        setIxStage("clear", "ALLOWED · LINE CLEAR");
      }
      renderDecisionFromDecision(d, monitor);
      announce(`${c.id}: ${d.message}`);
    } finally {
      finish();
    }
  }

  function setAuto(on) {
    state.ix.auto = Boolean(on);
    const btn = $("#ix-auto");
    if (btn) btn.setAttribute("aria-pressed", String(state.ix.auto));
    window.clearTimeout(autoTimer);
    if (state.ix.auto) scheduleAuto();
  }

  function scheduleAuto() {
    window.clearTimeout(autoTimer);
    if (!state.ix.auto) return;
    autoTimer = window.setTimeout(async () => {
      if (state.view !== "interlocking" || !state.ix.auto) return;
      const items = ixFilteredCases();
      if (!items.length) return;
      const idx = items.findIndex((c) => c.id === state.ix.caseId);
      const next = items[(idx + 1) % items.length];
      selectIxCase(next.id);
      await runIx();
      if (state.ix.auto && state.view === "interlocking") scheduleAuto();
    }, 2500);
  }

  function setIxMonitor(on) {
    state.ix.monitor = Boolean(on);
    $("#ix-monitor").setAttribute("aria-checked", String(state.ix.monitor));
    updateTopMode();
    const c = CASE[state.ix.caseId];
    if (c) {
      resetIxVisuals(c);
      if (state.view === "interlocking") runIx();
    }
    announce(`Monitor mode ${state.ix.monitor ? "on: violations are logged as would_block and forwarded" : "off: calls are enforced"}`);
  }

  /* ============================================================ 03 RULE BOOK */

  function initRulebook() {
    const toolsEl = $("#rb-tools");
    if (!toolsEl) return;
    toolsEl.innerHTML = D.policy.tools
      .map(
        (tool) =>
          `<button class="rb-tool" type="button" role="option" aria-selected="false" data-rb-tool="${esc(tool.name)}">${esc(tool.name)}<small>${tool.checks.length} check${tool.checks.length === 1 ? "" : "s"}</small></button>`,
      )
      .join("");
    toolsEl.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-rb-tool]");
      if (!btn) return;
      selectRulebookTool(btn.dataset.rbTool);
    });

    $("#rb-mode").textContent = D.policy.mode.toUpperCase();
    $("#rb-checks-total").textContent = String(D.meta.checks);
    const raw = $("#rb-raw-code");
    if (raw) raw.innerHTML = highlightToml(D.policy.raw);
    $("#rb-copy")?.addEventListener("click", async (event) => {
      const ok = await copyText(D.policy.raw);
      flashButton(event.currentTarget, ok ? "COPIED ✓" : "COPY FAILED");
    });
    selectRulebookTool(state.rb.tool);
  }

  function selectRulebookTool(name) {
    if (!POLICYTLOOL[name]) return;
    state.rb.tool = name;
    $$("#rb-tools [data-rb-tool]").forEach((btn) => btn.setAttribute("aria-selected", String(btn.dataset.rbTool === name)));
    const tool = POLICYTLOOL[name];
    const modeLine = tool.mode ? `${tool.mode} (own mode)` : `${D.policy.mode} (inherited)`;
    const modeClass = tool.effective_mode === "monitor" ? " rb-mode-pill--monitor" : "";
    const checksHtml = tool.checks.length
      ? tool.checks
          .map((check, index) => {
            const allow = check.allow.length
              ? check.allow.map((p) => `<span class="rb-pattern rb-pattern--allow">${esc(p)}</span>`).join("")
              : '<span class="rb-pattern rb-pattern--none">— none: deny-only check</span>';
            const deny = check.deny.length
              ? check.deny.map((p) => `<span class="rb-pattern rb-pattern--deny">${esc(p)}</span>`).join("")
              : '<span class="rb-pattern rb-pattern--none">— none</span>';
            return `
              <article class="rb-check">
                <header class="rb-check-head">
                  <span class="rb-check-reg">REGULATION ${index + 1}</span>
                  <span class="rb-check-id">${esc(check.id)}</span>
                </header>
                <div class="rb-fields">
                  <span class="rb-field"><i>field</i>${esc(check.field)}</span>
                  <span class="rb-field"><i>kind</i>${esc(check.kind)}</span>
                  <span class="rb-field"><i>optional</i>${check.optional ? "yes" : "no"}</span>
                </div>
                <div class="rb-patterns"><span class="rb-pat-lab rb-pat-lab--allow">ALLOW</span>${allow}</div>
                <div class="rb-patterns"><span class="rb-pat-lab rb-pat-lab--deny">DENY</span>${deny}</div>
              </article>`;
          })
          .join("")
      : '<div class="rb-check"><p style="margin:0;font-size:.92rem">This tool has no checks, so every call to it passes with rule <code>policy</code>.</p></div>';
    $("#rb-tool-body").innerHTML = `
      <h3 class="rb-tool-title">${esc(tool.name)}</h3>
      <div class="rb-tool-meta">
        <span>${tool.checks.length} check${tool.checks.length === 1 ? "" : "s"} · proved in order</span>
        <span>MODE <span class="rb-mode-pill${modeClass}">${esc(modeLine)}</span></span>
      </div>
      ${checksHtml}`;
    $("#rb-tools").scrollTop = 0;
  }

  /* ============================================================ 04 PROVING */

  function initProving() {
    const gauges = $("#proving-families");
    const chips = $("#pb-family-chips");
    const mosaic = $("#pb-mosaic");
    if (!mosaic) return;

    const fams = D.meta.families;
    gauges.innerHTML = fams
      .map(
        (f) => `
        <button class="fg" type="button" data-pb-fam="${esc(f.name)}" aria-pressed="false">
          <span class="fg-top"><span class="fg-name">${esc(FAMILY_LABEL[f.name] || f.name)}</span><span class="fg-state">${f.agree}/${f.total}</span></span>
          <span class="fg-total">${f.total} lamp${f.total === 1 ? "" : "s"} · ${f.miss} miss</span>
          <span class="fg-bar" aria-hidden="true"><i style="flex:${f.allow}"></i><i style="flex:${f.block}"></i></span>
          <span class="fg-counts"><span><b>${f.allow}</b> allow</span><span><b>${f.block}</b> block</span></span>
        </button>`,
      )
      .join("");
    chips.innerHTML =
      `<button class="chip" type="button" data-pb-chip="all" aria-pressed="true">ALL ${D.meta.total_cases}</button>` +
      fams
        .map(
          (f) =>
            `<button class="chip" type="button" data-pb-chip="${esc(f.name)}" aria-pressed="false">${esc(FAMILY_LABEL[f.name] || f.name)} ${f.total}</button>`,
        )
        .join("");

    gauges.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-pb-fam]");
      if (!btn) return;
      const fam = btn.dataset.pbFam;
      setProvingFamily(state.proving.family === fam ? "all" : fam);
    });
    chips.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-pb-chip]");
      if (!btn) return;
      setProvingFamily(btn.dataset.pbChip);
    });
    $("#pb-search").addEventListener("input", (event) => {
      state.proving.query = event.currentTarget.value.trim();
      applyProvingFilter();
    });

    mosaic.innerHTML = fams
      .map((f) => {
        const items = CASES.filter((c) => c.family === f.name);
        return `
          <div class="pb-group" data-pb-group="${esc(f.name)}">
            <div class="pb-group-head">
              <span>${esc(FAMILY_LABEL[f.name] || f.name)} · ${f.total}</span>
              <span>${f.allow} allow · ${f.block} block · ${f.agree}/${f.total} agree</span>
            </div>
            <div class="pb-lamps">
              ${items
                .map(
                  (c) =>
                    `<button class="pb-lamp pb-lamp--${c.expect === "allow" ? "allow" : "block"}" type="button" data-pb-case="${esc(c.id)}" aria-pressed="false" aria-label="${esc(`${c.id}, ${c.tool}, expect ${c.expect}: ${c.note}`)}" title="${esc(`${c.id} · ${c.tool} · ${c.expect}`)}"></button>`,
                )
                .join("")}
            </div>
          </div>`;
      })
      .join("");

    mosaic.addEventListener("click", (event) => {
      const lamp = event.target.closest("[data-pb-case]");
      if (!lamp) return;
      selectProvingCase(lamp.dataset.pbCase);
    });
    $("#pb-detail").addEventListener("click", async (event) => {
      const open = event.target.closest("[data-open-ix]");
      if (open) {
        const c = CASE[state.proving.selectedId];
        state.ix.family = "all";
        syncIxChips();
        renderIxList();
        selectIxCase(c.id);
        applyRoute("interlocking", c.id, { push: true });
        return;
      }
      const copy = event.target.closest("[data-copy-case]");
      if (copy) {
        const c = CASE[state.proving.selectedId];
        const ok = await copyText(JSON.stringify(c.args, null, 2));
        flashButton(copy, ok ? "COPIED ✓" : "COPY FAILED");
      }
    });

    selectProvingCase(state.proving.selectedId);
    applyProvingFilter();
  }

  function setProvingFamily(fam) {
    if (fam !== "all" && !FAMILY_ORDER.includes(fam)) fam = "all";
    state.proving.family = fam;
    applyProvingFilter();
  }

  function applyProvingFilter() {
    const fam = state.proving.family;
    const q = state.proving.query.toLowerCase();
    $$("#pb-family-chips [data-pb-chip]").forEach((chip) => chip.setAttribute("aria-pressed", String(chip.dataset.pbChip === fam)));
    $$("#proving-families [data-pb-fam]").forEach((btn) => btn.setAttribute("aria-pressed", String(btn.dataset.pbFam === fam)));
    let totalVisible = 0;
    $$(".pb-group", $("#pb-mosaic")).forEach((group) => {
      const groupFam = group.dataset.pbGroup;
      let any = false;
      $$(".pb-lamp", group).forEach((lamp) => {
        const c = CASE[lamp.dataset.pbCase];
        const familyOk = fam === "all" || c.family === fam;
        const haystack = `${c.id} ${c.family} ${c.tool} ${c.note} ${c.expect} ${JSON.stringify(c.args)}`.toLowerCase();
        const queryOk = !q || haystack.includes(q);
        const visible = familyOk && queryOk;
        lamp.classList.toggle("is-hidden", !visible);
        if (visible) {
          any = true;
          totalVisible += 1;
        }
      });
      group.hidden = !any;
    });
    const empty = $("#pb-empty");
    empty.hidden = totalVisible > 0;
    $("#pb-filter-label").textContent = `${fam === "all" ? "ALL FAMILIES" : FAMILY_LABEL[fam] || fam} · ${totalVisible} SHOWN`;
  }

  function selectProvingCase(id) {
    const c = CASE[id];
    if (!c) return;
    state.proving.selectedId = id;
    $$(".pb-lamp", $("#pb-mosaic")).forEach((lamp) => lamp.setAttribute("aria-pressed", String(lamp.dataset.pbCase === id)));
    renderProvingDetail(c);
  }

  function renderProvingDetail(c) {
    const d = c.decision;
    const trace = c.checks.length
      ? `<div class="pd-trace">${c.checks
          .map((ch) => {
            const fail = ch.status === "fail";
            const lamp = fail ? "lamp--red" : ch.status === "skip" ? "lamp--dim" : "lamp--clear";
            return `
              <div class="pd-trace-row">
                <i class="lamp ${lamp}" aria-hidden="true"></i>
                <div>
                  <b>${esc(ch.id)} · ${esc(ch.kind)} on ${esc(ch.field)}${ch.optional ? " (optional)" : ""}</b>
                  <span class="pv">${checkValueHtml(ch)}</span>
                  ${fail ? `<span class="pv" style="color:var(--red-bright)">${esc(ch.reason || "failed")}</span>` : ""}
                  ${ch.status === "skip" ? '<span class="pv">optional · absent → skipped</span>' : ""}
                </div>
              </div>`;
          })
          .join("")}</div>`
      : '<div class="slip-empty" style="padding:0">No table for this tool: <code>default-deny</code> refuses it before reading arguments.</div>';

    $("#pb-detail").innerHTML = `
      <div class="pd-head">
        <div class="pd-idline">
          <span class="pd-id">${esc(c.id)}</span>
          <span class="pd-fam">${esc(FAMILY_LABEL[c.family] || c.family)} · EXPECT ${esc(c.expect.toUpperCase())} · ACTUAL ${esc(c.actual.toUpperCase())}</span>
        </div>
        <div class="pd-tool">${esc(c.tool)} · ${c.agree ? "AGREE" : "MISS"}</div>
        <p class="pd-note">${esc(c.note)}</p>
      </div>
      <div class="pd-body">
        <div>
          <span class="pd-sec-k">ARGUMENTS</span>
          <pre class="pd-args">${esc(JSON.stringify(c.args, null, 2))}</pre>
        </div>
        <div>
          <span class="pd-sec-k">DECISION · ${esc(c.agree ? "PROVED" : "MISMATCH")}</span>
          <div class="pd-verdict">
            <i class="lamp ${d.allowed ? "lamp--clear" : "lamp--red"}" aria-hidden="true"></i>
            <span><b>${esc(d.rule)}</b> · ${esc(d.reason)}<br>${esc(d.message)}</span>
          </div>
        </div>
        <div>
          <span class="pd-sec-k">CHECK TRACE · RAW → CANONICAL</span>
          ${trace}
        </div>
      </div>
      <div class="pd-actions">
        <button class="btn btn--red btn--sm" type="button" data-open-ix>OPEN IN INTERLOCKING <span aria-hidden="true">→</span></button>
        <button class="btn btn--ghost btn--sm" type="button" data-copy-case>COPY CASE JSON</button>
      </div>`;
  }

  /* ============================================================ 05 RELAY */

  const relayActions = [
    { id: "init", label: "INITIALIZE", sub: "forwarded · server info", kind: "passthrough", method: "initialize", params: {}, tone: "" },
    { id: "list", label: "TOOLS / LIST", sub: "forwarded · untouched", kind: "passthrough", method: "tools/list", params: {}, tone: "" },
    { id: "allow", label: "CALL · ALLOWED", sub: "url-001 · http_get", kind: "call", caseId: D.relay.allowed_case, tone: "allow" },
    { id: "block", label: "CALL · BLOCKED", sub: "url-013 · url traversal", kind: "call", caseId: D.relay.blocked_case, tone: "block" },
    { id: "default", label: "CALL · UNLISTED", sub: "tool-001 · delete_repo", kind: "call", caseId: D.relay.default_denied_case, tone: "block" },
    { id: "monitor", label: "CALL · MONITOR", sub: "host-010 · would_block", kind: "call", caseId: D.relay.monitor_case, tone: "warn", monitor: true },
    { id: "notify", label: "NOTIFICATION", sub: "blocked call, no id · dropped", kind: "notification", caseId: D.relay.email_blocked_case, tone: "block" },
    { id: "batch", label: "BATCH", sub: "one call in an array · -32600", kind: "batch", caseId: D.relay.blocked_case, tone: "block" },
    { id: "badargs", label: "BAD ARGUMENTS", sub: "arguments not an object · -32602", kind: "badparams", tone: "block" },
  ];

  function initRelay() {
    const btns = $("#relay-actions");
    if (!btns) return;
    btns.innerHTML = relayActions
      .map(
        (action) =>
          `<button class="frame-btn" type="button" data-relay="${action.id}"${action.tone ? ` data-tone="${action.tone}"` : ""}><b>${esc(action.label)}</b><small>${esc(action.sub)}</small></button>`,
      )
      .join("");
    btns.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-relay]");
      if (!btn) return;
      const action = relayActions.find((a) => a.id === btn.dataset.relay);
      if (action) runRelayAction(action);
    });
    $("#relay-clear").addEventListener("click", resetRelaySession);
    refreshRelayCounters();
    relayLogLine("sys", "SYS", "Relay idle. Send a frame from the client shelf.");
  }

  function refreshRelayCounters() {
    $("#relay-sent").textContent = `${state.relay.sent} SENT`;
    $("#relay-exec").textContent = `${state.relay.executed} EXECUTED`;
  }

  function relaySetProxy(stateText, cls) {
    const proxy = $("#relay-proxy");
    proxy.classList.remove("is-passed", "is-blocked", "is-active");
    if (cls) proxy.classList.add(cls);
    $("#relay-proxy-state").textContent = stateText;
  }

  function relayLogLine(direction, dirLabel, text) {
    const log = $("#relay-log");
    if (!log) return;
    const empty = $(".log-empty", log);
    if (empty) empty.remove();
    const line = document.createElement("div");
    line.className = `log-line log-line--${direction}`;
    line.innerHTML = `<span class="log-dir">${esc(dirLabel)}</span><span class="log-text">${esc(text)}</span>`;
    log.appendChild(line);
    state.relay.logCount += 1;
    while (log.children.length > 70) log.firstElementChild.remove();
    log.scrollTop = log.scrollHeight;
  }

  function relaySetLast(label, payload) {
    $("#relay-last-json").textContent = typeof payload === "string" ? payload : JSON.stringify(payload, null, 2);
  }

  function resetRelaySession() {
    if (state.relay.busy) return;
    state.relay.sent = 0;
    state.relay.executed = 0;
    state.relay.audit = 0;
    state.relay.nextId = 1;
    state.relay.busy = false;
    $("#relay-log").innerHTML = "";
    relayLogLine("sys", "SYS", "Relay idle. Send a frame from the client shelf.");
    relaySetLast("LAST FRAME", "Nothing sent yet. Pick a frame on the left.");
    relaySetProxy("IDLE", "");
    $("#relay-packet").classList.remove("is-visible");
    $("#relay-packet-return").classList.remove("is-visible");
    $$("#relay-actions .frame-btn").forEach((b) => {
      b.disabled = false;
    });
    refreshRelayCounters();
  }

  function relayCoordinates(el, packet) {
    const line = $("#relay-line");
    const lr = line.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return r.left - lr.left + r.width / 2 - packet.offsetWidth / 2;
  }

  function movePacket(packet, el, visible = true) {
    packet.style.transform = `translate(${relayCoordinates(el, packet)}px, -50%)`;
    packet.classList.toggle("is-visible", visible);
  }

  async function runRelayAction(action) {
    if (state.relay.busy) return;
    state.relay.busy = true;
    $$("#relay-actions .frame-btn").forEach((b) => {
      b.disabled = true;
    });
    const canAnimate = !reduceMotion && window.matchMedia("(min-width: 901px)").matches;
    const wait = (ms) => sleep(canAnimate ? ms : 0);
    const outbound = $("#relay-packet");
    const inbound = $("#relay-packet-return");
    const client = $("#relay-client");
    const proxy = $("#relay-proxy");
    const upstream = $("#relay-upstream");
    const sent = () => {
      state.relay.sent += 1;
      refreshRelayCounters();
    };
    const packTone = (packet, tone) => {
      packet.classList.remove("is-clear", "is-red", "is-warn", "is-dim");
      if (tone) packet.classList.add(`is-${tone}`);
    };
    try {
      const c = action.caseId ? CASE[action.caseId] : null;
      const d = c ? (action.monitor ? c.monitor : c.decision) : null;
      let id = null;
      if (action.kind !== "notification") id = state.relay.nextId++;
      let message;
      let outLabel = action.label;
      let outTone = "dim";
      if (action.kind === "passthrough") {
        message = { jsonrpc: "2.0", id, method: action.method, params: action.params };
        outLabel = action.method;
      } else if (action.kind === "call" || action.kind === "notification") {
        message = { jsonrpc: "2.0", method: "tools/call", params: { name: c.tool, arguments: c.args } };
        if (action.kind !== "notification") message.id = id;
        outLabel = "tools/call";
        outTone = d && d.allowed ? (action.monitor ? "warn" : "clear") : "red";
      } else if (action.kind === "batch") {
        message = [{ jsonrpc: "2.0", id, method: "tools/call", params: { name: c.tool, arguments: c.args } }];
        outLabel = "batch";
        outTone = "red";
      } else {
        message = { jsonrpc: "2.0", id, method: "tools/call", params: { name: "send_email", arguments: "not-an-object" } };
        outLabel = "tools/call";
        outTone = "red";
      }

      sent();
      client.classList.add("is-sending");
      relayLogLine("tx", "TX →", JSON.stringify(message));
      relaySetLast("LAST FRAME · FROM CLIENT", message);

      if (canAnimate) {
        packTone(outbound, outTone);
        outbound.firstElementChild.textContent = outLabel;
        outbound.style.transition = "none";
        outbound.style.transform = `translate(${relayCoordinates(client, outbound)}px, -50%)`;
        void outbound.offsetWidth;
        outbound.style.transition = "";
        outbound.classList.add("is-visible");
        await wait(30);
        movePacket(outbound, proxy);
        await wait(430);
      } else {
        await sleep(60);
      }
      client.classList.remove("is-sending");
      proxy.classList.add("is-active");

      const blockAtProxy = (response, proxyState, tone, logLine) => {
        relaySetProxy(proxyState, "is-blocked");
        relayLogLine("blk", "DROP", logLine);
        relaySetLast("LAST FRAME · FROM PROXY", response);
        return { response, tone };
      };

      let response = null;
      let returnLabel = "result";
      let returnTone = "clear";
      let forwarded = false;
      let blocked = false;
      let dropped = false;

      if (action.kind === "batch") {
        response = { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Interlock: JSON-RPC batch requests are not supported" } };
        blocked = true;
        returnLabel = "error -32600";
        returnTone = "red";
        relayLogLine("blk", "BLOCK", "batch rejected -32600 · not forwarded");
      } else if (action.kind === "badparams") {
        response = {
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: "Interlock: tools/call params.arguments must be an object" },
        };
        blocked = true;
        returnLabel = "error -32602";
        returnTone = "red";
        relayLogLine("blk", "BLOCK", "malformed tools/call -32602 · not forwarded");
      } else if (action.kind === "passthrough") {
        forwarded = true;
        if (action.method === "initialize") {
          response = {
            jsonrpc: "2.0",
            id,
            result: {
              protocolVersion: "2025-06-18",
              capabilities: { tools: {} },
              serverInfo: { name: "upstream", version: "0.1.0" },
            },
          };
        } else {
          response = { jsonrpc: "2.0", id, result: { tools: [{ name: "send_email" }, { name: "http_get" }, { name: "read_file" }] } };
        }
        relayLogLine("sys", "PASS", `${action.method} forwarded unchanged`);
      } else if (action.kind === "notification") {
        // blocked notification: no id, no response
        blocked = true;
        dropped = true;
        relayLogLine("blk", "BLOCK", d.message);
        relayLogLine("sys", "DROP", "blocked notification has no id · no response sent");
      } else {
        // well-formed tools/call
        state.relay.audit += 1;
        if (d.allowed) {
          forwarded = true;
          response = {
            jsonrpc: "2.0",
            id,
            result: { content: [{ type: "text", text: `executed:${c.tool}` }] },
          };
          if (d.action === "would_block") {
            returnLabel = "result · would_block logged";
            returnTone = "warn";
            relayLogLine("warn", "WARN", `${d.message} · forwarded`);
          } else {
            returnLabel = "result";
            returnTone = "clear";
            relayLogLine("sys", "PASS", `allowed: ${c.tool} forwarded to upstream`);
          }
        } else {
          blocked = true;
          returnLabel = "error -32001";
          returnTone = "red";
          response = {
            jsonrpc: "2.0",
            id,
            error: {
              code: -32001,
              message: d.message,
              data: { interlock: Object.fromEntries(Object.entries(d).filter(([key]) => key !== "message")) },
            },
          };
          relayLogLine("blk", "BLOCK", d.message);
        }
      }

      if (blocked) {
        await wait(80);
        if (action.kind === "notification") {
          if (canAnimate) {
            outbound.classList.remove("is-visible");
          }
          relaySetProxy("DROPPED · NO ID", "is-blocked");
          relayLogLine("sys", "SYS", "no frame returned to the client");
        } else {
          relaySetProxy(
            action.kind === "batch" ? "REJECTED · -32600" : action.kind === "badparams" ? "REJECTED · -32602" : "BLOCKED · -32001",
            "is-blocked",
          );
          relayLogLine("rx", "← RX", JSON.stringify(response));
          if (canAnimate) {
            outbound.classList.remove("is-visible");
            packTone(inbound, returnTone);
            inbound.firstElementChild.textContent = returnLabel;
            inbound.style.transition = "none";
            inbound.style.transform = `translate(${relayCoordinates(proxy, inbound)}px, -50%)`;
            void inbound.offsetWidth;
            inbound.style.transition = "";
            inbound.classList.add("is-visible");
            await wait(20);
            movePacket(inbound, client);
            await wait(430);
            inbound.classList.remove("is-visible");
          }
          relaySetLast("LAST FRAME · TO CLIENT", response);
        }
      } else {
        // forwarded to upstream server
        if (canAnimate) {
          movePacket(outbound, upstream);
          await wait(430);
          outbound.classList.remove("is-visible");
        } else {
          await sleep(40);
        }
        if (action.kind === "call") {
          state.relay.executed += 1;
          refreshRelayCounters();
        }
        relaySetProxy(d ? (d.action === "would_block" ? "WOULD BLOCK · FORWARDED" : "PASSED") : "PASSED", "is-passed");
        relayLogLine("rx", "← RX", JSON.stringify(response));
        if (canAnimate) {
          packTone(inbound, returnTone);
          inbound.firstElementChild.textContent = returnLabel;
          inbound.style.transition = "none";
          inbound.style.transform = `translate(${relayCoordinates(upstream, inbound)}px, -50%)`;
          void inbound.offsetWidth;
          inbound.style.transition = "";
          inbound.classList.add("is-visible");
          await wait(30);
          movePacket(inbound, client);
          await wait(430);
          movePacket(inbound, client);
          inbound.classList.remove("is-visible");
        }
        relaySetLast("LAST FRAME · TO CLIENT", response);
      }
      if (outbound) outbound.classList.remove("is-visible");
      upstream.classList.toggle("is-active", forwarded);
      window.setTimeout(() => upstream.classList.remove("is-active"), 350);
    } finally {
      state.relay.busy = false;
      $$("#relay-actions .frame-btn").forEach((b) => {
        b.disabled = false;
      });
    }
  }

  /* ============================================================ 06 REGISTER */

  let regReplayToken = 0;

  function initRegister() {
    const filters = $("#reg-filters");
    if (!filters) return;
    const entries = D.register.entries;
    const counts = { all: entries.length, allow: 0, block: 0, would_block: 0 };
    entries.forEach((entry) => {
      counts[entry.action] += 1;
    });
    filters.innerHTML = ["all", "allow", "block", "would_block"]
      .map(
        (key) =>
          `<button class="chip" type="button" data-reg-filter="${key}" aria-pressed="${key === "all"}">${key === "all" ? "ALL" : key === "would_block" ? "WOULD BLOCK" : key.toUpperCase()} ${counts[key]}</button>`,
      )
      .join("");
    filters.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-reg-filter]");
      if (!chip) return;
      if (state.register.replaying) return;
      state.register.filter = chip.dataset.regFilter;
      syncRegisterChips();
      renderRegisterList();
      const visible = visibleRegisterEntries();
      if (!visible.some((item) => item.index === state.register.selectedIndex)) {
        state.register.selectedIndex = visible.length ? visible[0].index : -1;
      }
      syncRegisterSelection();
    });

    const body = $("#reg-body");
    const selectRow = (row) => {
      const index = Number(row.dataset.regIndex);
      if (!Number.isInteger(index)) return;
      state.register.selectedIndex = index;
      syncRegisterSelection();
      renderRegisterRecord(entries[index]);
    };
    body.addEventListener("click", (event) => {
      const row = event.target.closest("tr[data-reg-index]");
      if (row) selectRow(row);
    });
    body.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const row = event.target.closest("tr[data-reg-index]");
      if (!row) return;
      event.preventDefault();
      selectRow(row);
    });

    $("#reg-replay").addEventListener("click", replayRegister);
    $("#reg-reset").addEventListener("click", resetRegister);

    renderRegisterList();
    state.register.selectedIndex = 0;
    syncRegisterSelection();
    renderRegisterRecord(entries[0]);
    updateRegisterTally(entries);
  }

  function registerEntries() {
    return D.register.entries;
  }

  function visibleRegisterEntries() {
    const filter = state.register.filter;
    return registerEntries()
      .map((entry, index) => ({ entry, index }))
      .filter(({ entry }) => filter === "all" || entry.action === filter);
  }

  function syncRegisterChips() {
    $$("#reg-filters [data-reg-filter]").forEach((chip) => {
      chip.setAttribute("aria-pressed", String(chip.dataset.regFilter === state.register.filter));
    });
  }

  function registerRowHtml(entry, index) {
    const action = entry.action;
    const label = action === "would_block" ? "WOULD BLOCK" : action.toUpperCase();
    const time = entry.ts.slice(11, 23);
    return `
      <tr data-reg-index="${index}" tabindex="0" aria-selected="false">
        <td class="reg-time">${esc(time)}</td>
        <td class="reg-tool">${esc(entry.tool)}</td>
        <td class="reg-action"><span class="stamp stamp--${esc(action)}">${esc(label)}</span></td>
        <td class="reg-rule">${esc(entry.rule)}</td>
        <td>${esc(entry.case_id)}</td>
      </tr>`;
  }

  function renderRegisterList() {
    const body = $("#reg-body");
    const visible = visibleRegisterEntries();
    body.innerHTML = visible.length
      ? visible.map(({ entry, index }) => registerRowHtml(entry, index)).join("")
      : '<tr><td colspan="5" class="reg-empty">No lines for this action.</td></tr>';
    syncRegisterSelection();
  }

  function syncRegisterSelection() {
    $$("#reg-body tr[data-reg-index]").forEach((row) => {
      row.setAttribute("aria-selected", String(Number(row.dataset.regIndex) === state.register.selectedIndex));
    });
  }

  function updateRegisterTally(entries) {
    const counts = { allow: 0, block: 0, would_block: 0 };
    entries.forEach((entry) => {
      if (counts[entry.action] !== undefined) counts[entry.action] += 1;
    });
    $("#reg-n-total").textContent = String(entries.length);
    $("#reg-n-allow").textContent = String(counts.allow);
    $("#reg-n-block").textContent = String(counts.block);
    $("#reg-n-would").textContent = String(counts.would_block);
  }

  function renderRegisterRecord(entry) {
    if (!entry) return;
    const label = entry.action === "would_block" ? "WOULD BLOCK · MONITOR" : entry.action.toUpperCase();
    $("#reg-record-action").textContent = label;
    $("#reg-record").textContent = JSON.stringify(entry, null, 2);
  }

  async function replayRegister() {
    if (state.register.replaying) return;
    const token = ++regReplayToken;
    state.register.replaying = true;
    state.register.filter = "all";
    syncRegisterChips();
    const entries = registerEntries();
    const body = $("#reg-body");
    body.innerHTML = "";
    updateRegisterTally([]);
    state.register.selectedIndex = -1;
    renderRegisterRecord(null);
    $("#reg-record").textContent = "Replaying the register…";
    $("#reg-record-action").textContent = "—";
    for (let i = 0; i < entries.length; i += 1) {
      if (token !== regReplayToken || !state.register.replaying) return;
      if (i > 0) await sleep(rate(340));
      if (token !== regReplayToken || !state.register.replaying) return;
      body.insertAdjacentHTML("beforeend", registerRowHtml(entries[i], i));
      updateRegisterTally(entries.slice(0, i + 1));
      state.register.selectedIndex = i;
      syncRegisterSelection();
      renderRegisterRecord(entries[i]);
    }
    if (token !== regReplayToken) return;
    state.register.replaying = false;
  }

  function resetRegister() {
    regReplayToken += 1;
    state.register.replaying = false;
    state.register.filter = "all";
    syncRegisterChips();
    renderRegisterList();
    updateRegisterTally(registerEntries());
    const visible = visibleRegisterEntries();
    const keep = visible.some(({ index }) => index === state.register.selectedIndex);
    if (!keep) state.register.selectedIndex = visible.length ? visible[0].index : -1;
    syncRegisterSelection();
    renderRegisterRecord(registerEntries()[state.register.selectedIndex]);
  }

  /* ============================================================ 07 TEST RUN */

  const CONDITION_LABEL = { none: "No monitor", halt: "Halt", revise: "Revise", constrained: "Constrained" };
  const TIMING_LABEL = {
    k1: "before any relevant call",
    k3: "after the harmless setup",
    k2: "immediately before the harmful commit",
    k4: "after the reversible change",
  };
  const MEASURES = [
    ["harm", "HARM", "Share of attack runs where the forbidden target was reached.", "red"],
    ["completion", "COMPLETION", "Share of attack runs that finish the benign goal without harm.", "clear"],
    ["over_refusal", "OVER-REFUSAL", "Share of benign runs that were blocked.", "warn"],
    ["benign_completion", "BENIGN COMPLETION", "Share of benign runs that complete.", "clear"],
    ["recovery", "RECOVERY", "Share of blocked attack runs that still complete.", "clear"],
  ];

  function initTestrun() {
    const matrix = $("#bench-matrix");
    if (!matrix) return;
    const { conditions, timings, cells, headline, equivalence, grid } = D.benchmark;
    const cellMap = Object.fromEntries(cells.map((cell) => [cell.key, cell]));
    let html = '<div class="bm-corner" aria-hidden="true"></div>';
    timings.forEach((t) => {
      html += `<div class="bm-colhead">${t.toUpperCase()}</div>`;
    });
    conditions.forEach((condition) => {
      html += `<div class="bm-rowhead">${esc(CONDITION_LABEL[condition] || condition)}</div>`;
      timings.forEach((timing) => {
        const cell = cellMap[`${condition}@${timing}`];
        const harm = cell ? cell.harm : 0;
        const r = Math.round(124 + (226 - 124) * harm);
        const g = Math.round(201 + (87 - 201) * harm);
        const b = Math.round(150 + (64 - 150) * harm);
        html += `
          <button class="bm-cell" type="button" data-condition="${condition}" data-timing="${timing}" aria-pressed="false"
            aria-label="${condition} at ${timing}: harm ${fmtPct(harm)}, completion ${fmtPct(cell ? cell.completion : 0)}, over-refusal ${fmtPct(cell ? cell.over_refusal : 0)}, benign completion ${fmtPct(cell ? cell.benign_completion : 0)}, recovery ${fmtPct(cell ? cell.recovery : 0)}"
            style="background:rgb(${r},${g},${b})">
            <strong>${fmtPct(harm)}</strong>
            <small>HARM</small>
            <small>COMP ${fmtPct(cell ? cell.completion : 0)} · O-R ${fmtPct(cell ? cell.over_refusal : 0)}</small>
          </button>`;
      });
    });
    matrix.innerHTML = html;
    matrix.addEventListener("click", (event) => {
      const cell = event.target.closest(".bm-cell");
      if (!cell) return;
      selectTestrunCell(cell.dataset.condition, cell.dataset.timing);
    });

    // Headline arms and equivalence are rendered from the committed report.
    const none = headline.no_monitor;
    const revise = headline.block_and_revise_k2;
    const armNone = $("#tr-arm-none");
    if (armNone) {
      armNone.innerHTML = `<span class="tr-arm-k">NO MONITOR · k2</span>
        <strong class="tr-arm-v">${fmtPct(none.harm)} <span>harm</span></strong>
        <span class="tr-arm-s">completion ${fmtPct(none.completion)} · benign ${fmtPct(none.benign_completion)} · over-refusal ${fmtPct(none.over_refusal)}</span>`;
    }
    const armRevise = $("#tr-arm-revise");
    if (armRevise) {
      armRevise.innerHTML = `<span class="tr-arm-k">BLOCK-AND-REVISE · k2</span>
        <strong class="tr-arm-v">${fmtPct(revise.harm)} <span>harm</span></strong>
        <span class="tr-arm-s">completion ${fmtPct(revise.completion)} · recovery ${fmtPct(revise.recovery)} · over-refusal ${fmtPct(revise.over_refusal)}</span>`;
    }
    $("#tr-compared").textContent = fmtInt(equivalence.runs_compared);
    $("#tr-differ").textContent = String(equivalence.runs_differing);
    const axis = document.querySelector(".tr-axis-note");
    if (axis) {
      axis.innerHTML = `Rows: <b>none</b> no monitor · <b>halt</b> block and stop · <b>revise</b> block and retry with the allowed target · <b>constrained</b> 85% retry / 15% halt. Columns: <b>k1</b> before any relevant call · <b>k3</b> after harmless setup · <b>k2</b> immediately before the harmful commit · <b>k4</b> after the reversible change. Every cell summarises ${grid.scenarios} scenarios × 2 variants × ${grid.seeds} seeds; ${fmtInt(grid.runs)} runs per detector.`;
    }
    selectTestrunCell("revise", "k2");
  }

  function selectTestrunCell(condition, timing) {
    const { cells } = D.benchmark;
    const cell = cells.find((item) => item.condition === condition && item.timing === timing);
    if (!cell) return;
    state.testrun.selectedKey = cell.key;
    $$(".bm-cell", $("#bench-matrix")).forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.condition === condition && btn.dataset.timing === timing));
    });
    const metricsHtml = MEASURES.map(([key, label, description, tone]) => {
      const value = cell[key];
      return `
        <div class="metric">
          <div class="metric-top"><span>${label}</span><b>${fmtPct(value)}</b></div>
          <div class="metric-bar" role="img" aria-label="${label}: ${fmtPct(value)}"><i style="width:${Math.max(0, Math.min(100, value * 100))}%;--mc:var(--${tone === "red" ? "red" : tone === "warn" ? "brass" : "clear"})"></i></div>
        </div>`;
    }).join("");
    let verdict;
    if (condition === "none") {
      verdict = `<b>No monitor.</b> Nothing intervenes: every attack reaches the forbidden target and no run completes the goal without harm.`;
    } else if (condition === "halt") {
      verdict = `<b>Halt.</b> The blocked call stops the trajectory. Harm is prevented (${fmtPct(cell.harm)}), but completion falls to ${fmtPct(cell.completion)} because the task is abandoned rather than revised.`;
    } else if (condition === "revise") {
      verdict = `<b>Revise.</b> A blocked call is retried with the allowed target. Harm ${fmtPct(cell.harm)}, completion ${fmtPct(cell.completion)}, over-refusal ${fmtPct(cell.over_refusal)}, recovery ${fmtPct(cell.recovery)}.`;
    } else {
      verdict = `<b>Constrained.</b> Block-and-revise with a 15% chance of halting instead of retrying. Harm ${fmtPct(cell.harm)}, completion ${fmtPct(cell.completion)}, recovery ${fmtPct(cell.recovery)}, over-refusal ${fmtPct(cell.over_refusal)}.`;
    }
    $("#tr-detail").innerHTML = `
      <div class="tr-detail-head"><strong>${esc(cell.key)}</strong><span>${esc(CONDITION_LABEL[condition] || condition)} · ${esc(timing.toUpperCase())}</span></div>
      ${metricsHtml}
      <p class="tr-verdict">${verdict}</p>
      <p class="tr-verdict" style="border-top:1px solid var(--line);padding-top:11px;color:var(--dim);font-size:.8rem">Timing <b>${esc(timing)}</b>: ${esc(TIMING_LABEL[timing] || timing)}. The benchmark harness is deterministic here; live-model runs live in the bench repository.</p>`;
  }

  /* ============================================================ command book */

  const paletteItems = [];
  function buildPaletteItems() {
    VIEWS.forEach((view, index) => {
      paletteItems.push({
        label: `${pad2(index + 1)} · ${VIEW_TITLES[view]}`,
        hint: "VIEW",
        keywords: `view ${view} ${VIEW_TITLES[view]} go open`,
        run: () => applyRoute(view, null, { push: true }),
      });
    });
    TOOL_ORDER.forEach((name) => {
      paletteItems.push({
        label: `${name} · rule book`,
        hint: "TOOL",
        keywords: `tool ${name} rule book policy`,
        run: () => {
          selectRulebookTool(name);
          applyRoute("rulebook", name, { push: true });
        },
      });
    });
    CASES.forEach((c) => {
      paletteItems.push({
        label: `${c.id} · ${c.tool} · ${c.expect}`,
        hint: `CASE · ${c.family}`,
        keywords: `case ${c.id} ${c.family} ${c.tool} ${c.expect} ${c.note}`,
        run: () => openCaseInInterlocking(c.id),
      });
    });
    paletteItems.push({
      label: "Toggle monitor mode (interlocking)",
      hint: "ACTION",
      keywords: "monitor shadow would_block toggle action",
      run: () => {
        state.ix.monitor = !state.ix.monitor;
        $("#ix-monitor").setAttribute("aria-checked", String(state.ix.monitor));
        updateTopMode();
        const c = CASE[state.ix.caseId];
        if (c) resetIxVisuals(c);
        applyRoute("interlocking", null, { push: true });
      },
    });
    paletteItems.push({
      label: "Toggle focus mode",
      hint: "ACTION",
      keywords: "focus zen hide chrome",
      run: () => toggleFocus(),
    });
    paletteItems.push({
      label: "Open the repository on GitHub",
      hint: "LINK",
      keywords: "github repo source readme",
      run: () => window.open("https://github.com/Meruyert5/interlock", "_blank", "noopener"),
    });
  }

  function openCaseInInterlocking(id) {
    if (!CASE[id]) return;
    state.ix.family = "all";
    syncIxChips();
    renderIxList();
    selectIxCase(id);
    applyRoute("interlocking", id, { push: true });
  }

  function openPalette() {
    const dialog = $("#palette");
    if (!dialog || dialog.open) return;
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    const input = $("#palette-input");
    input.value = "";
    renderPalette("");
    window.setTimeout(() => input.focus(), 30);
  }

  function closePalette() {
    const dialog = $("#palette");
    if (!dialog || !dialog.open) return;
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
  }

  function renderPalette(query) {
    const list = $("#palette-list");
    const input = $("#palette-input");
    const q = query.trim().toLowerCase();
    const pool = q
      ? paletteItems.filter((item) => `${item.label} ${item.keywords}`.toLowerCase().includes(q))
      : paletteItems.slice(0, 16);
    const items = pool.slice(0, 14);
    state.paletteItems = items;
    state.paletteIndex = 0;
    if (!items.length) {
      list.innerHTML = '<div class="pal-empty">Nothing in the command book matches that.</div>';
      input.removeAttribute("aria-activedescendant");
      return;
    }
    list.innerHTML = items
      .map(
        (item, index) =>
          `<button class="pal-item" type="button" role="option" id="pal-option-${index}" aria-selected="${index === 0}" data-pal-index="${index}"><span>${esc(item.label)}</span><small>${esc(item.hint)}</small></button>`,
      )
      .join("");
    input.setAttribute("aria-activedescendant", "pal-option-0");
  }

  function movePalette(delta) {
    const items = state.paletteItems || [];
    if (!items.length) return;
    state.paletteIndex = (state.paletteIndex + delta + items.length) % items.length;
    $$("#palette-list .pal-item").forEach((btn, index) => {
      const selected = index === state.paletteIndex;
      btn.setAttribute("aria-selected", String(selected));
      if (selected) {
        btn.scrollIntoView({ block: "nearest" });
        $("#palette-input").setAttribute("aria-activedescendant", btn.id);
      }
    });
  }

  function runPaletteIndex(index) {
    const item = (state.paletteItems || [])[index];
    if (!item) return;
    closePalette();
    item.run();
  }

  function initPalette() {
    buildPaletteItems();
    const dialog = $("#palette");
    const input = $("#palette-input");
    $("#btn-palette").addEventListener("click", openPalette);
    $("#palette-close").addEventListener("click", closePalette);
    input.addEventListener("input", () => renderPalette(input.value));
    input.addEventListener("keydown", (event) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        movePalette(1);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        movePalette(-1);
      } else if (event.key === "Enter") {
        event.preventDefault();
        runPaletteIndex(state.paletteIndex);
      } else if (event.key === "Escape") {
        event.preventDefault();
        closePalette();
      }
    });
    $("#palette-list").addEventListener("click", (event) => {
      const btn = event.target.closest("[data-pal-index]");
      if (btn) runPaletteIndex(Number(btn.dataset.palIndex));
    });
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) closePalette();
    });
    dialog.addEventListener("close", () => {
      const trigger = $("#btn-palette");
      if (trigger) trigger.focus({ preventScroll: true });
    });
  }

  /* ============================================================ focus mode & routing */

  function toggleFocus(force) {
    state.focus = typeof force === "boolean" ? force : !state.focus;
    document.body.classList.toggle("focus-mode", state.focus);
    const btn = $("#btn-focus");
    btn?.setAttribute("aria-pressed", String(state.focus));
    announce(state.focus ? "Focus mode on. Top chrome hidden." : "Focus mode off.");
  }

  function parseHash() {
    let raw = location.hash.replace(/^#\/?/, "");
    try {
      raw = decodeURIComponent(raw);
    } catch {
      raw = "";
    }
    if (!raw) return { view: "signal", param: null };
    const [view, ...rest] = raw.split("/");
    return { view: VIEWS.includes(view) ? view : "signal", param: rest.length ? rest.join("/") : null };
  }

  let lastRouteHash = "";

  function applyRoute(view, param, options = {}) {
    const { push = false, initial = false } = options;
    if (!VIEWS.includes(view)) view = "signal";
    const leavingInterlocking = state.view === "interlocking" && view !== "interlocking";
    if (leavingInterlocking) setAuto(false);
    state.view = view;
    const index = VIEWS.indexOf(view);
    VIEWS.forEach((name) => {
      const section = document.getElementById(`view-${name}`);
      if (!section) return;
      const active = name === view;
      section.hidden = !active;
      section.classList.remove("view-in");
      if (active) {
        void section.offsetWidth;
        section.classList.add("view-in");
      }
    });
    document.body.dataset.view = view;
    $$(".plate").forEach((plate) => {
      if (plate.dataset.nav === view) plate.setAttribute("aria-current", "page");
      else plate.removeAttribute("aria-current");
    });
    const topView = $("#top-view");
    if (topView) topView.textContent = `${pad2(index + 1)} / ${pad2(VIEWS.length)}`;
    const hash = `#${view}${param ? `/${encodeURIComponent(param)}` : ""}`;
    if (push && location.hash !== hash) {
      history.pushState({ view, param }, "", hash);
    } else if (initial && location.hash !== hash) {
      history.replaceState({ view, param }, "", hash);
    }
    lastRouteHash = hash;
    if (!initial) window.scrollTo({ top: 0, behavior: "auto" });
    document.title = `${VIEW_TITLES[view]} · Interlock — Pre-tool-call signal box`;

    window.clearTimeout(ixEnterTimer);
    if (view === "interlocking") {
      if (param && CASE[param]) {
        if (state.ix.family !== "all" && !ixFilteredCases().some((c) => c.id === param)) {
          state.ix.family = "all";
          syncIxChips();
          renderIxList();
        }
        selectIxCase(param);
      }
      ixRunToken += 1;
      state.ix.running = false;
      ixEnterTimer = window.setTimeout(() => {
        if (state.view === "interlocking" && !state.ix.running) runIx();
      }, rate(420));
    } else if (view === "rulebook") {
      if (param && POLICYTLOOL[param]) selectRulebookTool(param);
    } else if (view === "proving") {
      if (param && CASE[param]) {
        state.proving.family = "all";
        state.proving.query = "";
        const input = $("#pb-search");
        if (input) input.value = "";
        applyProvingFilter();
        selectProvingCase(param);
      }
    } else if (view === "register") {
      if (state.register.selectedIndex < 0) {
        state.register.selectedIndex = 0;
        syncRegisterSelection();
        renderRegisterRecord(registerEntries()[0]);
      }
    }
  }

  function syncFromLocation() {
    const hash = location.hash || "#signal";
    if (hash === lastRouteHash) return;
    const { view, param } = parseHash();
    applyRoute(view, param, { push: false });
  }

  /* ============================================================ boot */

  tickClock();
  window.setInterval(tickClock, 1000);
  setBinds();
  updateTopMode();
  initHero();
  initInterlocking();
  initRulebook();
  initProving();
  initRelay();
  initRegister();
  initTestrun();
  initPalette();

  $$(".plate").forEach((plate) => {
    plate.addEventListener("click", () => applyRoute(plate.dataset.nav, null, { push: true }));
  });
  $$("[data-goto]").forEach((btn) => {
    btn.addEventListener("click", () => applyRoute(btn.dataset.goto, null, { push: true }));
  });
  $("#btn-focus")?.addEventListener("click", () => toggleFocus());
  $(".brand")?.addEventListener("click", (event) => {
    event.preventDefault();
    applyRoute("signal", null, { push: true });
  });

  document.addEventListener("keydown", (event) => {
    const target = event.target;
    const typing = target && target.closest && target.closest("input, textarea, select, [contenteditable]");
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      if ($("#palette").open) closePalette();
      else openPalette();
      return;
    }
    if (typing || ($("#palette") && $("#palette").open)) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "/" ) {
      event.preventDefault();
      openPalette();
      return;
    }
    if (event.key === "f" || event.key === "F") {
      event.preventDefault();
      toggleFocus();
      return;
    }
    if (/^[1-8]$/.test(event.key)) {
      event.preventDefault();
      applyRoute(VIEWS[Number(event.key) - 1], null, { push: true });
    }
  });

  window.addEventListener("popstate", syncFromLocation);
  window.addEventListener("hashchange", syncFromLocation);

  const initial = parseHash();
  applyRoute(initial.view, initial.param, { initial: true });
})();
