"""
Analytics router - Time variance analysis and insights
"""
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', 'ai-engine'))

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from datetime import datetime

from database import get_db
from models import Task, TimeLog
from schemas import AnalyticsResponse
from config import settings
from engine import AnalyticsEngine

router = APIRouter()
DEFAULT_USER_ID = settings.DEFAULT_USER_ID


@router.get("/", response_model=AnalyticsResponse)
async def get_analytics(db: AsyncSession = Depends(get_db)):
    """Get full analytics report for the user."""
    
    tasks_result = await db.execute(
        select(Task).where(Task.user_id == DEFAULT_USER_ID)
    )
    tasks = tasks_result.scalars().all()
    
    logs_result = await db.execute(
        select(TimeLog).where(TimeLog.user_id == DEFAULT_USER_ID)
    )
    time_logs = logs_result.scalars().all()
    
    tasks_list = [
        {
            "id": str(t.id),
            "title": t.title,
            "task_type": t.task_type,
            "estimated_duration": t.estimated_duration,
            "actual_duration": t.actual_duration,
            "status": t.status,
        }
        for t in tasks
    ]
    
    logs_list = [
        {
            "task_id": str(l.task_id),
            "duration_minutes": l.duration_minutes,
        }
        for l in time_logs
    ]
    
    engine = AnalyticsEngine(tasks=tasks_list, time_logs=logs_list)
    return engine.compute()


@router.get("/summary")
async def get_summary(db: AsyncSession = Depends(get_db)):
    """Quick summary stats for dashboard."""
    total_result = await db.execute(
        select(func.count(Task.id)).where(Task.user_id == DEFAULT_USER_ID)
    )
    total = total_result.scalar() or 0
    
    completed_result = await db.execute(
        select(func.count(Task.id)).where(
            Task.user_id == DEFAULT_USER_ID, Task.status == "completed"
        )
    )
    completed = completed_result.scalar() or 0
    
    pending_result = await db.execute(
        select(func.count(Task.id)).where(
            Task.user_id == DEFAULT_USER_ID, Task.status == "pending"
        )
    )
    pending = pending_result.scalar() or 0
    
    in_progress_result = await db.execute(
        select(func.count(Task.id)).where(
            Task.user_id == DEFAULT_USER_ID, Task.status == "in_progress"
        )
    )
    in_progress = in_progress_result.scalar() or 0
    
    # Total estimated hours
    est_result = await db.execute(
        select(func.sum(Task.estimated_duration)).where(
            Task.user_id == DEFAULT_USER_ID,
            Task.status.in_(["pending", "in_progress"])
        )
    )
    total_est_minutes = est_result.scalar() or 0
    
    return {
        "total_tasks": total,
        "completed": completed,
        "pending": pending,
        "in_progress": in_progress,
        "completion_rate": round(completed / total, 4) if total > 0 else 0,
        "total_pending_hours": round(total_est_minutes / 60, 1),
    }
