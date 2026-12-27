# Chronos Engine

Project planning with two classic industrial engineering tools, the **critical path method** and **Monte Carlo simulation**. It answers the question a Gantt chart avoids: *how likely are we to finish on time, and which task decides it?*

[![tests](https://github.com/AdamBentahar/chronos-engine/actions/workflows/tests.yml/badge.svg)](https://github.com/AdamBentahar/chronos-engine/actions/workflows/tests.yml)

![Critical path view](docs/images/critical-path.png)

## Try it in ten seconds

The engine is pure Python with no dependencies. This example plans a garment order (illustrative durations):

```bash
python examples/garment_order.py
```

```text
Planned duration (CPM)   94 h
Simulated P50 / P90      96 h / 105 h
Chance to finish in 100 h 73%  (risk: medium)

step             hours  slack  time on the critical path
Pattern              6    30h                       0%
Fabric supply       40     0h  ███████████████████  96%
Trims supply        36    12h  █                    4%
Cutting              8     0h  ███████████████████  96%
Sewing              30     0h  ████████████████████ 100%
...
```

The plan says 94 hours, so a 100-hour deadline looks safe. The simulation gives it a 73% chance. It also shows where to act: securing the fabric matters far more than speeding up the pattern.

## How it works

1. **Critical path:** a forward and a backward pass over the task graph give each task its slack. Dependency cycles are rejected.
2. **Monte Carlo:** each run draws every duration from a Beta-PERT distribution. It stays within its bounds and is skewed towards delays, as real tasks are.
3. **Criticality index:** the share of runs in which a task was on the critical path. A task can have slack in the plan and still cause the delay in some runs.
4. **Scheduling:** tasks are placed in working hours in dependency order.

![Monte Carlo view](docs/images/monte-carlo.png)

## Full application

FastAPI, PostgreSQL and a Next.js interface:

```bash
docker compose up --build        # interface on :3000, API docs on :8000/docs
pip install asyncpg && python database/seed.py     # optional demo data
```

| Folder | Role |
|---|---|
| `ai-engine/` | The algorithms, no dependencies |
| `backend/` | REST API |
| `frontend/` | Web interface |
| `tests/` | Checks against hand-calculated results |

## Limits

- Resources are not limited: two tasks can run in parallel even if one machine is needed for both.
- Durations are sampled independently, while real delays often come together.
- It is a single-user prototype without login.

---
Built by [Adam Bentahar](https://github.com/AdamBentahar), industrial engineering student at ESITH.
