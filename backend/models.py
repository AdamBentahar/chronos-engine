"""
SQLAlchemy ORM Models for Chronos Engine
"""
import uuid
from datetime import datetime
from typing import Optional, List
from sqlalchemy import (
    Column, String, Float, Integer, Boolean, DateTime,
    ForeignKey, Text, ARRAY, CheckConstraint, UniqueConstraint, JSON
)
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(255), unique=True, nullable=False)
    name = Column(String(255), nullable=False)
    chronotype = Column(String(50), default="intermediate")
    timezone = Column(String(100), default="UTC")
    work_start_hour = Column(Integer, default=9)
    work_end_hour = Column(Integer, default=18)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)

    tasks = relationship("Task", back_populates="user", cascade="all, delete-orphan")
    energy_logs = relationship("EnergyLog", back_populates="user", cascade="all, delete-orphan")
    time_logs = relationship("TimeLog", back_populates="user", cascade="all, delete-orphan")
    energy_profiles = relationship("EnergyProfile", back_populates="user", cascade="all, delete-orphan")
    simulation_results = relationship("SimulationResult", back_populates="user", cascade="all, delete-orphan")


class Task(Base):
    __tablename__ = "tasks"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(500), nullable=False)
    description = Column(Text)
    estimated_duration = Column(Float, nullable=False)
    actual_duration = Column(Float)
    brain_power_required = Column(Integer, nullable=False)
    deadline = Column(DateTime(timezone=True))
    task_type = Column(String(100), default="work")
    status = Column(String(50), default="pending")
    priority_score = Column(Float, default=0)
    scheduled_start = Column(DateTime(timezone=True))
    scheduled_end = Column(DateTime(timezone=True))
    color = Column(String(20), default="#6366f1")
    tags = Column(ARRAY(String))
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)

    __table_args__ = (
        CheckConstraint("brain_power_required BETWEEN 1 AND 10", name="brain_power_check"),
    )

    user = relationship("User", back_populates="tasks")
    time_logs = relationship("TimeLog", back_populates="task", cascade="all, delete-orphan")
    dependencies = relationship(
        "TaskDependency",
        foreign_keys="TaskDependency.task_id",
        back_populates="task",
        cascade="all, delete-orphan"
    )
    dependents = relationship(
        "TaskDependency",
        foreign_keys="TaskDependency.depends_on_task_id",
        back_populates="depends_on_task"
    )


class TaskDependency(Base):
    __tablename__ = "task_dependencies"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    task_id = Column(UUID(as_uuid=True), ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False)
    depends_on_task_id = Column(UUID(as_uuid=True), ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False)
    dependency_type = Column(String(50), default="finish_to_start")
    lag_minutes = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)

    __table_args__ = (
        UniqueConstraint("task_id", "depends_on_task_id", name="unique_task_dependency"),
    )

    task = relationship("Task", foreign_keys=[task_id], back_populates="dependencies")
    depends_on_task = relationship("Task", foreign_keys=[depends_on_task_id], back_populates="dependents")


class EnergyLog(Base):
    __tablename__ = "energy_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    log_date = Column(DateTime(timezone=True), nullable=False)
    hour_of_day = Column(Integer, nullable=False)
    energy_level = Column(Float, nullable=False)
    focus_level = Column(Float)
    mood_score = Column(Float)
    notes = Column(Text)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)

    user = relationship("User", back_populates="energy_logs")


class TimeLog(Base):
    __tablename__ = "time_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    task_id = Column(UUID(as_uuid=True), ForeignKey("tasks.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    started_at = Column(DateTime(timezone=True), nullable=False)
    ended_at = Column(DateTime(timezone=True))
    duration_minutes = Column(Float)
    energy_at_start = Column(Float)
    notes = Column(Text)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)

    task = relationship("Task", back_populates="time_logs")
    user = relationship("User", back_populates="time_logs")


class SimulationResult(Base):
    __tablename__ = "simulation_results"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    simulation_date = Column(DateTime(timezone=True), default=datetime.utcnow)
    num_iterations = Column(Integer, default=10000)
    tasks_included = Column(ARRAY(UUID(as_uuid=True)))
    success_probability = Column(Float)
    risk_level = Column(String(20))
    expected_completion = Column(DateTime(timezone=True))
    p10_completion = Column(DateTime(timezone=True))
    p50_completion = Column(DateTime(timezone=True))
    p90_completion = Column(DateTime(timezone=True))
    bottleneck_task_id = Column(UUID(as_uuid=True), ForeignKey("tasks.id"))
    simulation_data = Column(JSONB)
    created_at = Column(DateTime(timezone=True), default=datetime.utcnow)

    user = relationship("User", back_populates="simulation_results")


class EnergyProfile(Base):
    __tablename__ = "energy_profiles"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    hour_of_day = Column(Integer, nullable=False)
    avg_energy = Column(Float, default=5.0)
    avg_focus = Column(Float, default=5.0)
    sample_count = Column(Integer, default=0)
    updated_at = Column(DateTime(timezone=True), default=datetime.utcnow, onupdate=datetime.utcnow)

    __table_args__ = (
        UniqueConstraint("user_id", "hour_of_day", name="unique_user_hour"),
    )

    user = relationship("User", back_populates="energy_profiles")


class WebhookEvent(Base):
    __tablename__ = "webhook_events"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    event_type = Column(String(100), nullable=False)
    payload = Column(JSONB)
    triggered_at = Column(DateTime(timezone=True), default=datetime.utcnow)
    processed = Column(Boolean, default=False)
    response_status = Column(Integer)
