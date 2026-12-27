"""
Chronos Engine - AI Optimization Core (Pure Python stdlib)
Compatible with Python 3.11+

Implements:
  - Critical Path Method (CPM), with cycle detection
  - Monte Carlo simulation (Beta-PERT durations, reproducible with a seed)
  - Criticality index: how often each task ends up on the critical path
  - Energy-Task Alignment Optimization
  - Priority Scoring
  - Adaptive Scheduling
"""
import random
import math
import statistics
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Tuple, Any
from collections import defaultdict, deque


# ════════════════════════════════════════════════════════════════════
# UTILITY FUNCTIONS (replacing numpy)
# ════════════════════════════════════════════════════════════════════

def _mean(data: List[float]) -> float:
    return statistics.mean(data) if data else 0.0

def _stdev(data: List[float]) -> float:
    return statistics.stdev(data) if len(data) >= 2 else 0.0

def _percentile(data: List[float], p: float) -> float:
    """Compute pth percentile of sorted data."""
    if not data:
        return 0.0
    sorted_data = sorted(data)
    n = len(sorted_data)
    idx = (p / 100) * (n - 1)
    lower = int(idx)
    upper = min(lower + 1, n - 1)
    fraction = idx - lower
    return sorted_data[lower] + fraction * (sorted_data[upper] - sorted_data[lower])

def _beta_pert_sample(rng: random.Random, low: float, mode: float, high: float) -> float:
    """
    Sample a Beta-PERT distribution.

    Unlike a normal approximation it never leaves [low, high] and keeps the right skew
    that real task durations have (small upside, long downside).
    """
    if high <= low:
        return mode
    alpha = 1 + 4 * (mode - low) / (high - low)
    beta = 1 + 4 * (high - mode) / (high - low)
    return low + rng.betavariate(alpha, beta) * (high - low)


class CyclicDependencyError(ValueError):
    """Raised when the dependency graph has a cycle, so no valid order exists."""

def _histogram(data: List[float], bins: int = 20) -> List[Dict]:
    """Compute histogram buckets."""
    if not data:
        return []
    min_v, max_v = min(data), max(data)
    if min_v == max_v:
        return [{"bucket_start": min_v, "count": len(data)}]
    
    bin_width = (max_v - min_v) / bins
    counts = [0] * bins
    for v in data:
        idx = int((v - min_v) / bin_width)
        idx = min(idx, bins - 1)
        counts[idx] += 1
    
    return [
        {"bucket_start": round(min_v + i * bin_width, 1), "count": counts[i]}
        for i in range(bins)
    ]


# ════════════════════════════════════════════════════════════════════
# PRIORITY SCORING ENGINE
# ════════════════════════════════════════════════════════════════════

def compute_priority_score(
    task: Dict,
    current_time: datetime,
    energy_profile: Dict[int, float],
    dependency_depth: int = 0,
) -> float:
    """
    Multi-factor priority score (0–100):
    
    score = (deadline_urgency * 0.40) 
           + (brain_energy_match * 0.25)
           + (dependency_weight * 0.20)
           + (duration_efficiency * 0.15)
    """
    score = 0.0

    # ── 1. Deadline Urgency (40%) ──
    deadline = task.get("deadline")
    if deadline:
        if isinstance(deadline, str):
            try:
                deadline = datetime.fromisoformat(deadline.replace("Z", "+00:00"))
            except ValueError:
                deadline = None
        
        if deadline:
            if deadline.tzinfo is not None and current_time.tzinfo is None:
                from datetime import timezone
                ct = current_time.replace(tzinfo=timezone.utc)
            else:
                ct = current_time
            
            hours_until_deadline = (deadline - ct).total_seconds() / 3600
            
            if hours_until_deadline <= 0:
                urgency = 100
            elif hours_until_deadline <= 2:
                urgency = 95
            elif hours_until_deadline <= 8:
                urgency = 85
            elif hours_until_deadline <= 24:
                urgency = 70
            elif hours_until_deadline <= 72:
                urgency = 50
            elif hours_until_deadline <= 168:
                urgency = 30
            else:
                urgency = max(5, 30 * math.exp(-0.01 * (hours_until_deadline - 168)))
            
            score += urgency * 0.40
        else:
            score += 25 * 0.40
    else:
        score += 25 * 0.40

    # ── 2. Brain-Energy Match (25%) ──
    brain_power = task.get("brain_power_required", 5)
    current_hour = current_time.hour
    current_energy = energy_profile.get(current_hour, 5.0)
    
    match_diff = abs(current_energy - brain_power)
    energy_match = max(0, 100 - (match_diff * 10))
    score += energy_match * 0.25

    # ── 3. Dependency Weight (20%) ──
    dep_score = min(100, dependency_depth * 25)
    score += dep_score * 0.20

    # ── 4. Duration Efficiency (15%) ──
    estimated_duration = task.get("estimated_duration", 60)
    if estimated_duration <= 15:
        duration_score = 90
    elif estimated_duration <= 30:
        duration_score = 70
    elif estimated_duration <= 60:
        duration_score = 50
    elif estimated_duration <= 120:
        duration_score = 30
    else:
        duration_score = 10
    
    score += duration_score * 0.15

    return round(min(100, score), 2)


