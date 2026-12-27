import axios from 'axios';
import type {
  Task, TaskWithDependencies, TaskDependency, EnergyProfile,
  User, SimulationResult, ScheduleResponse, CriticalPathResponse,
  AnalyticsSummary
} from '@/types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
});

// ─── Tasks ────────────────────────────────────────────────────────

export const getTasks = async (status?: string): Promise<Task[]> => {
  const params = status ? { status } : {};
  const { data } = await api.get('/api/tasks/', { params });
  return data;
};

export const getTask = async (id: string): Promise<TaskWithDependencies> => {
  const { data } = await api.get(`/api/tasks/${id}`);
  return data;
};

export const createTask = async (task: Partial<Task>): Promise<Task> => {
  const { data } = await api.post('/api/tasks/', task);
  return data;
};

export const updateTask = async (id: string, task: Partial<Task>): Promise<Task> => {
  const { data } = await api.patch(`/api/tasks/${id}`, task);
  return data;
};

export const deleteTask = async (id: string): Promise<void> => {
  await api.delete(`/api/tasks/${id}`);
};

// ─── Dependencies ─────────────────────────────────────────────────

export const addDependency = async (
  taskId: string,
  dependsOnTaskId: string
): Promise<TaskDependency> => {
  const { data } = await api.post('/api/tasks/dependencies', {
    task_id: taskId,
    depends_on_task_id: dependsOnTaskId,
  });
  return data;
};

export const removeDependency = async (depId: string): Promise<void> => {
  await api.delete(`/api/tasks/dependencies/${depId}`);
};

export const getCriticalPath = async (): Promise<CriticalPathResponse> => {
  const { data } = await api.get('/api/tasks/critical-path/compute');
  return data;
};

// ─── Energy ───────────────────────────────────────────────────────

export const getEnergyProfile = async (): Promise<EnergyProfile> => {
  const { data } = await api.get('/api/energy/profile');
  return data;
};

export const updateEnergyHour = async (
  hour: number,
  energy: number,
  focus?: number
): Promise<void> => {
  await api.post(`/api/energy/profile/${hour}`, null, {
    params: { energy, focus },
  });
};

// ─── Simulation ───────────────────────────────────────────────────

export const runSimulation = async (
  numIterations = 5000
): Promise<SimulationResult> => {
  const { data } = await api.post('/api/simulation/run', {
    num_iterations: numIterations,
  });
  return data;
};

export const getLatestSimulation = async (): Promise<SimulationResult> => {
  const { data } = await api.get('/api/simulation/latest');
  return data;
};

export const getSimulationHistory = async (): Promise<SimulationResult[]> => {
  const { data } = await api.get('/api/simulation/history');
  return data;
};

// ─── Schedule ─────────────────────────────────────────────────────

export const generateSchedule = async (): Promise<ScheduleResponse> => {
  const { data } = await api.post('/api/schedule/generate', {
    days_ahead: 7,
  });
  return data;
};

export const getCurrentSchedule = async (): Promise<ScheduleResponse> => {
  const { data } = await api.get('/api/schedule/current');
  return data;
};

// ─── Analytics ────────────────────────────────────────────────────

export const getAnalyticsSummary = async (): Promise<AnalyticsSummary> => {
  const { data } = await api.get('/api/analytics/summary');
  return data;
};

export const getFullAnalytics = async () => {
  const { data } = await api.get('/api/analytics/');
  return data;
};

// ─── User ─────────────────────────────────────────────────────────

export const getCurrentUser = async (): Promise<User> => {
  const { data } = await api.get('/api/users/me');
  return data;
};

export const updateUser = async (updates: Partial<User>): Promise<User> => {
  const { data } = await api.patch('/api/users/00000000-0000-0000-0000-000000000001', updates);
  return data;
};

// ─── Webhooks ─────────────────────────────────────────────────────

export const triggerFocusMode = async (
  mode: string,
  durationMinutes: number,
  taskId?: string
) => {
  const { data } = await api.post('/webhooks/focus-mode', {
    mode,
    duration_minutes: durationMinutes,
    task_id: taskId,
  });
  return data;
};

export const getWebhookEvents = async () => {
  const { data } = await api.get('/webhooks/events');
  return data;
};

export default api;
