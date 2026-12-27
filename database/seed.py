"""
Seed Script - Populate Chronos Engine with demo data
Uses asyncpg (compatible with Python 3.14+)

Run: python seed.py
Or:  python seed.py postgresql://chronos:chronos_secret@localhost:5432/chronos_db
"""
import sys
import os
import asyncio
import uuid
from datetime import datetime, timedelta, timezone

# The demo user is created by the SQL schema, but we add tasks here
DEMO_USER_ID = "00000000-0000-0000-0000-000000000001"

DB_URL = sys.argv[1] if len(sys.argv) > 1 else os.getenv(
    "SYNC_DATABASE_URL",
    "postgresql://chronos:chronos_secret@localhost:5432/chronos_db"
)

DEMO_TASKS = [
    {"title": "Architecture Review Document", "description": "Write comprehensive architecture review for microservices migration", "estimated_duration": 120, "brain_power_required": 9, "task_type": "work", "color": "#6366f1", "deadline_days": 3},
    {"title": "User Research Interviews", "description": "Conduct 5 user interviews for Q2 product research", "estimated_duration": 90, "brain_power_required": 7, "task_type": "meeting", "color": "#f59e0b", "deadline_days": 7},
    {"title": "Design System Component Library", "description": "Create reusable component library with documentation", "estimated_duration": 180, "brain_power_required": 8, "task_type": "creative", "color": "#8b5cf6", "deadline_days": 14},
    {"title": "Weekly Email Newsletter", "description": "Write and send the weekly product update newsletter", "estimated_duration": 45, "brain_power_required": 4, "task_type": "admin", "color": "#06b6d4", "deadline_days": 2},
    {"title": "Database Performance Optimization", "description": "Optimize slow queries and add indexes for analytics", "estimated_duration": 150, "brain_power_required": 9, "task_type": "work", "color": "#6366f1", "deadline_days": 5},
    {"title": "ML Model Training Pipeline", "description": "Set up automated training and evaluation pipeline", "estimated_duration": 240, "brain_power_required": 10, "task_type": "learning", "color": "#10b981", "deadline_days": 10},
    {"title": "Team Sprint Planning", "description": "Facilitate Q2 sprint planning session", "estimated_duration": 60, "brain_power_required": 6, "task_type": "meeting", "color": "#f59e0b", "deadline_days": 1},
    {"title": "API Documentation Update", "description": "Update OpenAPI specs and developer docs", "estimated_duration": 90, "brain_power_required": 5, "task_type": "admin", "color": "#06b6d4", "deadline_days": 6},
    {"title": "Competitor Analysis Report", "description": "Analyze top 5 competitors for Q2 strategy review", "estimated_duration": 120, "brain_power_required": 7, "task_type": "work", "color": "#6366f1", "deadline_days": 8},
    {"title": "Frontend Performance Audit", "description": "Run Lighthouse audits and implement improvements", "estimated_duration": 90, "brain_power_required": 7, "task_type": "work", "color": "#6366f1", "deadline_days": 4, "actual_duration": 105, "status": "completed"},
    {"title": "Write Technical Blog Post", "description": "Write about microservices transition for the company blog", "estimated_duration": 120, "brain_power_required": 8, "task_type": "creative", "color": "#8b5cf6", "deadline_days": 12, "actual_duration": 95, "status": "completed"},
]


