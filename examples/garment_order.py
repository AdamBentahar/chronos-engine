"""
Plan a garment order with the Chronos engine. No database or web server needed.

    python examples/garment_order.py

The durations are illustrative, not measurements from a real factory.
"""

import sys
from datetime import datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "ai-engine"))
from engine import CriticalPathEngine, MonteCarloSimulator  # noqa: E402

HOUR = 60
STEPS = [  # name, hours, predecessors
    ("Pattern", 6, []),
    ("Fabric supply", 40, []),
    ("Marker making", 4, ["Pattern"]),
    ("Trims supply", 36, []),
    ("Cutting", 8, ["Marker making", "Fabric supply"]),
    ("Sewing", 30, ["Cutting", "Trims supply"]),
    ("Quality control", 5, ["Sewing"]),
    ("Finishing", 7, ["Quality control"]),
    ("Packing", 4, ["Finishing"]),
]

tasks = [{"id": n, "title": n, "estimated_duration": h * HOUR} for n, h, _ in STEPS]
deps = [{"task_id": n, "depends_on_task_id": p} for n, _, preds in STEPS for p in preds]

start = datetime(2026, 1, 5, 8)
deadline = start + timedelta(hours=100)
plan = CriticalPathEngine(tasks, deps).compute()
sim = MonteCarloSimulator(tasks, deps, [], deadline=deadline, num_iterations=10_000, seed=42).run(start)

print(f"Planned duration (CPM)   {plan['total_duration'] / HOUR:.0f} h")
print(f"Simulated P50 / P90      {sim['p50_minutes'] / HOUR:.0f} h / {sim['p90_minutes'] / HOUR:.0f} h")
print(f"Chance to finish in 100 h {sim['success_probability']:.0%}  (risk: {sim['risk_level']})\n")

criticality = {t["task_id"]: t["criticality_index"] for t in sim["task_risk_contributions"]}
print(f"{'step':<17}{'hours':>5}{'slack':>7}  time on the critical path")
for n in plan["nodes"]:
    ci = criticality[n["task_id"]]
    print(f"{n['title']:<17}{n['estimated_duration'] / HOUR:>5.0f}{n['slack'] / HOUR:>6.0f}h  {'█' * round(ci * 20):<20} {ci:.0%}")