# ════════════════════════════════════════════════════════════════════
# CRITICAL PATH METHOD (CPM)
# ════════════════════════════════════════════════════════════════════

class CriticalPathEngine:
    """CPM: Forward pass + Backward pass to find critical tasks."""

    def __init__(self, tasks: List[Dict], dependencies: List[Dict]):
        self.tasks = {str(t["id"]): t for t in tasks}
        self.dependencies = dependencies
        self.graph: Dict[str, List[str]] = defaultdict(list)
        self.reverse_graph: Dict[str, List[str]] = defaultdict(list)
        self._build_graph()

    def _build_graph(self):
        for dep in self.dependencies:
            pred = str(dep["depends_on_task_id"])
            succ = str(dep["task_id"])
            if pred not in self.tasks or succ not in self.tasks:
                continue  # e.g. the predecessor is already completed
            self.graph[pred].append(succ)
            self.reverse_graph[succ].append(pred)

    def _topological_sort(self) -> List[str]:
        """Kahn's algorithm."""
        in_degree = defaultdict(int)
        all_nodes = list(self.tasks)  # insertion order keeps results deterministic
        for task_id in all_nodes:
            in_degree[task_id] = len(self.reverse_graph[task_id])
        
        queue = deque([n for n in all_nodes if in_degree[n] == 0])
        order = []
        while queue:
            node = queue.popleft()
            order.append(node)
            for s in self.graph[node]:
                in_degree[s] -= 1
                if in_degree[s] == 0:
                    queue.append(s)
        if len(order) != len(self.tasks):
            stuck = sorted(set(self.tasks) - set(order))
            raise CyclicDependencyError(f"Dependency cycle involving tasks: {stuck}")
        return order

    def compute(self) -> Dict:
        topo_order = self._topological_sort()
        
        ES: Dict[str, float] = {}
        EF: Dict[str, float] = {}
        
        for tid in topo_order:
            task = self.tasks[tid]
            duration = task.get("estimated_duration", 60)
            preds = self.reverse_graph[tid]
            ES[tid] = max((EF.get(p, 0) for p in preds), default=0.0)
            EF[tid] = ES[tid] + duration
        
        total_duration = max(EF.values()) if EF else 0

        LF: Dict[str, float] = {}
        LS: Dict[str, float] = {}
        
        for tid in reversed(topo_order):
            task = self.tasks[tid]
            duration = task.get("estimated_duration", 60)
            succs = self.graph[tid]
            LF[tid] = min((LS.get(s, total_duration) for s in succs), default=total_duration)
            LS[tid] = LF[tid] - duration
        
        nodes = []
        critical_path = []
        
        for tid in topo_order:
            task = self.tasks[tid]
            slack = round(LS.get(tid, 0) - ES.get(tid, 0), 2)
            is_critical = abs(slack) < 0.01
            if is_critical:
                critical_path.append(tid)
            
            nodes.append({
                "task_id": tid,
                "title": task.get("title", ""),
                "estimated_duration": task.get("estimated_duration", 60),
                "earliest_start": round(ES.get(tid, 0), 2),
                "earliest_finish": round(EF.get(tid, 0), 2),
                "latest_start": round(LS.get(tid, 0), 2),
                "latest_finish": round(LF.get(tid, 0), 2),
                "slack": slack,
                "is_critical": is_critical,
            })
        
        bottleneck = None
        if critical_path:
            bottleneck = max(
                critical_path,
                key=lambda tid: self.tasks[tid].get("estimated_duration", 0)
            )
        
        return {
            "critical_path": critical_path,
            "nodes": nodes,
            "total_duration": round(total_duration, 2),
            "bottleneck_task_id": bottleneck,
        }


