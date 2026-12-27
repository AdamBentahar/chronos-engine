'use client';
import { useEffect, useState } from 'react';
import { 
  CheckSquare, Clock, TrendingUp, AlertTriangle, 
  Zap, Play, RefreshCw, Target, Activity, Brain
} from 'lucide-react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  RadialBarChart, RadialBar, Cell, PieChart, Pie, Legend
} from 'recharts';
import { getAnalyticsSummary, getEnergyProfile, getTasks, runSimulation, generateSchedule } from '@/lib/api';
import type { AnalyticsSummary, EnergyProfile, Task } from '@/types';
import toast from 'react-hot-toast';

const HOUR_LABELS = ['12am','1','2','3','4','5','6','7','8','9','10','11','12pm','1','2','3','4','5','6','7','8','9','10','11'];

const TASK_TYPE_COLORS: Record<string, string> = {
  work: '#6366f1',
  creative: '#8b5cf6',
  admin: '#06b6d4',
  meeting: '#f59e0b',
  learning: '#10b981',
};

export default function Dashboard() {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [energyProfile, setEnergyProfile] = useState<EnergyProfile | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [sum, energy, taskList] = await Promise.all([
        getAnalyticsSummary(),
        getEnergyProfile(),
        getTasks(),
      ]);
      setSummary(sum);
      setEnergyProfile(energy);
      setTasks(taskList);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleOptimize = async () => {
    setRunning(true);
    try {
      await generateSchedule();
      toast.success('Schedule optimized!');
      await loadData();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Failed to optimize');
    } finally {
      setRunning(false);
    }
  };

  // Prepare energy chart data
  const energyData = energyProfile?.profile?.map(p => ({
    hour: HOUR_LABELS[p.hour_of_day],
    energy: p.avg_energy,
    focus: p.avg_focus,
  })) || [];

  // Task type breakdown
  const taskTypeData = Object.entries(
    tasks.reduce((acc, t) => {
      acc[t.task_type] = (acc[t.task_type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>)
  ).map(([name, value]) => ({ name, value, fill: TASK_TYPE_COLORS[name] || '#6366f1' }));

  // Status breakdown
  const statusData = [
    { name: 'Completed', value: summary?.completed || 0, fill: '#10b981' },
    { name: 'In Progress', value: summary?.in_progress || 0, fill: '#f59e0b' },
    { name: 'Pending', value: summary?.pending || 0, fill: '#6366f1' },
  ];

  const completionPct = summary ? Math.round(summary.completion_rate * 100) : 0;

  // Top priority tasks
  const topTasks = [...tasks]
    .filter(t => t.status !== 'completed')
    .sort((a, b) => b.priority_score - a.priority_score)
    .slice(0, 5);

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{
            width: '48px', height: '48px',
            border: '3px solid rgba(99,102,241,0.2)',
            borderTop: '3px solid #6366f1',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
            margin: '0 auto 16px',
          }} />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
          <div style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Loading Chronos Engine...</div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1400px' }}>
      {/* Header */}
      <div style={{ marginBottom: '32px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div>
            <h1 style={{ 
              fontSize: '2rem', fontWeight: 800, letterSpacing: '-0.04em',
              background: 'linear-gradient(135deg, #e2e8f0 0%, #94a3b8 100%)',
              WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
              marginBottom: '6px',
            }}>
              Mission Control
            </h1>
            <p style={{ color: '#475569', fontSize: '0.875rem' }}>
              Your predictive time optimization engine
            </p>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button onClick={loadData} className="btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <RefreshCw size={14} />
              Refresh
            </button>
            <button onClick={handleOptimize} disabled={running} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Brain size={14} />
              {running ? 'Optimizing...' : 'Optimize Schedule'}
            </button>
          </div>
        </div>
      </div>

      {/* Stat Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
        <StatCard
          icon={<CheckSquare size={20} color="#6366f1" />}
          label="Total Tasks"
          value={summary?.total_tasks || 0}
          sub={`${summary?.pending || 0} pending`}
          color="#6366f1"
        />
        <StatCard
          icon={<Target size={20} color="#10b981" />}
          label="Completion"
          value={`${completionPct}%`}
          sub={`${summary?.completed || 0} done`}
          color="#10b981"
          progress={completionPct}
        />
        <StatCard
          icon={<Clock size={20} color="#f59e0b" />}
          label="Hours Pending"
          value={summary?.total_pending_hours || 0}
          sub="remaining workload"
          color="#f59e0b"
        />
        <StatCard
          icon={<Activity size={20} color="#06b6d4" />}
          label="In Progress"
          value={summary?.in_progress || 0}
          sub="active tasks"
          color="#06b6d4"
        />
      </div>

      {/* Charts Row */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '16px', marginBottom: '24px' }}>
        {/* Energy Curve */}
        <div className="glass-card" style={{ padding: '24px' }}>
          <div className="section-header">
            <Zap size={18} color="#f59e0b" />
            <span className="section-title">Energy & Focus Curve</span>
            <span className="badge badge-amber" style={{ marginLeft: 'auto', fontSize: '0.65rem' }}>
              Biological Rhythm
            </span>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={energyData} margin={{ top: 5, right: 5, bottom: 5, left: -20 }}>
              <defs>
                <linearGradient id="energyGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="focusGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
              <XAxis dataKey="hour" tick={{ fill: '#475569', fontSize: 10 }} interval={2} />
              <YAxis tick={{ fill: '#475569', fontSize: 10 }} domain={[0, 10]} />
              <Tooltip
                contentStyle={{ background: '#0d1e38', border: '1px solid rgba(99,102,241,0.3)', borderRadius: '10px', color: '#e2e8f0' }}
              />
              <Area type="monotone" dataKey="energy" stroke="#f59e0b" fill="url(#energyGrad)" strokeWidth={2} name="Energy" />
              <Area type="monotone" dataKey="focus" stroke="#6366f1" fill="url(#focusGrad)" strokeWidth={2} name="Focus" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Task Status Pie */}
        <div className="glass-card" style={{ padding: '24px' }}>
          <div className="section-header">
            <TrendingUp size={18} color="#10b981" />
            <span className="section-title">Task Status</span>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <PieChart>
              <Pie
                data={statusData}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={80}
                paddingAngle={4}
                dataKey="value"
              >
                {statusData.map((entry, index) => (
                  <Cell key={index} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ background: '#0d1e38', border: '1px solid rgba(99,102,241,0.3)', borderRadius: '10px', color: '#e2e8f0' }}
              />
              <Legend
                iconType="circle"
                iconSize={8}
                formatter={(v) => <span style={{ color: '#94a3b8', fontSize: '0.75rem' }}>{v}</span>}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bottom Row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
        {/* Top Priority Tasks */}
        <div className="glass-card" style={{ padding: '24px' }}>
          <div className="section-header">
            <AlertTriangle size={18} color="#f43f5e" />
            <span className="section-title">Top Priority Tasks</span>
            <a href="/tasks" style={{ marginLeft: 'auto', fontSize: '0.75rem', color: '#6366f1', textDecoration: 'none' }}>
              View all →
            </a>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {topTasks.length === 0 ? (
              <div style={{ color: '#475569', fontSize: '0.875rem', textAlign: 'center', padding: '20px' }}>
                No pending tasks. Add tasks to get started!
              </div>
            ) : topTasks.map((task, i) => (
              <TaskRow key={task.id} task={task} rank={i + 1} />
            ))}
          </div>
        </div>

        {/* Task Type Breakdown */}
        <div className="glass-card" style={{ padding: '24px' }}>
          <div className="section-header">
            <Brain size={18} color="#8b5cf6" />
            <span className="section-title">Task Distribution</span>
          </div>
          {taskTypeData.length === 0 ? (
            <div style={{ color: '#475569', fontSize: '0.875rem', textAlign: 'center', padding: '20px' }}>
              No tasks yet
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {taskTypeData.map(({ name, value, fill }) => {
                const total = tasks.length || 1;
                const pct = Math.round((value / total) * 100);
                return (
                  <div key={name}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <span style={{ fontSize: '0.8rem', color: '#94a3b8', textTransform: 'capitalize' }}>{name}</span>
                      <span style={{ fontSize: '0.8rem', color: fill, fontWeight: 600 }}>{value} ({pct}%)</span>
                    </div>
                    <div className="progress-bar">
                      <div className="progress-fill" style={{ width: `${pct}%`, background: fill }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Quick action */}
          <div style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px solid rgba(148,163,184,0.1)' }}>
            <a href="/simulation" style={{ textDecoration: 'none' }}>
              <button className="btn-primary" style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                <Play size={14} />
                Run Monte Carlo Simulation
              </button>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, sub, color, progress }: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
  sub: string;
  color: string;
  progress?: number;
}) {
  return (
    <div className="stat-card">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
        <div style={{
          width: '40px', height: '40px',
          background: `${color}15`,
          border: `1px solid ${color}30`,
          borderRadius: '10px',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          {icon}
        </div>
      </div>
      <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#e2e8f0', letterSpacing: '-0.04em', marginBottom: '2px' }}>
        {value}
      </div>
      <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 500, marginBottom: progress !== undefined ? '10px' : 0 }}>
        {label}
      </div>
      {progress !== undefined && (
        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${progress}%`, background: color }} />
        </div>
      )}
      <div style={{ fontSize: '0.7rem', color: '#475569', marginTop: '4px' }}>{sub}</div>
    </div>
  );
}

function TaskRow({ task, rank }: { task: Task; rank: number }) {
  const priorityColor = task.priority_score >= 70 ? '#f43f5e' : task.priority_score >= 40 ? '#f59e0b' : '#10b981';
  
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: '12px',
      padding: '10px 12px',
      background: 'rgba(10, 22, 40, 0.5)',
      borderRadius: '10px',
      border: '1px solid rgba(148, 163, 184, 0.08)',
      transition: 'all 0.2s',
    }}>
      <div style={{
        width: '22px', height: '22px',
        borderRadius: '6px',
        background: `${task.color || '#6366f1'}20`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: '0.7rem', fontWeight: 700, color: task.color || '#6366f1',
        flexShrink: 0,
      }}>
        {rank}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#e2e8f0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {task.title}
        </div>
        <div style={{ fontSize: '0.7rem', color: '#475569' }}>
          {task.estimated_duration}min · BP {task.brain_power_required}/10
        </div>
      </div>
      <div style={{
        fontSize: '0.75rem', fontWeight: 700, color: priorityColor,
        background: `${priorityColor}15`,
        padding: '2px 8px', borderRadius: '6px',
      }}>
        {Math.round(task.priority_score)}
      </div>
    </div>
  );
}
