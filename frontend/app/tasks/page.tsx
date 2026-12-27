'use client';
import { useEffect, useState } from 'react';
import { Plus, Trash2, Edit3, CheckCircle, Clock, Brain, AlertCircle, X, Filter, ChevronDown } from 'lucide-react';
import { getTasks, createTask, updateTask, deleteTask } from '@/lib/api';
import type { Task, TaskType, TaskStatus } from '@/types';
import toast from 'react-hot-toast';

const TASK_TYPES: TaskType[] = ['work', 'creative', 'admin', 'meeting', 'learning'];
const STATUS_OPTIONS: TaskStatus[] = ['pending', 'in_progress', 'completed', 'cancelled'];

const TYPE_COLORS: Record<string, string> = {
  work: '#6366f1', creative: '#8b5cf6', admin: '#06b6d4',
  meeting: '#f59e0b', learning: '#10b981',
};

const STATUS_COLORS: Record<string, string> = {
  pending: '#6366f1', in_progress: '#f59e0b',
  completed: '#10b981', cancelled: '#475569',
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  pending: <Clock size={12} />,
  in_progress: <AlertCircle size={12} />,
  completed: <CheckCircle size={12} />,
  cancelled: <X size={12} />,
};

const DEFAULT_FORM = {
  title: '',
  description: '',
  estimated_duration: 60,
  brain_power_required: 5,
  deadline: '',
  task_type: 'work' as TaskType,
  color: '#6366f1',
  tags: '',
};

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editTask, setEditTask] = useState<Task | null>(null);
  const [form, setForm] = useState(DEFAULT_FORM);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [saving, setSaving] = useState(false);

  useEffect(() => { loadTasks(); }, []);

  const loadTasks = async () => {
    setLoading(true);
    try {
      const data = await getTasks();
      setTasks(data);
    } finally {
      setLoading(false);
    }
  };

  const openCreate = () => {
    setEditTask(null);
    setForm(DEFAULT_FORM);
    setShowModal(true);
  };

  const openEdit = (task: Task) => {
    setEditTask(task);
    setForm({
      title: task.title,
      description: task.description || '',
      estimated_duration: task.estimated_duration,
      brain_power_required: task.brain_power_required,
      deadline: task.deadline ? task.deadline.split('T')[0] : '',
      task_type: task.task_type as TaskType,
      color: task.color,
      tags: (task.tags || []).join(', '),
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title: form.title,
        description: form.description || undefined,
        estimated_duration: Number(form.estimated_duration),
        brain_power_required: Number(form.brain_power_required),
        deadline: form.deadline ? new Date(form.deadline).toISOString() : undefined,
        task_type: form.task_type,
        color: form.color,
        tags: form.tags ? form.tags.split(',').map(t => t.trim()).filter(Boolean) : undefined,
      };

      if (editTask) {
        await updateTask(editTask.id, payload);
        toast.success('Task updated!');
      } else {
        await createTask(payload);
        toast.success('Task created!');
      }
      setShowModal(false);
      loadTasks();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Failed to save task');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this task?')) return;
    try {
      await deleteTask(id);
      toast.success('Task deleted');
      loadTasks();
    } catch {
      toast.error('Failed to delete');
    }
  };

  const handleStatusChange = async (task: Task, status: TaskStatus) => {
    try {
      await updateTask(task.id, { status });
      toast.success(`Task ${status.replace('_', ' ')}`);
      loadTasks();
    } catch {
      toast.error('Failed to update status');
    }
  };

  const filtered = tasks.filter(t => {
    if (filterStatus !== 'all' && t.status !== filterStatus) return false;
    if (filterType !== 'all' && t.task_type !== filterType) return false;
    return true;
  });

  return (
    <div style={{ maxWidth: '1200px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '28px' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#e2e8f0', letterSpacing: '-0.03em' }}>
            Task Pipeline
          </h1>
          <p style={{ color: '#475569', fontSize: '0.8rem', marginTop: '4px' }}>
            {tasks.length} total tasks • {tasks.filter(t => t.status === 'pending').length} pending
          </p>
        </div>
        <button onClick={openCreate} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Plus size={16} />
          New Task
        </button>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginRight: '8px', color: '#475569', fontSize: '0.8rem' }}>
          <Filter size={14} />
          Filter:
        </div>
        {['all', ...STATUS_OPTIONS].map(s => (
          <button
            key={s}
            onClick={() => setFilterStatus(s)}
            style={{
              padding: '4px 12px',
              borderRadius: '100px',
              fontSize: '0.75rem',
              fontWeight: 600,
              border: '1px solid',
              cursor: 'pointer',
              transition: 'all 0.2s',
              borderColor: filterStatus === s ? STATUS_COLORS[s] || '#6366f1' : 'rgba(148,163,184,0.2)',
              background: filterStatus === s ? `${STATUS_COLORS[s] || '#6366f1'}15` : 'transparent',
              color: filterStatus === s ? STATUS_COLORS[s] || '#a5b4fc' : '#64748b',
            }}
          >
            {s === 'all' ? 'All' : s.replace('_', ' ')}
          </button>
        ))}
        <div style={{ width: '1px', background: 'rgba(148,163,184,0.1)', margin: '0 4px' }} />
        {['all', ...TASK_TYPES].map(t => (
          <button
            key={t}
            onClick={() => setFilterType(t)}
            style={{
              padding: '4px 12px',
              borderRadius: '100px',
              fontSize: '0.75rem',
              fontWeight: 600,
              border: '1px solid',
              cursor: 'pointer',
              transition: 'all 0.2s',
              borderColor: filterType === t ? TYPE_COLORS[t] || '#6366f1' : 'rgba(148,163,184,0.2)',
              background: filterType === t ? `${TYPE_COLORS[t] || '#6366f1'}15` : 'transparent',
              color: filterType === t ? TYPE_COLORS[t] || '#a5b4fc' : '#64748b',
            }}
          >
            {t === 'all' ? 'All Types' : t}
          </button>
        ))}
      </div>

      {/* Task List */}
      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {[1,2,3].map(i => (
            <div key={i} className="shimmer" style={{ height: '80px', borderRadius: '12px' }} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div style={{
          textAlign: 'center', padding: '60px 20px',
          color: '#475569', fontSize: '0.875rem',
        }}>
          <div style={{ fontSize: '2rem', marginBottom: '12px' }}>📭</div>
          No tasks found. Create your first task!
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {filtered.map(task => (
            <TaskCard
              key={task.id}
              task={task}
              onEdit={() => openEdit(task)}
              onDelete={() => handleDelete(task.id)}
              onStatusChange={(s) => handleStatusChange(task, s)}
            />
          ))}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 1000,
          background: 'rgba(0,0,0,0.7)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          backdropFilter: 'blur(8px)',
        }} onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}>
          <div style={{
            background: '#0a1628',
            border: '1px solid rgba(99,102,241,0.3)',
            borderRadius: '20px',
            padding: '32px',
            width: '100%', maxWidth: '560px',
            maxHeight: '90vh',
            overflowY: 'auto',
            animation: 'fadeInUp 0.3s ease',
          }}>
            <style>{`@keyframes fadeInUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }`}</style>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#e2e8f0' }}>
                {editTask ? 'Edit Task' : 'New Task'}
              </h2>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', color: '#475569', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label className="form-label">Title *</label>
                <input
                  className="input-field"
                  required
                  placeholder="e.g. Write technical spec document"
                  value={form.title}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                />
              </div>

              <div>
                <label className="form-label">Description</label>
                <textarea
                  className="input-field"
                  rows={3}
                  placeholder="Task details..."
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  style={{ resize: 'vertical', minHeight: '72px' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label className="form-label">Duration (minutes) *</label>
                  <input
                    className="input-field"
                    type="number"
                    required
                    min="1"
                    value={form.estimated_duration}
                    onChange={e => setForm(f => ({ ...f, estimated_duration: Number(e.target.value) }))}
                  />
                </div>
                <div>
                  <label className="form-label">Task Type</label>
                  <select
                    className="input-field"
                    value={form.task_type}
                    onChange={e => setForm(f => ({ ...f, task_type: e.target.value as TaskType, color: TYPE_COLORS[e.target.value] || '#6366f1' }))}
                  >
                    {TASK_TYPES.map(t => (
                      <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="form-label">Brain Power Required: {form.brain_power_required}/10</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <span style={{ fontSize: '0.75rem', color: '#475569' }}>1</span>
                  <input
                    type="range" min="1" max="10" step="1"
                    value={form.brain_power_required}
                    onChange={e => setForm(f => ({ ...f, brain_power_required: Number(e.target.value) }))}
                    style={{ flex: 1, accentColor: '#6366f1' }}
                  />
                  <span style={{ fontSize: '0.75rem', color: '#475569' }}>10</span>
                  <Brain size={14} color={`hsl(${240 + form.brain_power_required * 5}, 70%, 60%)`} />
                </div>
              </div>

              <div>
                <label className="form-label">Deadline</label>
                <input
                  className="input-field"
                  type="date"
                  value={form.deadline}
                  onChange={e => setForm(f => ({ ...f, deadline: e.target.value }))}
                />
              </div>

              <div>
                <label className="form-label">Tags (comma separated)</label>
                <input
                  className="input-field"
                  placeholder="urgent, q2, product"
                  value={form.tags}
                  onChange={e => setForm(f => ({ ...f, tags: e.target.value }))}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary" style={{ flex: 1 }}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" style={{ flex: 2 }} disabled={saving}>
                  {saving ? 'Saving...' : editTask ? 'Update Task' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function TaskCard({ task, onEdit, onDelete, onStatusChange }: {
  task: Task;
  onEdit: () => void;
  onDelete: () => void;
  onStatusChange: (s: TaskStatus) => void;
}) {
  const [showMenu, setShowMenu] = useState(false);
  const typeColor = TYPE_COLORS[task.task_type] || '#6366f1';
  const statusColor = STATUS_COLORS[task.status] || '#6366f1';
  const priorityBg = task.priority_score >= 70 ? '#f43f5e' : task.priority_score >= 40 ? '#f59e0b' : '#10b981';
  const isCompleted = task.status === 'completed';

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: '4px 1fr auto',
      gap: '0',
      background: '#0d1e38',
      border: '1px solid rgba(148,163,184,0.1)',
      borderRadius: '12px',
      overflow: 'hidden',
      transition: 'all 0.2s',
      opacity: isCompleted ? 0.65 : 1,
    }}>
      {/* Color strip */}
      <div style={{ background: task.color || typeColor }} />

      {/* Content */}
      <div style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', gap: '16px' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
            <span style={{
              fontSize: '0.875rem', fontWeight: 600, color: isCompleted ? '#64748b' : '#e2e8f0',
              textDecoration: isCompleted ? 'line-through' : 'none',
            }}>
              {task.title}
            </span>
            <span className="badge" style={{ background: `${typeColor}15`, color: typeColor, border: `1px solid ${typeColor}30`, fontSize: '0.65rem' }}>
              {task.task_type}
            </span>
            <span className="badge" style={{ background: `${statusColor}15`, color: statusColor, border: `1px solid ${statusColor}30`, fontSize: '0.65rem' }}>
              {STATUS_ICONS[task.status]} {task.status.replace('_', ' ')}
            </span>
          </div>
          <div style={{ display: 'flex', gap: '16px', fontSize: '0.74rem', color: '#64748b' }}>
            <span>⏱ {task.estimated_duration}min</span>
            <span>🧠 {task.brain_power_required}/10</span>
            {task.deadline && <span>📅 {new Date(task.deadline).toLocaleDateString()}</span>}
            {task.scheduled_start && <span>🗓 {new Date(task.scheduled_start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}
            <span style={{ color: priorityBg, fontWeight: 600 }}>⚡ {Math.round(task.priority_score)}</span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '0 12px' }}>
        {/* Status dropdown */}
        <div style={{ position: 'relative' }}>
          <button
            onClick={() => setShowMenu(!showMenu)}
            style={{ background: 'none', border: 'none', color: '#475569', cursor: 'pointer', padding: '6px', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '2px' }}
          >
            <CheckCircle size={15} />
            <ChevronDown size={10} />
          </button>
          {showMenu && (
            <div style={{
              position: 'absolute', right: 0, top: '100%', zIndex: 10,
              background: '#0a1628',
              border: '1px solid rgba(99,102,241,0.25)',
              borderRadius: '10px',
              padding: '6px',
              minWidth: '140px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.4)',
            }}>
              {STATUS_OPTIONS.map(s => (
                <button
                  key={s}
                  onClick={() => { onStatusChange(s); setShowMenu(false); }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '8px',
                    width: '100%', padding: '7px 10px',
                    background: task.status === s ? `${STATUS_COLORS[s]}15` : 'none',
                    border: 'none', borderRadius: '6px',
                    color: STATUS_COLORS[s] || '#94a3b8',
                    fontSize: '0.78rem', fontWeight: 500, cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  {STATUS_ICONS[s]}
                  {s.replace('_', ' ')}
                </button>
              ))}
            </div>
          )}
        </div>
        <button onClick={onEdit} style={{ background: 'none', border: 'none', color: '#475569', cursor: 'pointer', padding: '6px', borderRadius: '6px' }}>
          <Edit3 size={15} />
        </button>
        <button onClick={onDelete} style={{ background: 'none', border: 'none', color: '#475569', cursor: 'pointer', padding: '6px', borderRadius: '6px' }}>
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  );
}