# ════════════════════════════════════════════════════════════════════
# MONTE CARLO SIMULATION ENGINE
# ════════════════════════════════════════════════════════════════════

class MonteCarloSimulator:
    """PERT-based Monte Carlo simulation for project completion."""

    def __init__(
        self,
        tasks: List[Dict],
        dependencies: List[Dict],
        time_logs: List[Dict],
        deadline: Optional[datetime] = None,
        num_iterations: int = 10000,
        seed: Optional[int] = None,
    ):
        self.tasks = tasks
        self.dependencies = dependencies
        self.time_logs = time_logs
        self.deadline = deadline
        self.num_iterations = num_iterations
        self._rng = random.Random(seed)
        self._variance_map = self._compute_variance_map()

    def _compute_variance_map(self) -> Dict[str, float]:
        variance_map = {}
        type_ratios: Dict[str, List[float]] = defaultdict(list)
        
        for task in self.tasks:
            tid = str(task["id"])
            est = task.get("estimated_duration", 60)
            actual = task.get("actual_duration")
            if actual and est > 0:
                ratio = actual / est
                ttype = task.get("task_type", "work")
                type_ratios[ttype].append(ratio)
                variance_map[tid] = abs(actual - est) / max(est, 1)
        
        type_std = {}
        for ttype, ratios in type_ratios.items():
            type_std[ttype] = _stdev(ratios) if len(ratios) >= 2 else 0.2
        
        for task in self.tasks:
            tid = str(task["id"])
            if tid not in variance_map:
                ttype = task.get("task_type", "work")
                variance_map[tid] = type_std.get(ttype, 0.2)
        
        return variance_map

    def _sample_duration(self, task: Dict) -> float:
        tid = str(task["id"])
        mean = task.get("estimated_duration", 60)
        std_factor = self._variance_map.get(tid, 0.2)
        
        optimistic = mean * 0.7
        pessimistic = mean * (1 + max(std_factor, 0.01) * 2)
        return max(1.0, _beta_pert_sample(self._rng, optimistic, mean, pessimistic))

    def _simulate_once(self, cpm: CriticalPathEngine, topo_order: List[str]) -> Tuple[float, List[str]]:
        """Return the project duration and one critical path for a sampled scenario."""
        finish: Dict[str, float] = {}
        driver: Dict[str, Optional[str]] = {}

        for tid in topo_order:
            preds = cpm.reverse_graph[tid]
            driver[tid] = max(preds, key=finish.__getitem__) if preds else None
            start = finish[driver[tid]] if driver[tid] is not None else 0.0
            finish[tid] = start + self._sample_duration(cpm.tasks[tid])

        if not finish:
            return 0.0, []

        node: Optional[str] = max(finish, key=finish.__getitem__)
        total, path = finish[node], []
        while node is not None:
            path.append(node)
            node = driver[node]
        return total, path

    def run(self, start_time: Optional[datetime] = None) -> Dict:
        if start_time is None:
            start_time = datetime.utcnow()
        
        cpm = CriticalPathEngine(self.tasks, self.dependencies)
        
        topo_order = cpm._topological_sort()

        completion_times = []
        times_critical: Dict[str, int] = defaultdict(int)
        for _ in range(self.num_iterations):
            total, path = self._simulate_once(cpm, topo_order)
            completion_times.append(total)
            for tid in path:
                times_critical[tid] += 1
        
        p10 = _percentile(completion_times, 10)
        p50 = _percentile(completion_times, 50)
        p90 = _percentile(completion_times, 90)
        mean = _mean(completion_times)
        std_dev = _stdev(completion_times)
        
        def mins_to_dt(mins: float) -> str:
            return (start_time + timedelta(minutes=mins)).isoformat()
        
        success_prob = 1.0
        if self.deadline:
            if self.deadline.tzinfo is not None and start_time.tzinfo is None:
                from datetime import timezone
                start_aware = start_time.replace(tzinfo=timezone.utc)
            else:
                start_aware = start_time
            
            deadline_minutes = (self.deadline - start_aware).total_seconds() / 60
            success_count = sum(1 for t in completion_times if t <= deadline_minutes)
            success_prob = success_count / self.num_iterations
        
        if success_prob >= 0.85:
            risk_level = "low"
        elif success_prob >= 0.65:
            risk_level = "medium"
        elif success_prob >= 0.40:
            risk_level = "high"
        else:
            risk_level = "critical"
        
        task_variances = [
            {
                "task_id": str(t["id"]),
                "title": t.get("title", ""),
                "estimated_duration": t.get("estimated_duration", 60),
                "risk_contribution": round(self._variance_map.get(str(t["id"]), 0.2) * 100, 1),
                "criticality_index": round(times_critical[str(t["id"])] / self.num_iterations, 4),
            }
            for t in self.tasks
        ]
        task_variances.sort(key=lambda x: (x["criticality_index"], x["risk_contribution"]), reverse=True)
        
        return {
            "success_probability": round(success_prob, 4),
            "risk_level": risk_level,
            "mean_completion_minutes": round(mean, 1),
            "std_dev_minutes": round(std_dev, 1),
            "p10_minutes": round(p10, 1),
            "p50_minutes": round(p50, 1),
            "p90_minutes": round(p90, 1),
            "expected_completion": mins_to_dt(mean),
            "p10_completion": mins_to_dt(p10),
            "p50_completion": mins_to_dt(p50),
            "p90_completion": mins_to_dt(p90),
            "task_risk_contributions": task_variances[:10],
            "histogram": _histogram(completion_times),
            "num_iterations": self.num_iterations,
        }


