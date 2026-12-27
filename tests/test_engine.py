from datetime import datetime, timedelta

import pytest
from engine import (
    AnalyticsEngine,
    CriticalPathEngine,
    CyclicDependencyError,
    MonteCarloSimulator,
    SchedulingOptimizer,
    compute_priority_score,
)


def task(tid, minutes, **extra):
    return {"id": tid, "title": tid, "estimated_duration": minutes, **extra}


def dep(successor, predecessor):
    return {"task_id": successor, "depends_on_task_id": predecessor}


# A -> B -> D and A -> C -> D. B is the long branch, so C has slack.
DIAMOND = [task("A", 60), task("B", 120), task("C", 30), task("D", 45)]
DIAMOND_DEPS = [dep("B", "A"), dep("C", "A"), dep("D", "B"), dep("D", "C")]


def test_cpm_matches_hand_calculation():
    result = CriticalPathEngine(DIAMOND, DIAMOND_DEPS).compute()
    slack = {n["task_id"]: n["slack"] for n in result["nodes"]}
    assert result["total_duration"] == 225
    assert result["critical_path"] == ["A", "B", "D"]
    assert slack == {"A": 0, "B": 0, "C": 90, "D": 0}
    assert result["bottleneck_task_id"] == "B"


def test_cycle_is_rejected_instead_of_silently_dropping_tasks():
    with pytest.raises(CyclicDependencyError):
        CriticalPathEngine([task("A", 1), task("B", 1)], [dep("B", "A"), dep("A", "B")]).compute()


def test_dependency_on_a_task_outside_the_plan_is_ignored():
    result = CriticalPathEngine([task("B", 30)], [dep("B", "already-done")]).compute()
    assert result["total_duration"] == 30


def test_simulation_is_reproducible_with_a_seed():
    runs = [MonteCarloSimulator(DIAMOND, DIAMOND_DEPS, [], num_iterations=500, seed=7).run() for _ in range(2)]
    assert runs[0]["p90_minutes"] == runs[1]["p90_minutes"]


def test_simulation_stays_inside_pert_bounds_and_percentiles_are_ordered():
    r = MonteCarloSimulator(DIAMOND, DIAMOND_DEPS, [], num_iterations=2000, seed=1).run()
    # Default variance 0.2 means each task lies in [0.7, 1.4] x its estimate.
    assert 225 * 0.7 <= r["p10_minutes"] <= r["p50_minutes"] <= r["p90_minutes"] <= 225 * 1.4


def test_criticality_index_separates_bottlenecks_from_slack():
    r = MonteCarloSimulator(DIAMOND, DIAMOND_DEPS, [], num_iterations=1000, seed=3).run()
    ci = {t["task_id"]: t["criticality_index"] for t in r["task_risk_contributions"]}
    assert ci["A"] == ci["D"] == 1
    assert ci["B"] > 0.99 and ci["C"] < 0.01


@pytest.mark.parametrize("minutes, level", [(1000, "low"), (10, "critical")])
def test_deadline_drives_risk_level(minutes, level):
    start = datetime(2026, 1, 5, 9)
    sim = MonteCarloSimulator(
        DIAMOND, DIAMOND_DEPS, [], deadline=start + timedelta(minutes=minutes), num_iterations=300, seed=1
    )
    assert sim.run(start_time=start)["risk_level"] == level


def test_schedule_respects_dependencies_and_working_hours():
    plan = SchedulingOptimizer(DIAMOND, DIAMOND_DEPS, {h: 5.0 for h in range(24)}).optimize(datetime(2026, 1, 5, 7))
    slots = {
        t["task_id"]: (datetime.fromisoformat(t["scheduled_start"]), datetime.fromisoformat(t["scheduled_end"]))
        for t in plan["scheduled_tasks"]
    }
    assert set(slots) == {"A", "B", "C", "D"}
    for d in DIAMOND_DEPS:
        assert slots[d["task_id"]][0] >= slots[d["depends_on_task_id"]][1]
    assert all(9 <= start.hour < 18 for start, _ in slots.values())


def test_closer_deadline_scores_higher():
    now = datetime(2026, 1, 5, 9)
    soon = compute_priority_score(task("x", 60, deadline=now + timedelta(hours=1)), now, {})
    later = compute_priority_score(task("x", 60, deadline=now + timedelta(days=30)), now, {})
    assert soon > later


def test_analytics_variance():
    done = task("A", 60, status="completed", actual_duration=75, task_type="work")
    assert AnalyticsEngine([done], []).compute()["avg_variance_percentage"] == 25
