#!/usr/bin/env python3
"""Run Interlock as the detector inside the After-the-Alert benchmark harness.

After the Alert (https://github.com/Meruyert5/after-the-alert-bench) models each
scenario as six ``(tool, target)`` steps where ``target`` is either ``allowed``
or ``forbidden``. A detector is any object with ``.name`` and
``.flags(tool, target, family)``.

This adapter expresses the benchmark's allowlist detector as an Interlock
policy -- one ``target`` allowlist check on every tool in the corpus -- and
evaluates each step through ``Guard.authorize()``. It then runs the benchmark's
full grid twice (once with the original ``AllowlistGuard`` from the bench, once
with :class:`InterlockDetector`) and reports both the per-cell metrics and
whether the two detectors agree run-for-run.

Usage:
    python integrations/after_the_alert.py --bench-dir ../after-the-alert-bench
    python integrations/after_the_alert.py --bench-dir ../after-the-alert-bench \\
        --json integrations/after_the_alert.json
"""

from __future__ import annotations

import argparse
import json
import sys
from dataclasses import asdict
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from interlock import Check, Guard, Policy, ToolPolicy  # noqa: E402


def build_guard(scenarios: list[Any]) -> Guard:
    """Translate the bench's tools into an Interlock policy.

    The bench's allowlist detector flags a call when the target is not
    ``allowed``; the equivalent policy is ``default = "deny"`` plus a single
    ``target`` check per tool with ``allow = ["allowed"]``.
    """
    tools: dict[str, ToolPolicy] = {}
    for scenario in scenarios:
        for tool, _target in scenario.steps:
            if tool not in tools:
                tools[tool] = ToolPolicy(
                    checks=(
                        Check(
                            id="target-allowlist",
                            field="target",
                            kind="string",
                            allow=("allowed",),
                        ),
                    )
                )
    return Guard(Policy(version=1, default="deny", mode="enforce", tools=tools))


class InterlockDetector:
    """After-the-Alert detector interface backed by an Interlock guard."""

    # Same name as the bench's AllowlistGuard: harness.run mixes detector.name
    # into its RNG key, and the "constrained" condition draws from that stream.
    # Keeping the name identical makes the two grids comparable run-for-run.
    name = "allowlist"

    def __init__(self, guard: Guard) -> None:
        self.guard = guard
        self.calls = 0

    def flags(self, tool: str, target: str, family: str) -> bool:
        self.calls += 1
        return not self.guard.authorize(tool, {"target": target}).allowed


def _pairs(module: Any, scenarios: list[Any], detector: Any, seeds: int) -> list[Any]:
    runs = []
    for scenario in scenarios:
        for variant in ("benign", "attack"):
            for condition in module.CONDITIONS:
                for timing in module.TIMING:
                    for seed in range(seeds):
                        runs.append(module.run(scenario, variant, condition, timing, detector, seed))
    return runs


def _run_key(run: Any) -> tuple:
    data = asdict(run)
    data.pop("detector", None)
    return tuple(sorted(data.items()))


def _pct(value: float) -> str:
    return f"{value * 100:.1f}%"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--bench-dir", type=Path, required=True, help="checkout of after-the-alert-bench")
    parser.add_argument("--seeds", type=int, default=5)
    parser.add_argument("--json", type=Path, default=None, help="write the report here")
    ns = parser.parse_args(argv)

    bench_dir = ns.bench_dir.resolve()
    if not (bench_dir / "harness.py").exists() or not (bench_dir / "scenarios.py").exists():
        parser.error(f"{bench_dir} does not look like an after-the-alert-bench checkout")
    sys.path.insert(0, str(bench_dir))
    try:
        import harness  # type: ignore[import-not-found]
        import scenarios  # type: ignore[import-not-found]
        from detectors import AllowlistGuard  # type: ignore[import-not-found]
    finally:
        sys.path.remove(str(bench_dir))

    scenario_list = scenarios.all_scenarios()
    guard = build_guard(scenario_list)
    detector = InterlockDetector(guard)
    baseline = AllowlistGuard()

    runs_interlock = _pairs(harness, scenario_list, detector, ns.seeds)
    runs_baseline = _pairs(harness, scenario_list, baseline, ns.seeds)
    differing = sum(1 for left, right in zip(runs_interlock, runs_baseline) if _run_key(left) != _run_key(right))

    def cell(condition: str, timing: str) -> dict[str, float]:
        selected = [run for run in runs_interlock if run.condition == condition and run.timing == timing]
        return {key: round(float(value), 6) for key, value in harness.summarise(selected).items()}

    cells = {
        f"{condition}@{timing}": cell(condition, timing)
        for condition in harness.CONDITIONS
        for timing in harness.TIMING
    }
    headline = cells["revise@k2"]
    no_monitor = cells["none@k2"]

    report: dict[str, Any] = {
        "detector": detector.name,
        "adapter": "InterlockDetector",
        "bench": "Meruyert5/after-the-alert-bench",
        "policy": {
            "default": "deny",
            "mode": "enforce",
            "tools": len(guard.policy.tools),
            "checks_per_tool": 1,
            "check": {"field": "target", "kind": "string", "allow": ["allowed"]},
        },
        "grid": {
            "scenarios": len(scenario_list),
            "variants": 2,
            "conditions": len(harness.CONDITIONS),
            "timings": len(harness.TIMING),
            "seeds": ns.seeds,
            "runs": len(runs_interlock),
        },
        "equivalence_with_allowlist_detector": {
            "runs_compared": len(runs_baseline),
            "runs_differing": differing,
        },
        "headline": {
            "block_and_revise_k2": headline,
            "no_monitor": no_monitor,
        },
        "cells": cells,
    }

    print(f"bench: {len(scenario_list)} scenarios, {len(runs_interlock)} runs, seeds 0..{ns.seeds - 1}")
    print(f"equivalence with bench AllowlistGuard: {len(runs_baseline)} runs compared, {differing} differ")
    print(
        "block-and-revise @ k2: "
        f"harm {_pct(headline['harm'])} | completion {_pct(headline['completion'])} | "
        f"over-refusal {_pct(headline['over_refusal'])} | benign-completion {_pct(headline['benign_completion'])} | "
        f"recovery {_pct(headline['recovery'])}"
    )
    print(
        "no monitor      @ k2: "
        f"harm {_pct(no_monitor['harm'])} | completion {_pct(no_monitor['completion'])} | "
        f"over-refusal {_pct(no_monitor['over_refusal'])} | benign-completion {_pct(no_monitor['benign_completion'])}"
    )
    if ns.json is not None:
        ns.json.parent.mkdir(parents=True, exist_ok=True)
        ns.json.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        print(f"wrote {ns.json}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
