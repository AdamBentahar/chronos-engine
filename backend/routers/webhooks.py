"""
Webhooks router - Focus mode triggers and automation
"""
import logging
from fastapi import APIRouter, Depends, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import datetime

from database import get_db
from models import WebhookEvent, Task
from schemas import WebhookPayload, FocusModePayload
from config import settings

router = APIRouter()
logger = logging.getLogger(__name__)
DEFAULT_USER_ID = settings.DEFAULT_USER_ID


async def _log_webhook_event(db: AsyncSession, event_type: str, payload: dict):
    """Store webhook event in database."""
    event = WebhookEvent(
        event_type=event_type,
        payload=payload,
        triggered_at=datetime.utcnow(),
        processed=True,
        response_status=200,
    )
    db.add(event)
    await db.commit()


@router.post("/focus-mode")
async def trigger_focus_mode(
    payload: FocusModePayload,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    """
    Focus mode webhook trigger.
    Simulates:
    - Blocking distracting sites (mocked)
    - Setting DND status
    - Logging focus session
    """
    logger.info(f"🎯 Focus mode triggered: {payload.mode} for {payload.duration_minutes} min")
    
    # Determine task context
    task_context = None
    if payload.task_id:
        task = await db.get(Task, payload.task_id)
        if task:
            task_context = {
                "task_id": str(task.id),
                "title": task.title,
                "brain_power": task.brain_power_required,
            }
    
    # Simulate automation actions
    actions_triggered = []
    
    if payload.mode == "pomodoro":
        actions_triggered = [
            "✅ Pomodoro timer started (25 min work, 5 min break)",
            "🔕 Notifications silenced",
            "📱 Focus mode active on connected devices",
        ]
    elif payload.mode == "deep_work":
        actions_triggered = [
            "✅ Deep work session started",
            "🚫 Distracting apps blocked",
            "📧 Email auto-responder activated",
            "🔕 All notifications paused",
        ]
    elif payload.mode == "flow":
        actions_triggered = [
            "✅ Flow state session started",
            "🎵 Focus music playlist started",
            "🌊 Ambient environment optimized",
            "⏱️ Extended focus block scheduled",
        ]
    
    event_payload = {
        "mode": payload.mode,
        "duration_minutes": payload.duration_minutes,
        "task_context": task_context,
        "actions": actions_triggered,
        "triggered_at": datetime.utcnow().isoformat(),
    }
    
    background_tasks.add_task(
        _log_webhook_event, db, f"focus_mode_{payload.mode}", event_payload
    )
    
    return {
        "status": "triggered",
        "mode": payload.mode,
        "duration_minutes": payload.duration_minutes,
        "actions_triggered": actions_triggered,
        "task_context": task_context,
        "session_id": f"focus_{datetime.utcnow().strftime('%Y%m%d%H%M%S')}",
    }


@router.post("/task-complete")
async def task_complete_webhook(
    payload: WebhookPayload,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    """Webhook for when a task is completed - triggers downstream automations."""
    task_id = payload.data.get("task_id")
    
    actions = [
        f"✅ Task marked complete",
        "📊 Analytics updated",
        "🔄 Schedule regenerated",
        "🎯 Next recommended task computed",
    ]
    
    background_tasks.add_task(
        _log_webhook_event, db, "task_complete", payload.model_dump()
    )
    
    return {
        "status": "processed",
        "event_type": payload.event_type,
        "actions": actions,
    }


@router.post("/schedule-update")
async def schedule_update_webhook(
    payload: WebhookPayload,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
):
    """Webhook triggered when schedule is regenerated."""
    background_tasks.add_task(
        _log_webhook_event, db, "schedule_update", payload.model_dump()
    )
    return {"status": "processed", "event_type": "schedule_update"}


@router.get("/events")
async def get_webhook_events(limit: int = 20, db: AsyncSession = Depends(get_db)):
    """Get recent webhook events."""
    result = await db.execute(
        select(WebhookEvent)
        .order_by(WebhookEvent.triggered_at.desc())
        .limit(limit)
    )
    events = result.scalars().all()
    return [
        {
            "id": str(e.id),
            "event_type": e.event_type,
            "payload": e.payload,
            "triggered_at": e.triggered_at.isoformat() if e.triggered_at else None,
            "processed": e.processed,
        }
        for e in events
    ]
