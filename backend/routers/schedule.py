"""
Schedule router - Optimized schedule generation
"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'ai-engine'))

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import datetime
import uuid

from database import get_db
from models import Task, TaskDependency, EnergyProfile, User
from schemas import ScheduleRequest, ScheduleResponse
from config import settings
from engine import SchedulingOptimizer

router = APIRouter()
DEFAULT_USER_ID = settings.DEFAULT_USER_ID


@router.post("/generate", response_model=ScheduleResponse)
async def generate_schedule(request: ScheduleRequest, db: AsyncSession = Depends(get_db)):
    """Generate an optimized schedule for all pending tasks."""
    
    # Fetch user for work hours
    user = await db.get(User, DEFAULT_USER_ID)
    work_start = user.work_start_hour if user else 9
    work_end = user.work_end_hour if user else 18
    
    # Fetch pending tasks
    tasks_result = await db.execute(
        select(Task).where(
            Task.user_id == DEFAULT_USER_ID,
            Task.status.in_(["pending", "in_progress"])
        )
    )
    tasks = tasks_result.scalars().all()
    
    # Fetch dependencies
    deps_result = await db.execute(select(TaskDependency))
    deps = deps_result.scalars().all()
    
    # Fetch energy profile
    energy_result = await db.execute(
        select(EnergyProfile).where(EnergyProfile.user_id == DEFAULT_USER_ID)
    )
    energy_profiles = energy_result.scalars().all()
    energy_map = {p.hour_of_day: p.avg_energy for p in energy_profiles}
    
    # Fill missing hours with default 5.0
    for h in range(24):
        if h not in energy_map:
            energy_map[h] = 5.0
    
    tasks_list = [
        {
            "id": str(t.id),
            "title": t.title,
            "estimated_duration": t.estimated_duration,
            "brain_power_required": t.brain_power_required,
            "deadline": t.deadline,
            "task_type": t.task_type,
            "status": t.status,
            "color": t.color or "#6366f1",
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
    
    start_dt = request.start_date or datetime.utcnow()
    
    optimizer = SchedulingOptimizer(
        tasks=tasks_list,
        dependencies=deps_list,
        energy_profile=energy_map,
        work_start_hour=work_start,
        work_end_hour=work_end,
    )
    
    result = optimizer.optimize(start_dt=start_dt)
    
    # Persist scheduled times back to DB
    for scheduled in result["scheduled_tasks"]:
        task = await db.get(Task, scheduled["task_id"])
        if task:
            from datetime import timezone
            task.scheduled_start = datetime.fromisoformat(scheduled["scheduled_start"])
            task.scheduled_end = datetime.fromisoformat(scheduled["scheduled_end"])
            task.priority_score = scheduled["priority_score"]
    
    await db.commit()
    
    return result


@router.get("/current", response_model=ScheduleResponse)
async def get_current_schedule(db: AsyncSession = Depends(get_db)):
    """Get the currently scheduled tasks."""
    tasks_result = await db.execute(
        select(Task).where(
            Task.user_id == DEFAULT_USER_ID,
            Task.scheduled_start != None,
            Task.status.in_(["pending", "in_progress"])
        ).order_by(Task.scheduled_start)
    )
    tasks = tasks_result.scalars().all()
    
    scheduled = [
        {
            "task_id": str(t.id),
            "title": t.title,
            "scheduled_start": t.scheduled_start.isoformat() if t.scheduled_start else None,
            "scheduled_end": t.scheduled_end.isoformat() if t.scheduled_end else None,
            "priority_score": t.priority_score or 0,
            "energy_match_score": 0,
            "color": t.color or "#6366f1",
            "status": t.status,
        }
        for t in tasks
    ]
    
    return {
        "scheduled_tasks": scheduled,
        "unscheduled_tasks": [],
        "optimization_score": 0,
        "generated_at": datetime.utcnow().isoformat(),
    }