# ════════════════════════════════════════════════════════════════════
# SCHEDULING OPTIMIZER
# ════════════════════════════════════════════════════════════════════

class SchedulingOptimizer:
    """Energy-aware task scheduler respecting DAG constraints."""

    def __init__(
        self,
        tasks: List[Dict],
        dependencies: List[Dict],
        energy_profile: Dict[int, float],
        work_start_hour: int = 9,
        work_end_hour: int = 18,
    ):
        self.tasks = {str(t["id"]): t for t in tasks}
        self.dependencies = dependencies
        self.energy_profile = energy_profile
        self.work_start = work_start_hour
        self.work_end = work_end_hour
        self.cpm = CriticalPathEngine(tasks, dependencies)

    def _get_next_work_slot(self, current_dt: datetime, needed_minutes: float) -> Tuple[datetime, datetime]:
        dt = current_dt.replace(second=0, microsecond=0)
        
        if dt.hour < self.work_start:
            dt = dt.replace(hour=self.work_start, minute=0)
        
        if dt.hour >= self.work_end:
            dt = (dt + timedelta(days=1)).replace(hour=self.work_start, minute=0)
        
        end_of_workday = dt.replace(hour=self.work_end, minute=0)
        remaining = (end_of_workday - dt).total_seconds() / 60
        
        if remaining < needed_minutes:
            dt = (dt + timedelta(days=1)).replace(hour=self.work_start, minute=0)
        
        end_dt = dt + timedelta(minutes=needed_minutes)
        return dt, end_dt

    def _energy_match_score(self, hour: int, brain_power: int) -> float:
        energy = self.energy_profile.get(hour, 5.0)
        diff = abs(energy - brain_power)
        return max(0, 100 - diff * 10)

    def optimize(self, start_dt: Optional[datetime] = None) -> Dict:
        if start_dt is None:
            start_dt = datetime.utcnow()
        
        topo_order = self.cpm._topological_sort()
        current_time = datetime.utcnow()
        
        scored_tasks = []
        for tid in topo_order:
            task = self.tasks.get(tid)
            if not task:
                continue
            if task.get("status") in ("completed", "cancelled"):
                continue
            
            dep_depth = len(self.cpm.graph.get(tid, []))
            score = compute_priority_score(
                task=task,
                current_time=current_time,
                energy_profile=self.energy_profile,
                dependency_depth=dep_depth,
            )
            scored_tasks.append((tid, score))
        
        task_end_times: Dict[str, datetime] = {}
        scheduled_list = []
        optimization_scores = []
        current_slot = start_dt
        
        for tid, priority_score in scored_tasks:
            task = self.tasks[tid]
            duration = task.get("estimated_duration", 60)
            brain_power = task.get("brain_power_required", 5)
            
            preds = self.cpm.reverse_graph.get(tid, [])
            earliest_start = start_dt
            for pred_id in preds:
                if pred_id in task_end_times:
                    pred_end = task_end_times[pred_id]
                    if pred_end > earliest_start:
                        earliest_start = pred_end
            
            best_start, best_end = self._get_next_work_slot(
                max(current_slot, earliest_start), duration
            )
            
            energy_match = self._energy_match_score(best_start.hour, brain_power)
            optimization_scores.append(energy_match)
            task_end_times[tid] = best_end
            
            scheduled_list.append({
                "task_id": tid,
                "title": task.get("title", ""),
                "scheduled_start": best_start.isoformat(),
                "scheduled_end": best_end.isoformat(),
                "priority_score": round(priority_score, 2),
                "energy_match_score": round(energy_match, 2),
                "color": task.get("color", "#6366f1"),
                "status": task.get("status", "pending"),
            })
        
        avg_opt = _mean(optimization_scores) if optimization_scores else 0.0
        
        return {
            "scheduled_tasks": scheduled_list,
            "unscheduled_tasks": [],
            "optimization_score": round(avg_opt, 2),
            "generated_at": datetime.utcnow().isoformat(),
        }


