'use client';
import { useEffect, useState } from 'react';
import { GitBranch, Plus, Trash2, AlertTriangle, X } from 'lucide-react';
import { getTasks, getCriticalPath, addDependency, removeDependency, getTask } from '@/lib/api';
import type { Task, CriticalPathResponse } from '@/types';
import toast from 'react-hot-toast';

export default function DependenciesPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [criticalPath, setCriticalPath] = useState<CriticalPathResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [showAddDep, setShowAddDep] = useState(false);
  const [depForm, setDepForm] = useState({ task_id: '', depends_on_task_id: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [taskList, cp] = await Promise.all([
        getTasks(),
        getCriticalPath().catch(() => null),
      ]);
      setTasks(taskList.filter(t => t.status !== 'completed'));
      setCriticalPath(cp);
    } finally {
      setLoading(false);
    }
  };

  const handleAddDep = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await addDependency(depForm.task_id, depForm.depends_on_task_id);
      toast.success('Dependency added!');
      setShowAddDep(false);
      setDepForm({ task_id: '', depends_on_task_id: '' });
      loadData();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Failed to add dependency');
    } finally {
      setSaving(false);
    }
  };

  const criticalTaskIds = new Set(criticalPath?.critical_path || []);

  return (
    <div style={{ maxWidth: '1200px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '28px' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#e2e8f0', letterSpacing: '-0.03em' }}>
            Task Dependency Graph
          </h1>
          <p style={{ color: '#475569', fontSize: '0.8rem', marginTop: '4px' }}>
            Critical Path Method (CPM) — identify bottlenecks and scheduling constraints
          </p>
        </div>
        <button onClick={() => setShowAddDep(true)} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Plus size={15} />
          Add Dependency
        </button>
      </div>

      {/* Critical Path Summary */}
      {criticalPath && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '14px', marginBottom: '24px' }}>
          <div className="stat-card">
            <div style={{ fontSize: '0.65rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>Critical Tasks</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#f43f5e', letterSpacing: '-0.04em' }}>
              {criticalPath.critical_path.length}
            </div>
            <div style={{ fontSize: '0.72rem', color: '#475569' }}>Must complete on time</div>
          </div>
          <div className="stat-card">
            <div style={{ fontSize: '0.65rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>Total Duration</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#6366f1', letterSpacing: '-0.04em' }}>
              {Math.round(criticalPath.total_duration / 60)}h
            </div>
            <div style={{ fontSize: '0.72rem', color: '#475569' }}>{criticalPath.total_duration}min minimum</div>
          </div>
          <div className="stat-card">
            <div style={{ fontSize: '0.65rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>Bottleneck Task</div>
            <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#f59e0b', lineHeight: 1.3 }}>
              {criticalPath.bottleneck_task_id
                ? (tasks.find(t => t.id === criticalPath.bottleneck_task_id)?.title || 'Unknown')
                : 'None'}
            </div>
            <div style={{ fontSize: '0.72rem', color: '#475569' }}>Longest critical task</div>
          </div>
        </div>
      )}

      {/* Visual DAG - simplified node graph */}
      {criticalPath && criticalPath.nodes.length > 0 && (
        <div className="glass-card" style={{ padding: '24px', marginBottom: '24px' }}>
          <div className="section-header">
            <GitBranch size={16} color="#8b5cf6" />
            <span className="section-title">Critical Path Visualization</span>
            <span style={{ marginLeft: 'auto', fontSize: '0.72rem', color: '#475569' }}>
              Red = critical · Slack shown in brackets
            </span>
          </div>
          
          {/* Simple flow layout */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'flex-start' }}>
            {criticalPath.nodes.map(node => {
              const isCritical = node.is_critical;
              const slackHrs = Math.round(node.slack / 60 * 10) / 10;
              return (
                <div
                  key={node.task_id}
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: `1px solid ${isCritical ? '#f43f5e' : 'rgba(148,163,184,0.15)'}`,
                    background: isCritical ? 'rgba(244,63,94,0.08)' : 'rgba(10,22,40,0.6)',
                    minWidth: '160px',
                    position: 'relative',
                    boxShadow: isCritical ? '0 0 15px rgba(244,63,94,0.2)' : 'none',
                  }}
                >
                  {isCritical && (
                    <div style={{
                      position: 'absolute', top: '-8px', right: '10px',
                      fontSize: '0.6rem', fontWeight: 700, padding: '2px 8px',
                      background: '#f43f5e', color: 'white', borderRadius: '100px',
                    }}>
                      CRITICAL
                    </div>
                  )}
                  <div style={{ fontSize: '0.78rem', fontWeight: 600, color: isCritical ? '#fda4af' : '#94a3b8', marginBottom: '6px' }}>
                    {node.title}
                  </div>
                  <div style={{ display: 'flex', gap: '8px', fontSize: '0.68rem', color: '#475569' }}>
                    <span>ES: {Math.round(node.earliest_start / 60)}h</span>
                    <span>·</span>
                    <span>EF: {Math.round(node.earliest_finish / 60)}h</span>
                  </div>
                  <div style={{ fontSize: '0.68rem', color: isCritical ? '#f43f5e' : '#10b981', marginTop: '4px', fontWeight: 600 }}>
                    Slack: {slackHrs}h
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Full CPM Table */}
      {criticalPath && criticalPath.nodes.length > 0 && (
        <div className="glass-card" style={{ padding: '24px', marginBottom: '24px' }}>
          <div className="section-header">
            <AlertTriangle size={16} color="#f59e0b" />
            <span className="section-title">Critical Path Analysis Table</span>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
              <thead>
                <tr>
                  {['Task', 'Duration', 'ES', 'EF', 'LS', 'LF', 'Slack', 'Critical'].map(h => (
                    <th key={h} style={{
                      padding: '8px 12px', textAlign: 'left',
                      color: '#475569', fontWeight: 600, fontSize: '0.7rem',
                      textTransform: 'uppercase', letterSpacing: '0.05em',
                      borderBottom: '1px solid rgba(148,163,184,0.1)',
                    }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {criticalPath.nodes.map(node => (
                  <tr key={node.task_id} style={{
                    borderBottom: '1px solid rgba(148,163,184,0.06)',
                    background: node.is_critical ? 'rgba(244,63,94,0.04)' : 'transparent',
                  }}>
                    <td style={{ padding: '8px 12px', color: node.is_critical ? '#fda4af' : '#94a3b8', fontWeight: 500 }}>
                      {node.title}
                    </td>
                    <td style={{ padding: '8px 12px', color: '#64748b' }}>{node.estimated_duration}m</td>
                    <td style={{ padding: '8px 12px', color: '#64748b' }}>{Math.round(node.earliest_start)}m</td>
                    <td style={{ padding: '8px 12px', color: '#64748b' }}>{Math.round(node.earliest_finish)}m</td>
                    <td style={{ padding: '8px 12px', color: '#64748b' }}>{Math.round(node.latest_start)}m</td>
                    <td style={{ padding: '8px 12px', color: '#64748b' }}>{Math.round(node.latest_finish)}m</td>
                    <td style={{ padding: '8px 12px', color: node.slack <= 0 ? '#f43f5e' : '#10b981', fontWeight: 600 }}>
                      {node.slack}m
                    </td>
                    <td style={{ padding: '8px 12px' }}>
                      {node.is_critical ? (
                        <span style={{ color: '#f43f5e', fontWeight: 700, fontSize: '0.7rem' }}>● YES</span>
                      ) : (
                        <span style={{ color: '#475569', fontSize: '0.7rem' }}>—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Dependency Modal */}
      {showAddDep && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 1000,
          background: 'rgba(0,0,0,0.7)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          backdropFilter: 'blur(8px)',
        }} onClick={e => { if (e.target === e.currentTarget) setShowAddDep(false); }}>
          <div style={{
            background: '#0a1628', border: '1px solid rgba(99,102,241,0.3)',
            borderRadius: '20px', padding: '32px',
            width: '100%', maxWidth: '480px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#e2e8f0' }}>Add Task Dependency</h2>
              <button onClick={() => setShowAddDep(false)} style={{ background: 'none', border: 'none', color: '#475569', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            <div style={{
              padding: '12px 16px', marginBottom: '20px',
              background: 'rgba(99,102,241,0.06)',
              border: '1px solid rgba(99,102,241,0.2)',
              borderRadius: '10px',
              fontSize: '0.78rem', color: '#94a3b8',
            }}>
              Define: <strong style={{ color: '#a5b4fc' }}>Task A</strong> cannot start until <strong style={{ color: '#67e8f9' }}>Task B</strong> is complete.
            </div>

            <form onSubmit={handleAddDep} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label className="form-label">Task A (successor — must wait)</label>
                <select
                  className="input-field"
                  required
                  value={depForm.task_id}
                  onChange={e => setDepForm(f => ({ ...f, task_id: e.target.value }))}
                >
                  <option value="">Select task...</option>
                  {tasks.map(t => (
                    <option key={t.id} value={t.id}>{t.title}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="form-label">Task B (predecessor — must finish first)</label>
                <select
                  className="input-field"
                  required
                  value={depForm.depends_on_task_id}
                  onChange={e => setDepForm(f => ({ ...f, depends_on_task_id: e.target.value }))}
                >
                  <option value="">Select task...</option>
                  {tasks.filter(t => t.id !== depForm.task_id).map(t => (
                    <option key={t.id} value={t.id}>{t.title}</option>
                  ))}
                </select>
              </div>
              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button type="button" onClick={() => setShowAddDep(false)} className="btn-secondary" style={{ flex: 1 }}>Cancel</button>
                <button type="submit" className="btn-primary" style={{ flex: 2 }} disabled={saving}>
                  {saving ? 'Adding...' : 'Add Dependency'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
