-- Chronos Engine Database Schema
-- PostgreSQL

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    chronotype VARCHAR(50) DEFAULT 'intermediate', -- 'morning', 'evening', 'intermediate'
    timezone VARCHAR(100) DEFAULT 'UTC',
    work_start_hour INTEGER DEFAULT 9,
    work_end_hour INTEGER DEFAULT 18,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tasks table
CREATE TABLE IF NOT EXISTS tasks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(500) NOT NULL,
    description TEXT,
    estimated_duration FLOAT NOT NULL, -- in minutes
    actual_duration FLOAT,             -- in minutes, filled after completion
    brain_power_required INTEGER NOT NULL CHECK (brain_power_required BETWEEN 1 AND 10),
    deadline TIMESTAMP WITH TIME ZONE,
    task_type VARCHAR(100) DEFAULT 'work', -- 'work', 'creative', 'admin', 'meeting', 'learning'
    status VARCHAR(50) DEFAULT 'pending',  -- 'pending', 'in_progress', 'completed', 'cancelled'
    priority_score FLOAT DEFAULT 0,
    scheduled_start TIMESTAMP WITH TIME ZONE,
    scheduled_end TIMESTAMP WITH TIME ZONE,
    color VARCHAR(20) DEFAULT '#6366f1',
    tags TEXT[],
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Task dependencies (DAG)
CREATE TABLE IF NOT EXISTS task_dependencies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    depends_on_task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    dependency_type VARCHAR(50) DEFAULT 'finish_to_start', -- 'finish_to_start', 'start_to_start', 'finish_to_finish'
    lag_minutes INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(task_id, depends_on_task_id),
    CHECK (task_id != depends_on_task_id)
);

-- Energy logs - hourly energy levels per user
CREATE TABLE IF NOT EXISTS energy_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    log_date DATE NOT NULL,
    hour_of_day INTEGER NOT NULL CHECK (hour_of_day BETWEEN 0 AND 23),
    energy_level FLOAT NOT NULL CHECK (energy_level BETWEEN 0 AND 10),
    focus_level FLOAT CHECK (focus_level BETWEEN 0 AND 10),
    mood_score FLOAT CHECK (mood_score BETWEEN 0 AND 10),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, log_date, hour_of_day)
);

-- Time logs - actual time tracking per task
CREATE TABLE IF NOT EXISTS time_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    started_at TIMESTAMP WITH TIME ZONE NOT NULL,
    ended_at TIMESTAMP WITH TIME ZONE,
    duration_minutes FLOAT,
    energy_at_start FLOAT CHECK (energy_at_start BETWEEN 0 AND 10),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Simulation results
CREATE TABLE IF NOT EXISTS simulation_results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    simulation_date TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    num_iterations INTEGER NOT NULL DEFAULT 10000,
    tasks_included UUID[],
    success_probability FLOAT,
    risk_level VARCHAR(20), -- 'low', 'medium', 'high', 'critical'
    expected_completion TIMESTAMP WITH TIME ZONE,
    p10_completion TIMESTAMP WITH TIME ZONE, -- 10th percentile
    p50_completion TIMESTAMP WITH TIME ZONE, -- median
    p90_completion TIMESTAMP WITH TIME ZONE, -- 90th percentile
    bottleneck_task_id UUID REFERENCES tasks(id),
    simulation_data JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Webhook events log
CREATE TABLE IF NOT EXISTS webhook_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_type VARCHAR(100) NOT NULL,
    payload JSONB,
    triggered_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    processed BOOLEAN DEFAULT FALSE,
    response_status INTEGER
);

-- Energy profile (aggregated hourly averages per user)
CREATE TABLE IF NOT EXISTS energy_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    hour_of_day INTEGER NOT NULL CHECK (hour_of_day BETWEEN 0 AND 23),
    avg_energy FLOAT NOT NULL DEFAULT 5.0,
    avg_focus FLOAT DEFAULT 5.0,
    sample_count INTEGER DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, hour_of_day)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_tasks_user_id ON tasks(user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_deadline ON tasks(deadline);
CREATE INDEX IF NOT EXISTS idx_tasks_scheduled_start ON tasks(scheduled_start);
CREATE INDEX IF NOT EXISTS idx_task_deps_task_id ON task_dependencies(task_id);
CREATE INDEX IF NOT EXISTS idx_task_deps_depends_on ON task_dependencies(depends_on_task_id);
CREATE INDEX IF NOT EXISTS idx_energy_logs_user_date ON energy_logs(user_id, log_date);
CREATE INDEX IF NOT EXISTS idx_time_logs_task_id ON time_logs(task_id);
CREATE INDEX IF NOT EXISTS idx_time_logs_user_id ON time_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_simulation_results_user ON simulation_results(user_id);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tasks_updated_at BEFORE UPDATE ON tasks
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Seed default user for demo
INSERT INTO users (id, email, name, chronotype, work_start_hour, work_end_hour)
VALUES (
    '00000000-0000-0000-0000-000000000001',
    'demo@chronos.ai',
    'Demo User',
    'morning',
    8,
    18
) ON CONFLICT (email) DO NOTHING;

-- Seed energy profile for demo user (morning chronotype)
INSERT INTO energy_profiles (user_id, hour_of_day, avg_energy, avg_focus, sample_count)
VALUES
    ('00000000-0000-0000-0000-000000000001', 0, 2.0, 1.5, 10),
    ('00000000-0000-0000-0000-000000000001', 1, 1.5, 1.0, 10),
    ('00000000-0000-0000-0000-000000000001', 2, 1.0, 0.8, 10),
    ('00000000-0000-0000-0000-000000000001', 3, 0.8, 0.5, 10),
    ('00000000-0000-0000-0000-000000000001', 4, 1.0, 0.8, 10),
    ('00000000-0000-0000-0000-000000000001', 5, 1.5, 1.5, 10),
    ('00000000-0000-0000-0000-000000000001', 6, 3.0, 3.0, 10),
    ('00000000-0000-0000-0000-000000000001', 7, 5.0, 5.0, 10),
    ('00000000-0000-0000-0000-000000000001', 8, 7.5, 7.5, 10),
    ('00000000-0000-0000-0000-000000000001', 9, 9.0, 9.0, 10),
    ('00000000-0000-0000-0000-000000000001', 10, 9.5, 9.5, 10),
    ('00000000-0000-0000-0000-000000000001', 11, 9.0, 9.0, 10),
    ('00000000-0000-0000-0000-000000000001', 12, 7.0, 6.5, 10),
    ('00000000-0000-0000-0000-000000000001', 13, 6.0, 5.5, 10),
    ('00000000-0000-0000-0000-000000000001', 14, 5.5, 5.0, 10),
    ('00000000-0000-0000-0000-000000000001', 15, 6.5, 6.5, 10),
    ('00000000-0000-0000-0000-000000000001', 16, 7.0, 7.0, 10),
    ('00000000-0000-0000-0000-000000000001', 17, 6.5, 6.0, 10),
    ('00000000-0000-0000-0000-000000000001', 18, 5.5, 5.0, 10),
    ('00000000-0000-0000-0000-000000000001', 19, 5.0, 4.5, 10),
    ('00000000-0000-0000-0000-000000000001', 20, 4.5, 4.0, 10),
    ('00000000-0000-0000-0000-000000000001', 21, 4.0, 3.5, 10),
    ('00000000-0000-0000-0000-000000000001', 22, 3.0, 2.5, 10),
    ('00000000-0000-0000-0000-000000000001', 23, 2.5, 2.0, 10)
ON CONFLICT (user_id, hour_of_day) DO NOTHING;
