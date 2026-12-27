'use client';
import { useEffect, useState } from 'react';
import { BarChart3, TrendingUp, TrendingDown, Clock, Target } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Cell, LineChart, Line, Legend
} from 'recharts';
import { getFullAnalytics, getAnalyticsSummary } from '@/lib/api';
import type { AnalyticsSummary } from '@/types';

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState<any>(null);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [a, s] = await Promise.all([getFullAnalytics(), getAnalyticsSummary()]);
      setAnalytics(a);
      setSummary(s);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh' }}>
        <div style={{ textAlign: 'center', color: '#475569' }}>Loading analytics...</div>
      </div>
    );
  }

  const taskTypeData = Object.entries(analytics?.by_task_type || {}).map(([type, data]: [string, any]) => ({
    type,
    estimated: data.total_estimated_hours,
    actual: data.total_actual_hours || 0,
    avg_variance: data.avg_variance_pct || 0,
    count: data.count,
  }));

  const varianceData = (analytics?.task_details || [])
    .filter((t: any) => t.variance_percentage !== null)
    .slice(0, 10)
    .map((t: any) => ({
      name: t.title.length > 20 ? t.title.slice(0, 20) + '...' : t.title,
      variance: t.variance_percentage,
      onTime: t.on_time,
    }));

  const TYPE_COLORS: Record<string, string> = {
    work: '#6366f1', creative: '#8b5cf6', admin: '#06b6d4',
    meeting: '#f59e0b', learning: '#10b981',
  };

  return (
    <div style={{ maxWidth: '1200px' }}>
      <div style={{ marginBottom: '28px' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#e2e8f0', letterSpacing: '-0.03em' }}>
          Analytics & Insights
        </h1>
        <p style={{ color: '#475569', fontSize: '0.8rem', marginTop: '4px' }}>
          Time variance analysis and productivity patterns
        </p>
      </div>

      {/* Key Metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px', marginBottom: '24px' }}>
        {[
          {
            label: 'Completion Rate',
            value: `${Math.round((summary?.completion_rate || 0) * 100)}%`,
            icon: <Target size={16} color="#10b981" />,
            color: '#10b981',
            sub: `${summary?.completed}/${summary?.total_tasks} tasks`,
          },
          {
            label: 'Avg Time Variance',
            value: analytics?.avg_variance_percentage !== null
              ? `${analytics?.avg_variance_percentage > 0 ? '+' : ''}${analytics?.avg_variance_percentage?.toFixed(1)}%`
              : 'N/A',
            icon: analytics?.avg_variance_percentage > 0 ? <TrendingUp size={16} color="#f43f5e" /> : <TrendingDown size={16} color="#10b981" />,
            color: analytics?.avg_variance_percentage > 0 ? '#f43f5e' : '#10b981',
            sub: 'vs estimated time',
          },
          {
            label: 'Time Saved',
            value: `${Math.round(analytics?.time_savings_minutes / 60 * 10) / 10}h`,
            icon: <Clock size={16} color="#6366f1" />,
            color: '#6366f1',
            sub: 'completed under estimate',
          },
          {
            label: 'Pending Hours',
            value: `${summary?.total_pending_hours}h`,
            icon: <BarChart3 size={16} color="#f59e0b" />,
            color: '#f59e0b',
            sub: 'remaining workload',
          },
        ].map(({ label, value, icon, color, sub }) => (
          <div key={label} className="stat-card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
              <div style={{ width: '34px', height: '34px', background: `${color}15`, border: `1px solid ${color}30`, borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {icon}
              </div>
            </div>
            <div style={{ fontSize: '1.6rem', fontWeight: 800, color, letterSpacing: '-0.04em' }}>{value}</div>
            <div style={{ fontSize: '0.7rem', color: '#475569', marginTop: '4px', fontWeight: 500 }}>{label}</div>
            <div style={{ fontSize: '0.68rem', color: '#374151', marginTop: '3px' }}>{sub}</div>
          </div>
        ))}
      </div>

      {/* Charts row */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '24px' }}>
        {/* Time by type */}
        <div className="glass-card" style={{ padding: '24px' }}>
          <div className="section-header">
            <BarChart3 size={16} color="#6366f1" />
            <span className="section-title">Estimated vs Actual by Type</span>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={taskTypeData} margin={{ top: 5, right: 10, bottom: 5, left: -20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
              <XAxis dataKey="type" tick={{ fill: '#475569', fontSize: 10 }} />
              <YAxis tick={{ fill: '#475569', fontSize: 10 }} />
              <Tooltip
                contentStyle={{ background: '#0d1e38', border: '1px solid rgba(99,102,241,0.3)', borderRadius: '10px', color: '#e2e8f0' }}
                formatter={(v: any) => [`${v}h`, '']}
              />
              <Legend formatter={(v) => <span style={{ color: '#94a3b8', fontSize: '0.75rem' }}>{v}</span>} />
              <Bar dataKey="estimated" name="Estimated (h)" fill="#6366f1" radius={[3, 3, 0, 0]} opacity={0.6} />
              <Bar dataKey="actual" name="Actual (h)" fill="#10b981" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Variance chart */}
        <div className="glass-card" style={{ padding: '24px' }}>
          <div className="section-header">
            <TrendingUp size={16} color="#f43f5e" />
            <span className="section-title">Task Duration Variance (%)</span>
          </div>
          {varianceData.length === 0 ? (
            <div style={{ color: '#475569', fontSize: '0.8rem', textAlign: 'center', padding: '60px 0' }}>
              Complete tasks to see variance analysis
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={varianceData} margin={{ top: 5, right: 10, bottom: 20, left: -20 }} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" horizontal={false} />
                <XAxis type="number" tick={{ fill: '#475569', fontSize: 10 }} tickFormatter={v => `${v}%`} />
                <YAxis type="category" dataKey="name" tick={{ fill: '#94a3b8', fontSize: 9 }} width={120} />
                <Tooltip
                  contentStyle={{ background: '#0d1e38', border: '1px solid rgba(99,102,241,0.3)', borderRadius: '10px', color: '#e2e8f0' }}
                  formatter={(v: any) => [`${v.toFixed(1)}%`, 'Variance']}
                />
                <Bar dataKey="variance" radius={[0, 3, 3, 0]}>
                  {varianceData.map((entry: any, i: number) => (
                    <Cell key={i} fill={entry.variance > 0 ? '#f43f5e' : '#10b981'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Task details table */}
      <div className="glass-card" style={{ padding: '24px' }}>
        <div className="section-header">
          <span className="section-title">Task Performance Details</span>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
            <thead>
              <tr>
                {['Task', 'Type', 'Estimated', 'Actual', 'Variance', 'On Time'].map(h => (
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
              {(analytics?.task_details || []).map((t: any) => (
                <tr key={t.task_id} style={{ borderBottom: '1px solid rgba(148,163,184,0.06)' }}>
                  <td style={{ padding: '8px 12px', color: '#94a3b8', fontWeight: 500 }}>{t.title}</td>
                  <td style={{ padding: '8px 12px' }}>
                    <span style={{ color: TYPE_COLORS[t.task_type] || '#6366f1', fontSize: '0.72rem', fontWeight: 600 }}>
                      {t.task_type}
                    </span>
                  </td>
                  <td style={{ padding: '8px 12px', color: '#64748b' }}>{t.estimated_duration}m</td>
                  <td style={{ padding: '8px 12px', color: '#64748b' }}>{t.actual_duration ? `${t.actual_duration}m` : '—'}</td>
                  <td style={{ padding: '8px 12px' }}>
                    {t.variance_percentage !== null ? (
                      <span style={{ color: t.variance_percentage > 0 ? '#f43f5e' : '#10b981', fontWeight: 600 }}>
                        {t.variance_percentage > 0 ? '+' : ''}{t.variance_percentage?.toFixed(1)}%
                      </span>
                    ) : '—'}
                  </td>
                  <td style={{ padding: '8px 12px' }}>
                    {t.on_time === null ? '—'
                      : t.on_time
                        ? <span style={{ color: '#10b981', fontWeight: 600 }}>✓ Yes</span>
                        : <span style={{ color: '#f43f5e', fontWeight: 600 }}>✗ No</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {(!analytics?.task_details || analytics.task_details.length === 0) && (
            <div style={{ color: '#475569', fontSize: '0.8rem', textAlign: 'center', padding: '40px' }}>
              No tasks yet. Start adding tasks to see analytics.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
