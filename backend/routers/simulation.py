"""
Simulation router - Monte Carlo simulation endpoint
"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'ai-engine'))

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
from datetime import datetime
import uuid

from database import get_db
from models import Task, TaskDependency, TimeLog, SimulationResult
from schemas import SimulationRequest, SimulationResultResponse
from config import settings
from engine import MonteCarloSimulator

router = APIRouter()
DEFAULT_USER_ID = settings.DEFAULT_USER_ID


@router.post("/run", response_model=SimulationResultResponse, status_code=201)
async def run_simulation(request: SimulationRequest, db: AsyncSession = Depends(get_db)):
    """Run Monte Carlo simulation on pending tasks."""
    
    # Fetch tasks
    task_query = select(Task).where(
        Task.user_id == DEFAULT_USER_ID,
        Task.status.in_(["pending", "in_progress"])
    )
    if request.task_ids:
        task_query = task_query.where(Task.id.in_([str(tid) for tid in request.task_ids]))
    
    tasks_result = await db.execute(task_query)
    tasks = tasks_result.scalars().all()
    
    if not tasks:
        raise HTTPException(status_code=400, detail="No pending tasks found to simulate")
    
    # Fetch dependencies
    task_ids = [str(t.id) for t in tasks]
    deps_result = await db.execute(
        select(TaskDependency).where(TaskDependency.task_id.in_(task_ids))
    )
    deps = deps_result.scalars().all()
    
    # Fetch time logs for variance computation
    logs_result = await db.execute(
        select(TimeLog).where(TimeLog.user_id == DEFAULT_USER_ID)
    )
    time_logs = logs_result.scalars().all()
    
    # Find earliest deadline
    deadlines = [t.deadline for t in tasks if t.deadline]
    earliest_deadline = min(deadlines) if deadlines else None
    
    # Prepare data for engine
    tasks_list = [
        {
            "id": str(t.id),
            "title": t.title,
            "estimated_duration": t.estimated_duration,
            "actual_duration": t.actual_duration,
            "task_type": t.task_type,
        }
        for t in tasks
    ]
    
    deps_list = [
        {
            "task_id": str(d.task_id),
            "depends_on_task_id": str(d.depends_on_task_id),
        }
        for d in deps
    ]
    
    logs_list = [
        {
            "task_id": str(l.task_id),
            "duration_minutes": l.duration_minutes,
        }
        for l in time_logs if l.duration_minutes
    ]
    
    # Run simulation
    simulator = MonteCarloSimulator(
        tasks=tasks_list,
        dependencies=deps_list,
        time_logs=logs_list,
        deadline=earliest_deadline,
        num_iterations=request.num_iterations,
    )
    
    sim_result = simulator.run(start_time=datetime.utcnow())
    
    # Parse datetime strings back to datetime objects
    def parse_dt(s):
        if s:
            try:
                return datetime.fromisoformat(s)
            except:
                return None
        return None
    
    # Store simulation result
    db_result = SimulationResult(
        user_id=DEFAULT_USER_ID,
        num_iterations=request.num_iterations,
        tasks_included=[str(t.id) for t in tasks],
        success_probability=sim_result["success_probability"],
        risk_level=sim_result["risk_level"],
        expected_completion=parse_dt(sim_result.get("expected_completion")),
        p10_completion=parse_dt(sim_result.get("p10_completion")),
        p50_completion=parse_dt(sim_result.get("p50_completion")),
        p90_completion=parse_dt(sim_result.get("p90_completion")),
        simulation_data=sim_result,
    )
    
    db.add(db_result)
    await db.commit()
    await db.refresh(db_result)
    return db_result


@router.get("/history", response_model=List[SimulationResultResponse])
async def get_simulation_history(
    limit: int = 10,
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(SimulationResult)
        .where(SimulationResult.user_id == DEFAULT_USER_ID)
        .order_by(SimulationResult.created_at.desc())
        .limit(limit)
    )
    return result.scalars().all()


@router.get("/latest", response_model=SimulationResultResponse)
async def get_latest_simulation(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(SimulationResult)
        .where(SimulationResult.user_id == DEFAULT_USER_ID)
        .order_by(SimulationResult.created_at.desc())
        .limit(1)
    )
    sim = result.scalar_one_or_none()
    if not sim:
        raise HTTPException(status_code=404, detail="No simulations run yet")
    return sim
