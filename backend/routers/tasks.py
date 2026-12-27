"""
Tasks router - Full CRUD + dependency management + critical path
"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'ai-engine'))

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from typing import List, Optional
from datetime import datetime
import uuid

from database import get_db
from models import Task, TaskDependency, EnergyProfile
from schemas import (
    TaskCreate, TaskUpdate, TaskResponse, TaskWithDependencies,
    DependencyCreate, DependencyResponse, CriticalPathResponse
)
from config import settings
from engine import CriticalPathEngine, compute_priority_score

router = APIRouter()

DEFAULT_USER_ID = settings.DEFAULT_USER_ID


async def _get_energy_profile(db: AsyncSession, user_id: str) -> dict:
    result = await db.execute(
        select(EnergyProfile).where(EnergyProfile.user_id == user_id)
    )
    profiles = result.scalars().all()
    return {p.hour_of_day: p.avg_energy for p in profiles}


@router.get("/", response_model=List[TaskResponse])
async def list_tasks(
    status: Optional[str] = None,
    task_type: Optional[str] = None,
    db: AsyncSession = Depends(get_db)
):
    query = select(Task).where(Task.user_id == DEFAULT_USER_ID)
    if status:
        query = query.where(Task.status == status)
    if task_type:
        query = query.where(Task.task_type == task_type)
    query = query.order_by(Task.priority_score.desc(), Task.created_at.desc())
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{task_id}", response_model=TaskWithDependencies)
async def get_task(task_id: str, db: AsyncSession = Depends(get_db)):
    task = await db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    
    # Get dependencies
    deps_result = await db.execute(
        select(TaskDependency).where(TaskDependency.task_id == task_id)
    )
    depeds_on = [str(d.depends_on_task_id) for d in deps_result.scalars().all()]
    
    # Get dependents
    dep_result = await db.execute(
        select(TaskDependency).where(TaskDependency.depends_on_task_id == task_id)
    )
    dependents = [str(d.task_id) for d in dep_result.scalars().all()]
    
    task_data = TaskWithDependencies.model_validate(task)
    task_data.dependencies = depeds_on
    task_data.dependents = dependents
    return task_data


@router.post("/", response_model=TaskResponse, status_code=201)
async def create_task(data: TaskCreate, db: AsyncSession = Depends(get_db)):
    task_data = data.model_dump(exclude={"user_id"})
    task = Task(user_id=DEFAULT_USER_ID, **task_data)
    
    # Compute initial priority score
    energy_profile = await _get_energy_profile(db, DEFAULT_USER_ID)
    task.priority_score = compute_priority_score(
        task=task_data,
        current_time=datetime.utcnow(),
        energy_profile=energy_profile,
    )
    
    db.add(task)
    await db.commit()
    await db.refresh(task)
    return task


@router.patch("/{task_id}", response_model=TaskResponse)
async def update_task(task_id: str, data: TaskUpdate, db: AsyncSession = Depends(get_db)):
    task = await db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(task, field, value)
    
    # Recompute priority score
    energy_profile = await _get_energy_profile(db, str(task.user_id))
    task_dict = {
        "id": str(task.id),
        "estimated_duration": task.estimated_duration,
        "brain_power_required": task.brain_power_required,
        "deadline": task.deadline,
        "task_type": task.task_type,
    }
    task.priority_score = compute_priority_score(
        task=task_dict,
        current_time=datetime.utcnow(),
        energy_profile=energy_profile,
    )
    
    await db.commit()
    await db.refresh(task)
    return task


@router.delete("/{task_id}", status_code=204)
async def delete_task(task_id: str, db: AsyncSession = Depends(get_db)):
    task = await db.get(Task, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    await db.delete(task)
    await db.commit()


# ─── Dependency Management ───────────────────────────────

@router.get("/{task_id}/dependencies", response_model=List[DependencyResponse])
async def get_task_dependencies(task_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(TaskDependency).where(TaskDependency.task_id == task_id)
    )
    return result.scalars().all()


@router.post("/dependencies", response_model=DependencyResponse, status_code=201)
async def add_dependency(data: DependencyCreate, db: AsyncSession = Depends(get_db)):
    # Check for cycles first
    all_tasks_result = await db.execute(
        select(Task).where(Task.user_id == DEFAULT_USER_ID)
    )
    all_tasks = [{"id": str(t.id)} for t in all_tasks_result.scalars().all()]
    
    all_deps_result = await db.execute(select(TaskDependency))
    existing_deps = [
        {"task_id": str(d.task_id), "depends_on_task_id": str(d.depends_on_task_id)}
        for d in all_deps_result.scalars().all()
    ]
    
    # Add the new one temporarily to check for cycle
    existing_deps.append({
        "task_id": str(data.task_id),
        "depends_on_task_id": str(data.depends_on_task_id)
    })
    
    cpm = CriticalPathEngine(all_tasks, existing_deps)
    try:
        cpm._topological_sort()
    except Exception:
        raise HTTPException(status_code=400, detail="This dependency would create a cycle")
    
    dep = TaskDependency(
        task_id=data.task_id,
        depends_on_task_id=data.depends_on_task_id,
        dependency_type=data.dependency_type,
        lag_minutes=data.lag_minutes,
    )
    db.add(dep)
    await db.commit()
    await db.refresh(dep)
    return dep


@router.delete("/dependencies/{dependency_id}", status_code=204)
async def remove_dependency(dependency_id: str, db: AsyncSession = Depends(get_db)):
    dep = await db.get(TaskDependency, dependency_id)
    if not dep:
        raise HTTPException(status_code=404, detail="Dependency not found")
    await db.delete(dep)
    await db.commit()


# ─── Critical Path Analysis ───────────────────────────────

@router.get("/critical-path/compute", response_model=CriticalPathResponse)
async def compute_critical_path(db: AsyncSession = Depends(get_db)):
    """Run CPM on all pending tasks and return critical path analysis."""
    tasks_result = await db.execute(
        select(Task).where(
            Task.user_id == DEFAULT_USER_ID,
            Task.status.in_(["pending", "in_progress"])
        )
    )
    tasks = tasks_result.scalars().all()
    
    deps_result = await db.execute(select(TaskDependency))
    deps = deps_result.scalars().all()
    
    tasks_list = [
        {
            "id": str(t.id),
            "title": t.title,
            "estimated_duration": t.estimated_duration,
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
    
    cpm = CriticalPathEngine(tasks_list, deps_list)
    result = cpm.compute()
    return result
