'use client';
import { useState, useEffect } from 'react';
import { Webhook, Play, Clock, CheckCircle, Zap, Activity } from 'lucide-react';
import { triggerFocusMode, getWebhookEvents, getTasks } from '@/lib/api';
import type { Task } from '@/types';
import toast from 'react-hot-toast';

const FOCUS_MODES = [
  {
    id: 'pomodoro',
    label: 'Pomodoro',
    description: '25min work / 5min break cycles',
    duration: 25,
    color: '#f43f5e',
    icon: '🍅',
  },
  {
    id: 'deep_work',
    label: 'Deep Work',
    description: 'Extended uninterrupted focus block',
    duration: 90,
    color: '#6366f1',
    icon: '🧠',
  },
  {
    id: 'flow',
    label: 'Flow State',
    description: 'Environment optimized for flow',
    duration: 120,
    color: '#10b981',
    icon: '🌊',
  },
];

export default function WebhooksPage() {
  const [events, setEvents] = useState<any[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedMode, setSelectedMode] = useState('pomodoro');
  const [selectedTask, setSelectedTask] = useState('');
  const [lastResult, setLastResult] = useState<any>(null);
  const [running, setRunning] = useState(false);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    try {
      const [e, t] = await Promise.all([getWebhookEvents(), getTasks()]);
      setEvents(e);
      setTasks(t.filter((t: Task) => t.status !== 'completed'));
    } catch (e) {
      console.error(e);
    }
  };

  const handleFocusMode = async () => {
    setRunning(true);
    const mode = FOCUS_MODES.find(m => m.id === selectedMode)!;
    try {
      const result = await triggerFocusMode(selectedMode, mode.duration, selectedTask || undefined);
      setLastResult(result);
      toast.success(`${mode.label} mode activated!`);
      loadData();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Failed to trigger focus mode');
    } finally {
      setRunning(false);
    }
  };

  const selectedModeConfig = FOCUS_MODES.find(m => m.id === selectedMode)!;

  return (
    <div style={{ maxWidth: '1000px' }}>
      <div style={{ marginBottom: '28px' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#e2e8f0', letterSpacing: '-0.03em' }}>
          Automation & Webhooks
        </h1>
        <p style={{ color: '#475569', fontSize: '0.8rem', marginTop: '4px' }}>
          Trigger focus modes and connect with external tools via webhooks
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '24px' }}>
        {/* Focus Mode Panel */}
        <div className="glass-card" style={{ padding: '24px' }}>
          <div className="section-header">
            <Zap size={16} color="#f59e0b" />
            <span className="section-title">Focus Mode Trigger</span>
          </div>

          {/* Mode selector */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '20px' }}>
            {FOCUS_MODES.map(mode => (
              <button
                key={mode.id}
                onClick={() => setSelectedMode(mode.id)}
                style={{
                  padding: '14px 16px',
                  borderRadius: '12px',
                  border: `1px solid ${selectedMode === mode.id ? mode.color : 'rgba(148,163,184,0.15)'}`,
                  background: selectedMode === mode.id ? `${mode.color}10` : 'rgba(10,22,40,0.5)',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.2s',
                  boxShadow: selectedMode === mode.id ? `0 0 15px ${mode.color}20` : 'none',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '1.2rem' }}>{mode.icon}</span>
                  <div>
                    <div style={{ fontSize: '0.875rem', fontWeight: 700, color: selectedMode === mode.id ? mode.color : '#94a3b8' }}>
                      {mode.label}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: '#475569' }}>{mode.description} · {mode.duration}min</div>
                  </div>
                  {selectedMode === mode.id && (
                    <div style={{ marginLeft: 'auto', width: '8px', height: '8px', borderRadius: '50%', background: mode.color, boxShadow: `0 0 8px ${mode.color}` }} />
                  )}
                </div>
              </button>
            ))}
          </div>

          {/* Task selection */}
          <div style={{ marginBottom: '20px' }}>
            <label className="form-label">Associated Task (optional)</label>
            <select
              className="input-field"
              value={selectedTask}
              onChange={e => setSelectedTask(e.target.value)}
            >
              <option value="">No specific task</option>
              {tasks.map(t => (
                <option key={t.id} value={t.id}>{t.title}</option>
              ))}
            </select>
          </div>

          <button
            onClick={handleFocusMode}
            disabled={running}
            className="btn-primary"
            style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
          >
            <Play size={14} />
            {running ? 'Activating...' : `Start ${selectedModeConfig.label}`}
          </button>
        </div>

        {/* Result Panel */}
        <div className="glass-card" style={{ padding: '24px' }}>
          <div className="section-header">
            <Activity size={16} color="#10b981" />
            <span className="section-title">Last Trigger Result</span>
          </div>

          {lastResult ? (
            <div>
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: '6px',
                padding: '6px 14px', borderRadius: '100px',
                background: 'rgba(16,185,129,0.1)',
                border: '1px solid rgba(16,185,129,0.3)',
                color: '#10b981', fontSize: '0.78rem', fontWeight: 700,
                marginBottom: '16px',
              }}>
                <CheckCircle size={12} />
                {lastResult.status?.toUpperCase()}
              </div>

              <div style={{ marginBottom: '16px' }}>
                <div style={{ fontSize: '0.72rem', color: '#475569', marginBottom: '4px' }}>SESSION ID</div>
                <div style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.78rem', color: '#6366f1' }}>
                  {lastResult.session_id}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.72rem', color: '#475569', marginBottom: '8px' }}>ACTIONS TRIGGERED</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {lastResult.actions_triggered?.map((action: string, i: number) => (
                    <div key={i} style={{
                      padding: '8px 12px',
                      background: 'rgba(10,22,40,0.5)',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      color: '#94a3b8',
                      border: '1px solid rgba(148,163,184,0.08)',
                    }}>
                      {action}
                    </div>
                  ))}
                </div>
              </div>

              {lastResult.task_context && (
                <div style={{ marginTop: '16px', padding: '12px', background: 'rgba(99,102,241,0.06)', borderRadius: '10px', border: '1px solid rgba(99,102,241,0.2)' }}>
                  <div style={{ fontSize: '0.72rem', color: '#475569', marginBottom: '6px' }}>TASK CONTEXT</div>
                  <div style={{ fontSize: '0.8rem', color: '#a5b4fc', fontWeight: 600 }}>{lastResult.task_context.title}</div>
                  <div style={{ fontSize: '0.72rem', color: '#475569' }}>Brain power: {lastResult.task_context.brain_power}/10</div>
                </div>
              )}
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '40px 0', color: '#475569', fontSize: '0.8rem' }}>
              <div style={{ fontSize: '2rem', marginBottom: '12px' }}>⚡</div>
              Trigger a focus mode to see the result here
            </div>
          )}
        </div>
      </div>

      {/* Webhook API Reference */}
      <div className="glass-card" style={{ padding: '24px', marginBottom: '20px' }}>
        <div className="section-header">
          <Webhook size={16} color="#8b5cf6" />
          <span className="section-title">Webhook Endpoints</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {[
            { method: 'POST', path: '/webhooks/focus-mode', desc: 'Trigger a focus session' },
            { method: 'POST', path: '/webhooks/task-complete', desc: 'Notify task completion' },
            { method: 'POST', path: '/webhooks/schedule-update', desc: 'Trigger schedule regeneration' },
            { method: 'GET', path: '/webhooks/events', desc: 'List recent webhook events' },
          ].map(({ method, path, desc }) => (
            <div key={path} style={{
              display: 'flex', alignItems: 'center', gap: '12px',
              padding: '10px 14px',
              background: 'rgba(10,22,40,0.6)',
              borderRadius: '10px',
              border: '1px solid rgba(148,163,184,0.08)',
            }}>
              <span style={{
                padding: '3px 8px', borderRadius: '6px', fontSize: '0.7rem', fontWeight: 700,
                background: method === 'GET' ? 'rgba(6,182,212,0.15)' : 'rgba(16,185,129,0.15)',
                color: method === 'GET' ? '#67e8f9' : '#6ee7b7',
                minWidth: '48px', textAlign: 'center',
              }}>{method}</span>
              <code style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '0.8rem', color: '#a5b4fc', flex: 1 }}>
                {path}
              </code>
              <span style={{ fontSize: '0.75rem', color: '#475569' }}>{desc}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Event Log */}
      <div className="glass-card" style={{ padding: '24px' }}>
        <div className="section-header">
          <Clock size={16} color="#06b6d4" />
          <span className="section-title">Recent Webhook Events</span>
          <button onClick={loadData} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: '#475569', cursor: 'pointer', fontSize: '0.75rem' }}>
            Refresh
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {events.length === 0 ? (
            <div style={{ color: '#475569', fontSize: '0.8rem', textAlign: 'center', padding: '30px' }}>
              No webhook events yet
            </div>
          ) : events.map(e => (
            <div key={e.id} style={{
              display: 'flex', alignItems: 'center', gap: '12px',
              padding: '10px 14px',
              background: 'rgba(10,22,40,0.5)',
              borderRadius: '10px',
              border: '1px solid rgba(148,163,184,0.06)',
            }}>
              <div style={{
                width: '8px', height: '8px', borderRadius: '50%', flexShrink: 0,
                background: e.processed ? '#10b981' : '#f59e0b',
              }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#94a3b8' }}>
                  {e.event_type.replace(/_/g, ' ')}
                </div>
              </div>
              <div style={{ fontSize: '0.7rem', color: '#475569', fontFamily: 'JetBrains Mono, monospace' }}>
                {e.triggered_at ? new Date(e.triggered_at).toLocaleTimeString() : ''}
              </div>
              <span style={{
                fontSize: '0.65rem', padding: '2px 8px', borderRadius: '100px',
                background: e.processed ? 'rgba(16,185,129,0.1)' : 'rgba(245,158,11,0.1)',
                color: e.processed ? '#10b981' : '#f59e0b',
                border: `1px solid ${e.processed ? 'rgba(16,185,129,0.3)' : 'rgba(245,158,11,0.3)'}`,
              }}>
                {e.processed ? 'Processed' : 'Pending'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
