"""
Chronos Engine - FastAPI Backend
Main application entry point
"""
import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'ai-engine'))

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import logging

from config import settings
from database import init_db
from routers import tasks, users, energy, simulation, schedule, analytics, webhooks

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Chronos Engine API",
    description="Predictive Time Optimization System - Treats time like a manufacturing pipeline",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(users.router, prefix="/api/users", tags=["Users"])
app.include_router(tasks.router, prefix="/api/tasks", tags=["Tasks"])
app.include_router(energy.router, prefix="/api/energy", tags=["Energy"])
app.include_router(simulation.router, prefix="/api/simulation", tags=["Simulation"])
app.include_router(schedule.router, prefix="/api/schedule", tags=["Schedule"])
app.include_router(analytics.router, prefix="/api/analytics", tags=["Analytics"])
app.include_router(webhooks.router, prefix="/webhooks", tags=["Webhooks"])


@app.on_event("startup")
async def startup():
    logger.info("🚀 Chronos Engine starting up...")
    await init_db()
    logger.info("✅ Database initialized")


@app.get("/")
async def root():
    return {
        "service": "Chronos Engine",
        "version": "1.0.0",
        "status": "operational",
        "description": "Predictive Time Optimization System",
    }


@app.get("/health")
async def health():
    return {"status": "healthy"}


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled exception: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"detail": str(exc)},
    )
