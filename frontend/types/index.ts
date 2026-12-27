// Global TypeScript types for Chronos Engine

export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';
export type TaskType = 'work' | 'creative' | 'admin' | 'meeting' | 'learning';
export type Chronotype = 'morning' | 'evening' | 'intermediate';
export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export interface Task {
  id: string;
  user_id: string;
  title: string;
  description?: string;
  estimated_duration: number; // minutes
  actual_duration?: number;
  brain_power_required: number; // 1-10
  deadline?: string;
  task_type: TaskType;
  status: TaskStatus;
  priority_score: number;
  scheduled_start?: string;
  scheduled_end?: string;
  color: string;
  tags?: string[];
  created_at: string;
  updated_at: string;
}

export interface TaskWithDependencies extends Task {
  dependencies: string[];
  dependents: string[];
}

export interface TaskDependency {
  id: string;
  task_id: string;
  depends_on_task_id: string;
  dependency_type: string;
  lag_minutes: number;
  created_at: string;
}

export interface EnergyProfilePoint {
  hour_of_day: number;
  avg_energy: number;
  avg_focus: number;
  sample_count: number;
}

export interface EnergyProfile {
  user_id: string;
  profile: EnergyProfilePoint[];
}

export interface User {
  id: string;
  email: string;
  name: string;
  chronotype: Chronotype;
  timezone: string;
  work_start_hour: number;
  work_end_hour: number;
  created_at: string;
  updated_at: string;
}

export interface SimulationResult {
  id: string;
  user_id: string;
  simulation_date: string;
  num_iterations: number;
  success_probability: number;
  risk_level: RiskLevel;
  expected_completion?: string;
  p10_completion?: string;
  p50_completion?: string;
  p90_completion?: string;
  bottleneck_task_id?: string;
  simulation_data?: {
    task_risk_contributions?: Array<{
      task_id: string;
      title: string;
      estimated_duration: number;
      risk_contribution: number;
    }>;
    histogram?: Array<{ bucket_start: number; count: number }>;
    mean_completion_minutes?: number;
    std_dev_minutes?: number;
    p10_minutes?: number;
    p50_minutes?: number;
    p90_minutes?: number;
  };
}

export interface ScheduledTask {
  task_id: string;
  title: string;
  scheduled_start: string;
  scheduled_end: string;
  priority_score: number;
  energy_match_score: number;
  color: string;
  status: TaskStatus;
}

export interface ScheduleResponse {
  scheduled_tasks: ScheduledTask[];
  unscheduled_tasks: string[];
  optimization_score: number;
  generated_at: string;
}

export interface CriticalPathNode {
  task_id: string;
  title: string;
  estimated_duration: number;
  earliest_start: number;
  earliest_finish: number;
  latest_start: number;
  latest_finish: number;
  slack: number;
  is_critical: boolean;
}

export interface CriticalPathResponse {
  critical_path: string[];
  nodes: CriticalPathNode[];
  total_duration: number;
  bottleneck_task_id?: string;
}

export interface AnalyticsSummary {
  total_tasks: number;
  completed: number;
  pending: number;
  in_progress: number;
  completion_rate: number;
  total_pending_hours: number;
}
