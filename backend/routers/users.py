"""
Users router - CRUD for user management
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
import uuid

from database import get_db
from models import User, EnergyProfile
from schemas import UserCreate, UserUpdate, UserResponse
from config import settings

router = APIRouter()


@router.get("/", response_model=List[UserResponse])
async def list_users(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).order_by(User.created_at.desc()))
    return result.scalars().all()


@router.get("/me", response_model=UserResponse)
async def get_current_user(db: AsyncSession = Depends(get_db)):
    """Get the demo user (single-user mode)."""
    user_id = settings.DEFAULT_USER_ID
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.get("/{user_id}", response_model=UserResponse)
async def get_user(user_id: str, db: AsyncSession = Depends(get_db)):
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.post("/", response_model=UserResponse, status_code=201)
async def create_user(data: UserCreate, db: AsyncSession = Depends(get_db)):
    user = User(**data.model_dump())
    db.add(user)
    await db.commit()
    await db.refresh(user)
    
    # Create default energy profile
    _create_default_energy_profile(db, str(user.id), user.chronotype)
    await db.commit()
    
    return user


@router.patch("/{user_id}", response_model=UserResponse)
async def update_user(user_id: str, data: UserUpdate, db: AsyncSession = Depends(get_db)):
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    update_data = data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(user, field, value)
    
    await db.commit()
    await db.refresh(user)
    return user


def _create_default_energy_profile(db, user_id: str, chronotype: str):
    """Create a default energy profile based on chronotype."""
    # Morning chronotype (peaks 8-11am)
    morning_profile = [2, 1.5, 1, 1, 1.5, 3, 5, 7.5, 9, 9.5, 9, 8, 7, 6, 5.5, 6.5, 7, 6.5, 5.5, 5, 4.5, 4, 3, 2.5]
    # Evening chronotype (peaks 6-10pm)
    evening_profile = [4, 3, 2, 1.5, 1.5, 2, 3, 4, 5, 5.5, 6, 6.5, 6, 5.5, 6, 6.5, 7, 7.5, 8, 9, 9.5, 9, 8, 6]
    # Intermediate
    intermediate_profile = [3, 2, 1.5, 1.5, 2, 3, 5, 7, 8, 8.5, 8.5, 8, 7, 6.5, 7, 7.5, 7.5, 7, 6.5, 6, 5.5, 5, 4, 3.5]
    
    profiles = {"morning": morning_profile, "evening": evening_profile, "intermediate": intermediate_profile}
    profile = profiles.get(chronotype, intermediate_profile)
    
    for hour, energy in enumerate(profile):
        ep = EnergyProfile(
            user_id=user_id,
            hour_of_day=hour,
            avg_energy=energy,
            avg_focus=energy * 0.95,
            sample_count=0,
        )
        db.add(ep)
