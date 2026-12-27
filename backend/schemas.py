"""
Pydantic schemas for request/response validation
"""
from pydantic import BaseModel, Field, EmailStr
from typing import Optional, List, Dict, Any
from datetime import datetime
import uuid


# ─────────────────────────── User Schemas ───────────────────────────

class UserBase(BaseModel):
    email: str
    name: str
    chronotype: str = "intermediate"
    timezone: str = "UTC"
    work_start_hour: int = Field(default=9, ge=0, le=23)
    work_end_hour: int = Field(default=18, ge=0, le=23)

class UserCreate(UserBase):
    pass

class UserUpdate(BaseModel):
    name: Optional[str] = None
    chronotype: Optional[str] = None
    timezone: Optional[str] = None
    work_start_hour: Optional[int] = None
    work_end_hour: Optional[int] = None

class UserResponse(UserBase):
    id: uuid.UUID
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ─────────────────────────── Task Schemas ───────────────────────────

class TaskBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    description: Optional[str] = None
    estimated_duration: float = Field(..., gt=0, description="Duration in minutes")
    brain_power_required: int = Field(..., ge=1, le=10)
    deadline: Optional[datetime] = None
    task_type: str = "work"
    color: str = "#6366f1"
    tags: Optional[List[str]] = None

class TaskCreate(TaskBase):
    user_id: Optional[str] = None

class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    estimated_duration: Optional[float] = None
    actual_duration: Optional[float] = None
    brain_power_required: Optional[int] = None
    deadline: Optional[datetime] = None
    task_type: Optional[str] = None
    status: Optional[str] = None
    color: Optional[str] = None
    tags: Optional[List[str]] = None
    scheduled_start: Optional[datetime] = None
    scheduled_end: Optional[datetime] = None

class TaskResponse(TaskBase):
    id: uuid.UUID
    user_id: uuid.UUID
    actual_duration: Optional[float] = None
    status: str
    priority_score: float
    scheduled_start: Optional[datetime] = None
    scheduled_end: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class TaskWithDependencies(TaskResponse):
    dependencies: List[uuid.UUID] = []
    dependents: List[uuid.UUID] = []


# ─────────────────────────── Dependency Schemas ───────────────────────────

class DependencyCreate(BaseModel):
    task_id: uuid.UUID
    depends_on_task_id: uuid.UUID
    dependency_type: str = "finish_to_start"
    lag_minutes: int = 0

class DependencyResponse(DependencyCreate):
    id: uuid.UUID
    created_at: datetime

    class Config:
        from_attributes = True


# ─────────────────────────── Energy Schemas ───────────────────────────

class EnergyLogCreate(BaseModel):
    log_date: datetime
    hour_of_day: int = Field(..., ge=0, le=23)
    energy_level: float = Field(..., ge=0, le=10)
    focus_level: Optional[float] = Field(None, ge=0, le=10)
    mood_score: Optional[float] = Field(None, ge=0, le=10)
    notes: Optional[str] = None

class EnergyLogResponse(EnergyLogCreate):
    id: uuid.UUID
    user_id: uuid.UUID
    created_at: datetime

    class Config:
        from_attributes = True

class EnergyProfilePoint(BaseModel):
    hour_of_day: int
    avg_energy: float
    avg_focus: float
    sample_count: int

class EnergyProfileResponse(BaseModel):
    user_id: uuid.UUID
    profile: List[EnergyProfilePoint]


# ─────────────────────────── Time Log Schemas ───────────────────────────

class TimeLogCreate(BaseModel):
    task_id: uuid.UUID
    started_at: datetime
    ended_at: Optional[datetime] = None
    energy_at_start: Optional[float] = Field(None, ge=0, le=10)
    notes: Optional[str] = None

class TimeLogResponse(TimeLogCreate):
    id: uuid.UUID
    user_id: uuid.UUID
    duration_minutes: Optional[float] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ─────────────────────────── Simulation Schemas ───────────────────────────

class SimulationRequest(BaseModel):
    num_iterations: int = Field(default=10000, ge=100, le=100000)
    task_ids: Optional[List[uuid.UUID]] = None  # None = all pending tasks

class SimulationResultResponse(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    simulation_date: datetime
    num_iterations: int
    success_probability: float
    risk_level: str
    expected_completion: Optional[datetime]
    p10_completion: Optional[datetime]
    p50_completion: Optional[datetime]
    p90_completion: Optional[datetime]
    bottleneck_task_id: Optional[uuid.UUID]
    simulation_data: Optional[Dict[str, Any]]

    class Config:
        from_attributes = True


# ─────────────────────────── Schedule Schemas ───────────────────────────

class ScheduleRequest(BaseModel):
    start_date: Optional[datetime] = None
    days_ahead: int = Field(default=7, ge=1, le=30)

class ScheduledTask(BaseModel):
    task_id: uuid.UUID
    title: str
    scheduled_start: datetime
    scheduled_end: datetime
    priority_score: float
    energy_match_score: float
    color: str
    status: str

class ScheduleResponse(BaseModel):
    scheduled_tasks: List[ScheduledTask]
    unscheduled_tasks: List[uuid.UUID]
    optimization_score: float
    generated_at: datetime


# ─────────────────────────── Analytics Schemas ───────────────────────────

class TaskAnalytics(BaseModel):
    task_id: uuid.UUID
    title: str
    task_type: str
    estimated_duration: float
    actual_duration: Optional[float]
    variance: Optional[float]
    variance_percentage: Optional[float]
    on_time: Optional[bool]

class AnalyticsResponse(BaseModel):
    total_tasks: int
    completed_tasks: int
    completion_rate: float
    avg_variance_percentage: Optional[float]
    by_task_type: Dict[str, Any]
    task_details: List[TaskAnalytics]
    time_savings_minutes: float


# ─────────────────────────── Webhook Schemas ───────────────────────────

class WebhookPayload(BaseModel):
    event_type: str
    user_id: str
    data: Dict[str, Any]

class FocusModePayload(BaseModel):
    task_id: Optional[str] = None
    duration_minutes: int = 25
    mode: str = "pomodoro"  # 'pomodoro', 'deep_work', 'flow'


# ─────────────────────────── DAG / Critical Path Schemas ───────────────────────────

class CriticalPathNode(BaseModel):
    task_id: uuid.UUID
    title: str
    estimated_duration: float
    earliest_start: float
    earliest_finish: float
    latest_start: float
    latest_finish: float
    slack: float
    is_critical: bool

class CriticalPathResponse(BaseModel):
    critical_path: List[uuid.UUID]
    nodes: List[CriticalPathNode]
    total_duration: float
    bottleneck_task_id: Optional[uuid.UUID]
