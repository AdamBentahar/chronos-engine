'use client';
import { useEffect, useState } from 'react';
import { Calendar, RefreshCw, Brain, Clock, Target, Zap } from 'lucide-react';
import { generateSchedule, getTasks } from '@/lib/api';
import type { ScheduleResponse, Task } from '@/types';
import toast from 'react-hot-toast';

const HOURS = Array.from({ length: 14 }, (_, i) => i + 7); // 7am - 8pm
const HOUR_LABELS = HOURS.map(h => h > 12 ? `${h - 12}pm` : h === 12 ? '12pm' : `${h}am`);

const TYPE_COLORS: Record<string, string> = {
  work: '#6366f1', creative: '#8b5cf6', admin: '#06b6d4',
  meeting: '#f59e0b', learning: '#10b981',
};

export default function SchedulePage() {
  const [schedule, setSchedule] = useState<ScheduleResponse | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(false);
  const [viewMode, setViewMode] = useState<'timeline' | 'list'>('timeline');

  useEffect(() => { loadTasks(); }, []);

  const loadTasks = async () => {
    try {
      const t = await getTasks();
      setTasks(t);
    } catch (e) {
      console.error(e);
    }
  };

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const result = await generateSchedule();
      setSchedule(result);
      toast.success(`Schedule generated! ${result.scheduled_tasks.length} tasks optimized`);
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Failed to generate schedule');
    } finally {
      setLoading(false);
    }
  };

  const taskMap = Object.fromEntries(tasks.map(t => [t.id, t]));

  // Group scheduled tasks by day
  const scheduledByDay = schedule?.scheduled_tasks.reduce((acc, t) => {
    const day = new Date(t.scheduled_start).toDateString();
    if (!acc[day]) acc[day] = [];
    acc[day].push(t);
    return acc;
  }, {} as Record<string, typeof schedule.scheduled_tasks>) || {};

  const days = Object.entries(scheduledByDay);

  // Timeline view: position tasks on a time grid
  const timelineDay = days[0];
  const timelineDate = timelineDay?.[0];
  const timelineTasks = timelineDay?.[1] || [];

  const getTaskPosition = (startStr: string, endStr: string) => {
    const start = new Date(startStr);
    const end = new Date(endStr);
    const startHour = start.getHours() + start.getMinutes() / 60;
    const endHour = end.getHours() + end.getMinutes() / 60;
    const left = ((startHour - 7) / 14) * 100;
    const width = ((endHour - startHour) / 14) * 100;
    return { left: `${Math.max(0, left)}%`, width: `${Math.min(100 - parseFloat(left.toFixed(2)), width)}%` };
  };

  return (
    <div style={{ maxWidth: '1400px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '28px' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#e2e8f0', letterSpacing: '-0.03em' }}>
            Optimized Schedule
          </h1>
          <p style={{ color: '#475569', fontSize: '0.8rem', marginTop: '4px' }}>
            AI-generated schedule matching tasks to peak energy windows
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <div style={{
            display: 'flex',
            background: 'rgba(10,22,40,0.8)',
            border: '1px solid rgba(148,163,184,0.15)',
            borderRadius: '10px',
            padding: '3px',
          }}>
            {(['timeline', 'list'] as const).map(m => (
              <button
                key={m}
                onClick={() => setViewMode(m)}
                style={{
                  padding: '6px 14px', borderRadius: '7px', border: 'none', cursor: 'pointer',
                  fontSize: '0.78rem', fontWeight: 600, transition: 'all 0.2s',
                  background: viewMode === m ? 'rgba(99,102,241,0.2)' : 'transparent',
                  color: viewMode === m ? '#a5b4fc' : '#64748b',
                }}
              >
                {m.charAt(0).toUpperCase() + m.slice(1)}
              </button>
            ))}
          </div>
          <button
            onClick={handleGenerate}
            disabled={loading}
            className="btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <Brain size={14} />
            {loading ? 'Generating...' : 'Generate Schedule'}
          </button>
        </div>
      </div>

      {schedule && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px', marginBottom: '24px' }}>
          {[
            { icon: <Calendar size={16} color="#6366f1" />, label: 'Tasks Scheduled', value: schedule.scheduled_tasks.length, color: '#6366f1' },
            { icon: <Zap size={16} color="#f59e0b" />, label: 'Optimization Score', value: `${Math.round(schedule.optimization_score)}%`, color: '#f59e0b' },
            { icon: <Target size={16} color="#10b981" />, label: 'Energy Match', value: `${schedule.scheduled_tasks.length} aligned`, color: '#10b981' },
          ].map(({ icon, label, value, color }) => (
            <div key={label} className="stat-card" style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '16px 20px' }}>
              <div style={{ width: '36px', height: '36px', background: `${color}15`, border: `1px solid ${color}30`, borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {icon}
              </div>
              <div>
                <div style={{ fontSize: '0.65rem', color: '#475569', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</div>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#e2e8f0' }}>{value}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {!schedule ? (
        <div style={{ textAlign: 'center', padding: '80px 20px', color: '#475569' }}>
          <div style={{ fontSize: '3rem', marginBottom: '16px' }}>🗓️</div>
          <div style={{ fontSize: '1rem', fontWeight: 600, color: '#94a3b8', marginBottom: '8px' }}>No schedule generated yet</div>
          <div style={{ fontSize: '0.8rem', marginBottom: '24px' }}>Generate an AI-optimized schedule to see your tasks arranged by energy match</div>
          <button onClick={handleGenerate} disabled={loading} className="btn-primary" style={{ margin: '0 auto' }}>
            Generate My Schedule
          </button>
        </div>
      ) : viewMode === 'timeline' ? (
        <div>
          {days.map(([day, dayTasks]) => (
            <div key={day} className="glass-card" style={{ padding: '24px', marginBottom: '16px' }}>
              <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#e2e8f0', marginBottom: '20px' }}>
                {new Date(day).toLocaleDateString('en', { weekday: 'long', month: 'long', day: 'numeric' })}
              </div>
              {/* Hour labels */}
              <div style={{ display: 'flex', marginBottom: '8px', paddingLeft: '0' }}>
                {HOUR_LABELS.map((l, i) => (
                  <div key={i} style={{ flex: 1, fontSize: '0.65rem', color: '#475569', textAlign: 'center' }}>{l}</div>
                ))}
              </div>
              {/* Timeline row */}
              <div style={{ position: 'relative', height: '50px', background: 'rgba(10,22,40,0.5)', borderRadius: '8px', overflow: 'hidden' }}>
                {/* Hour gridlines */}
                {HOURS.map((_, i) => (
                  <div key={i} style={{
                    position: 'absolute', left: `${(i / 14) * 100}%`, top: 0, bottom: 0,
                    width: '1px', background: 'rgba(148,163,184,0.05)',
                  }} />
                ))}
                {/* Tasks */}
                {dayTasks.map(t => {
                  const pos = getTaskPosition(t.scheduled_start, t.scheduled_end);
                  const taskObj = taskMap[t.task_id];
                  return (
                    <div
                      key={t.task_id}
                      title={`${t.title}\n${new Date(t.scheduled_start).toLocaleTimeString()} - ${new Date(t.scheduled_end).toLocaleTimeString()}\nPriority: ${t.priority_score}`}
                      style={{
                        position: 'absolute',
                        left: pos.left,
                        width: pos.width,
                        top: '4px', bottom: '4px',
                        background: t.color,
                        borderRadius: '6px',
                        display: 'flex',
                        alignItems: 'center',
                        padding: '0 8px',
                        overflow: 'hidden',
                        cursor: 'pointer',
                        boxShadow: `0 0 10px ${t.color}50`,
                        minWidth: '4px',
                      }}
                    >
                      <span style={{ fontSize: '0.65rem', fontWeight: 600, color: 'white', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {t.title}
                      </span>
                    </div>
                  );
                })}
              </div>
              {/* Task list for this day */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginTop: '16px' }}>
                {dayTasks.map(t => (
                  <div key={t.task_id} style={{
                    display: 'flex', alignItems: 'center', gap: '12px',
                    padding: '8px 12px',
                    background: 'rgba(10,22,40,0.5)',
                    borderRadius: '8px',
                    border: `1px solid ${t.color}20`,
                  }}>
                    <div style={{ width: '10px', height: '10px', borderRadius: '3px', background: t.color, flexShrink: 0 }} />
                    <div style={{ flex: 1, fontSize: '0.8rem', color: '#94a3b8' }}>{t.title}</div>
                    <div style={{ fontSize: '0.72rem', color: '#475569' }}>
                      {new Date(t.scheduled_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} —{' '}
                      {new Date(t.scheduled_end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                    <div style={{ fontSize: '0.7rem', color: '#f59e0b', fontWeight: 600 }}>
                      ⚡{Math.round(t.energy_match_score)}%
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* List view */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {schedule.scheduled_tasks.map((t, i) => (
            <div key={t.task_id} className="glass-card" style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: '16px' }}>
              <div style={{ fontSize: '0.75rem', color: '#475569', fontWeight: 600, minWidth: '24px' }}>#{i + 1}</div>
              <div style={{ width: '12px', height: '12px', borderRadius: '4px', background: t.color, flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '0.875rem', fontWeight: 600, color: '#e2e8f0' }}>{t.title}</div>
                <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '3px' }}>
                  {new Date(t.scheduled_start).toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' })}
                  {' · '}
                  {new Date(t.scheduled_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} → {new Date(t.scheduled_end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '12px', fontSize: '0.75rem' }}>
                <span style={{ color: '#6366f1', fontWeight: 600 }}>Priority: {Math.round(t.priority_score)}</span>
                <span style={{ color: '#f59e0b', fontWeight: 600 }}>Energy: {Math.round(t.energy_match_score)}%</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