# ════════════════════════════════════════════════════════════════════
# ANALYTICS ENGINE
# ════════════════════════════════════════════════════════════════════

class AnalyticsEngine:
    """Time variance analysis and productivity insights."""

    def __init__(self, tasks: List[Dict], time_logs: List[Dict]):
        self.tasks = tasks
        self.time_logs = time_logs

    def compute(self) -> Dict:
        total = len(self.tasks)
        completed = [t for t in self.tasks if t.get("status") == "completed"]
        completion_rate = len(completed) / total if total > 0 else 0

        task_details = []
        variances = []
        time_savings = 0.0
        by_type: Dict[str, Dict] = defaultdict(lambda: {
            "count": 0, "completed": 0, "total_estimated": 0.0, "total_actual": 0.0, "variances": []
        })

        for task in self.tasks:
            est = task.get("estimated_duration", 0)
            actual = task.get("actual_duration")
            ttype = task.get("task_type", "work")
            
            by_type[ttype]["count"] += 1
            by_type[ttype]["total_estimated"] += est
            
            variance = variance_pct = on_time = None
            if actual is not None and est > 0:
                variance = actual - est
                variance_pct = (variance / est) * 100
                variances.append(variance_pct)
                by_type[ttype]["completed"] += 1
                by_type[ttype]["total_actual"] += actual
                by_type[ttype]["variances"].append(variance_pct)
                if variance < 0:
                    time_savings += abs(variance)
                on_time = abs(variance_pct) <= 10
            
            task_details.append({
                "task_id": str(task["id"]),
                "title": task.get("title", ""),
                "task_type": ttype,
                "estimated_duration": est,
                "actual_duration": actual,
                "variance": round(variance, 2) if variance is not None else None,
                "variance_percentage": round(variance_pct, 2) if variance_pct is not None else None,
                "on_time": on_time,
            })

        avg_variance = _mean(variances) if variances else None
        
        by_type_simple = {}
        for ttype, data in by_type.items():
            v = data["variances"]
            by_type_simple[ttype] = {
                "count": data["count"],
                "completed": data["completed"],
                "avg_variance_pct": round(_mean(v), 2) if v else None,
                "total_estimated_hours": round(data["total_estimated"] / 60, 2),
                "total_actual_hours": round(data["total_actual"] / 60, 2),
            }

        return {
            "total_tasks": total,
            "completed_tasks": len(completed),
            "completion_rate": round(completion_rate, 4),
            "avg_variance_percentage": round(avg_variance, 2) if avg_variance is not None else None,
            "by_task_type": by_type_simple,
            "task_details": task_details,
            "time_savings_minutes": round(time_savings, 2),
        }
