"""
Energy router - Energy logs and profile management
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
from datetime import datetime, date

from database import get_db
from models import EnergyLog, EnergyProfile
from schemas import EnergyLogCreate, EnergyLogResponse, EnergyProfilePoint, EnergyProfileResponse
from config import settings

router = APIRouter()
DEFAULT_USER_ID = settings.DEFAULT_USER_ID


@router.get("/profile", response_model=EnergyProfileResponse)
async def get_energy_profile(db: AsyncSession = Depends(get_db)):
    """Get the 24-hour energy profile for the current user."""
    result = await db.execute(
        select(EnergyProfile)
        .where(EnergyProfile.user_id == DEFAULT_USER_ID)
        .order_by(EnergyProfile.hour_of_day)
    )
    profiles = result.scalars().all()
    
    if not profiles:
        # Return default profile if none exists
        default = [EnergyProfilePoint(hour_of_day=h, avg_energy=5.0, avg_focus=5.0, sample_count=0)
                   for h in range(24)]
        return EnergyProfileResponse(user_id=DEFAULT_USER_ID, profile=default)
    
    return EnergyProfileResponse(
        user_id=DEFAULT_USER_ID,
        profile=[
            EnergyProfilePoint(
                hour_of_day=p.hour_of_day,
                avg_energy=p.avg_energy,
                avg_focus=p.avg_focus or p.avg_energy * 0.95,
                sample_count=p.sample_count or 0,
            )
            for p in profiles
        ]
    )


@router.post("/profile/{hour}", response_model=EnergyProfilePoint)
async def update_energy_profile_hour(
    hour: int,
    energy: float,
    focus: float = None,
    db: AsyncSession = Depends(get_db)
):
    """Update energy level for a specific hour."""
    if not (0 <= hour <= 23):
        raise HTTPException(status_code=400, detail="Hour must be 0-23")
    if not (0 <= energy <= 10):
        raise HTTPException(status_code=400, detail="Energy must be 0-10")
    
    result = await db.execute(
        select(EnergyProfile).where(
            EnergyProfile.user_id == DEFAULT_USER_ID,
            EnergyProfile.hour_of_day == hour
        )
    )
    profile = result.scalar_one_or_none()
    
    if profile:
        profile.avg_energy = energy
        if focus is not None:
            profile.avg_focus = focus
        profile.sample_count = (profile.sample_count or 0) + 1
    else:
        profile = EnergyProfile(
            user_id=DEFAULT_USER_ID,
            hour_of_day=hour,
            avg_energy=energy,
            avg_focus=focus or energy * 0.95,
            sample_count=1,
        )
        db.add(profile)
    
    await db.commit()
    await db.refresh(profile)
    
    return EnergyProfilePoint(
        hour_of_day=profile.hour_of_day,
        avg_energy=profile.avg_energy,
        avg_focus=profile.avg_focus or profile.avg_energy,
        sample_count=profile.sample_count or 0,
    )


@router.post("/logs", response_model=EnergyLogResponse, status_code=201)
async def log_energy(data: EnergyLogCreate, db: AsyncSession = Depends(get_db)):
    """Log actual energy level for a specific hour."""
    log = EnergyLog(user_id=DEFAULT_USER_ID, **data.model_dump())
    db.add(log)
    
    # Update the rolling average in energy profile
    result = await db.execute(
        select(EnergyProfile).where(
            EnergyProfile.user_id == DEFAULT_USER_ID,
            EnergyProfile.hour_of_day == data.hour_of_day
        )
    )
    profile = result.scalar_one_or_none()
    
    if profile and profile.sample_count:
        # Rolling average
        n = profile.sample_count
        profile.avg_energy = (profile.avg_energy * n + data.energy_level) / (n + 1)
        if data.focus_level is not None:
            profile.avg_focus = ((profile.avg_focus or 5) * n + data.focus_level) / (n + 1)
        profile.sample_count = n + 1
    elif profile:
        profile.avg_energy = data.energy_level
        profile.avg_focus = data.focus_level or data.energy_level * 0.95
        profile.sample_count = 1
    
    await db.commit()
    await db.refresh(log)
    return log


@router.get("/logs", response_model=List[EnergyLogResponse])
async def get_energy_logs(
    limit: int = 50,
    db: AsyncSession = Depends(get_db)
):
    result = await db.execute(
        select(EnergyLog)
        .where(EnergyLog.user_id == DEFAULT_USER_ID)
        .order_by(EnergyLog.created_at.desc())
        .limit(limit)
    )
    return result.scalars().all()