async def seed_with_asyncpg():
    try:
        import asyncpg
    except ImportError:
        print("asyncpg not installed. Run: python -m pip install asyncpg")
        return
    
    # Convert postgresql:// to asyncpg DSN format
    dsn = DB_URL
    
    print("🌱 Connecting to database...")
    try:
        conn = await asyncpg.connect(dsn=dsn)
    except Exception as e:
        print(f"❌ Connection failed: {e}")
        print("   Make sure PostgreSQL is running and the database exists.")
        return
    
    print("🌱 Seeding Chronos Engine demo data...")
    
    try:
        # Check/create demo user
        user_exists = await conn.fetchval(
            "SELECT id FROM users WHERE id = $1",
            DEMO_USER_ID
        )
        
        if not user_exists:
            await conn.execute("""
                INSERT INTO users (id, email, name, chronotype, work_start_hour, work_end_hour)
                VALUES ($1, $2, $3, $4, $5, $6)
            """, DEMO_USER_ID, "demo@chronos.ai", "Demo User", "morning", 8, 18)
            print("   ✅ Demo user created")
        else:
            print("   ℹ️  Demo user already exists")
        
        # Check if tasks already seeded
        task_count = await conn.fetchval(
            "SELECT COUNT(*) FROM tasks WHERE user_id = $1", DEMO_USER_ID
        )
        
        if task_count > 0:
            print(f"   ℹ️  {task_count} tasks already exist, skipping task seed")
        else:
            task_ids = []
            for task_data in DEMO_TASKS:
                task_id = str(uuid.uuid4())
                task_ids.append(task_id)
                deadline = datetime.now(timezone.utc) + timedelta(days=task_data["deadline_days"])
                status = task_data.get("status", "pending")
                actual_duration = task_data.get("actual_duration")
                
                await conn.execute("""
                    INSERT INTO tasks (
                        id, user_id, title, description, estimated_duration, actual_duration,
                        brain_power_required, deadline, task_type, color, status, priority_score
                    )
                    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
                """,
                    task_id, DEMO_USER_ID, task_data["title"], task_data["description"],
                    task_data["estimated_duration"], actual_duration,
                    task_data["brain_power_required"], deadline, task_data["task_type"],
                    task_data["color"], status, 50.0
                )
            
            print(f"   ✅ {len(DEMO_TASKS)} demo tasks created")
            
            # Add a few task dependencies
            deps = [
                (task_ids[1], task_ids[0]),  # User Research → Architecture Review
                (task_ids[2], task_ids[1]),  # Design System → User Research
                (task_ids[4], task_ids[0]),  # DB Optimization → Architecture Review
                (task_ids[5], task_ids[4]),  # ML Model → DB Optimization
            ]
            
            for task_id, depends_on in deps:
                dep_id = str(uuid.uuid4())
                try:
                    await conn.execute("""
                        INSERT INTO task_dependencies (id, task_id, depends_on_task_id, dependency_type)
                        VALUES ($1, $2, $3, 'finish_to_start')
                    """, dep_id, task_id, depends_on)
                except Exception:
                    pass  # Skip if already exists
            
            print(f"   ✅ {len(deps)} task dependencies created")
        
        # Seed energy profile if missing
        ep_count = await conn.fetchval(
            "SELECT COUNT(*) FROM energy_profiles WHERE user_id = $1", DEMO_USER_ID
        )
        
        if ep_count == 0:
            morning_profile = [2, 1.5, 1, 1, 1.5, 3, 5, 7.5, 9, 9.5, 9, 8, 7, 6, 5.5, 6.5, 7, 6.5, 5.5, 5, 4.5, 4, 3, 2.5]
            for hour, energy in enumerate(morning_profile):
                ep_id = str(uuid.uuid4())
                await conn.execute("""
                    INSERT INTO energy_profiles (id, user_id, hour_of_day, avg_energy, avg_focus, sample_count)
                    VALUES ($1, $2, $3, $4, $5, $6)
                    ON CONFLICT (user_id, hour_of_day) DO NOTHING
                """, ep_id, DEMO_USER_ID, hour, energy, energy * 0.95, 10)
            print("   ✅ Energy profile seeded (morning chronotype)")
        
        print("\n🎉 Seed complete! Chronos Engine is ready.")
        print("   → Backend: cd backend && python -m uvicorn main:app --reload")
        print("   → Frontend: cd frontend && npm run dev")
        print("   → API Docs: http://localhost:8000/docs")
        
    finally:
        await conn.close()


if __name__ == "__main__":
    asyncio.run(seed_with_asyncpg())
