'use client';
import { useEffect, useState } from 'react';
import { Activity, TrendingUp, AlertTriangle, CheckCircle, BarChart2, Info } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, Cell, ReferenceLine
} from 'recharts';
import { runSimulation, getLatestSimulation, getSimulationHistory } from '@/lib/api';
import type { SimulationResult } from '@/types';
import toast from 'react-hot-toast';

const RISK_CONFIG: Record<string, { color: string; bg: string; label: string }> = {
  low: { color: '#10b981', bg: 'rgba(16,185,129,0.1)', label: 'Low Risk' },
  medium: { color: '#f59e0b', bg: 'rgba(245,158,11,0.1)', label: 'Medium Risk' },
  high: { color: '#f97316', bg: 'rgba(249,115,22,0.1)', label: 'High Risk' },
  critical: { color: '#ef4444', bg: 'rgba(239,68,68,0.1)', label: 'Critical Risk' },
};

export default function SimulationPage() {
  const [latest, setLatest] = useState<SimulationResult | null>(null);
  const [history, setHistory] = useState<SimulationResult[]>([]);
  const [running, setRunning] = useState(false);
  const [iterations, setIterations] = useState(5000);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [lat, hist] = await Promise.all([
        getLatestSimulation().catch(() => null),
        getSimulationHistory(),
      ]);
      setLatest(lat);
      setHistory(hist);
    } catch (e) {
      console.error(e);
    }
  };

  const handleRun = async () => {
    setRunning(true);
    try {
      const result = await runSimulation(iterations);
      setLatest(result);
      toast.success(`Simulation complete! ${Math.round(result.success_probability * 100)}% success rate`);
      const hist = await getSimulationHistory();
      setHistory(hist);
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Simulation failed');
    } finally {
      setRunning(false);
    }
  };

  const risk = latest ? RISK_CONFIG[latest.risk_level] || RISK_CONFIG.medium : null;
  const successPct = latest ? Math.round(latest.success_probability * 100) : 0;

  const histData = history.map((h, i) => ({
    run: `Run ${history.length - i}`,
    success: Math.round(h.success_probability * 100),
    risk: h.risk_level,
  })).reverse();

  const histogram = latest?.simulation_data?.histogram || [];

  return (
    <div style={{ maxWidth: '1200px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '28px' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#e2e8f0', letterSpacing: '-0.03em' }}>
            Monte Carlo Simulation
          </h1>
          <p style={{ color: '#475569', fontSize: '0.8rem', marginTop: '4px' }}>
            Probabilistic completion analysis across {iterations.toLocaleString()} iterations
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label className="form-label" style={{ margin: 0 }}>Iterations:</label>
            <select
              className="input-field"
              style={{ width: 'auto', padding: '6px 12px' }}
              value={iterations}
              onChange={e => setIterations(Number(e.target.value))}
            >
              <option value={1000}>1,000</option>
              <option value={5000}>5,000</option>
              <option value={10000}>10,000</option>
              <option value={50000}>50,000</option>
            </select>
          </div>
          <button
            onClick={handleRun}
            disabled={running}
            className="btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
          >
            <Activity size={15} style={{ animation: running ? 'pulse 1s infinite' : 'none' }} />
            {running ? 'Simulating...' : 'Run Simulation'}
          </button>
        </div>
      </div>

      {/* How it works */}
      <div style={{
        background: 'rgba(99,102,241,0.06)',
        border: '1px solid rgba(99,102,241,0.2)',
        borderRadius: '12px',
        padding: '14px 18px',
        marginBottom: '24px',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        fontSize: '0.8rem',
        color: '#94a3b8',
      }}>
        <Info size={16} color="#6366f1" style={{ flexShrink: 0 }} />
        <span>
          Monte Carlo simulation samples task durations from PERT distributions based on historical variance. 
          Each iteration computes total project completion time respecting task dependencies (DAG). 
          Results show success probability against your earliest deadline.
        </span>
      </div>

      {!latest && !running ? (
        <div style={{
          textAlign: 'center', padding: '80px 20px',
          color: '#475569',
        }}>
          <div style={{ fontSize: '3rem', marginBottom: '16px' }}>🎲</div>
          <div style={{ fontSize: '1rem', fontWeight: 600, color: '#94a3b8', marginBottom: '8px' }}>No simulation run yet</div>
          <div style={{ fontSize: '0.8rem', marginBottom: '24px' }}>Run your first simulation to see completion probability analysis</div>
          <button onClick={handleRun} className="btn-primary" style={{ margin: '0 auto' }}>
            Run First Simulation
          </button>
        </div>
      ) : (
        <>
          {/* Main Stats */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
            {/* Success Meter */}
            <div className="glass-card" style={{ padding: '24px', gridColumn: 'span 1' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '12px' }}>
                Success Probability
              </div>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '12px' }}>
                <svg width="100" height="100" viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(148,163,184,0.1)" strokeWidth="8" />
                  <circle
                    cx="50" cy="50" r="42"
                    fill="none"
                    stroke={risk?.color || '#6366f1'}
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * 42}`}
                    strokeDashoffset={`${2 * Math.PI * 42 * (1 - successPct / 100)}`}
                    transform="rotate(-90 50 50)"
                    style={{ filter: `drop-shadow(0 0 8px ${risk?.color || '#6366f1'})` }}
                  />
                  <text x="50" y="55" textAnchor="middle" fill={risk?.color || '#6366f1'} fontSize="18" fontWeight="800">
                    {successPct}%
                  </text>
                </svg>
              </div>
              <div style={{
                textAlign: 'center', fontSize: '0.75rem', fontWeight: 700,
                color: risk?.color || '#6366f1',
                background: risk?.bg || 'rgba(99,102,241,0.1)',
                padding: '4px 12px', borderRadius: '100px',
              }}>
                {risk?.label || 'Unknown'}
              </div>
            </div>

            {/* Percentiles */}
            {[
              { label: 'P10 Completion', value: latest?.p10_completion, sub: '10% chance done by', color: '#10b981' },
              { label: 'P50 Completion', value: latest?.p50_completion, sub: 'Median estimate', color: '#6366f1' },
              { label: 'P90 Completion', value: latest?.p90_completion, sub: '90% chance done by', color: '#f43f5e' },
            ].map(({ label, value, sub, color }) => (
              <div key={label} className="glass-card" style={{ padding: '24px' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '12px' }}>
                  {label}
                </div>
                <div style={{ fontSize: '1.1rem', fontWeight: 800, color: color, marginBottom: '4px' }}>
                  {value ? new Date(value).toLocaleDateString('en', { month: 'short', day: 'numeric' }) : '—'}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#475569' }}>
                  {value ? new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                </div>
                <div style={{ fontSize: '0.7rem', color: '#475569', marginTop: '8px' }}>{sub}</div>
              </div>
            ))}
          </div>

          {/* Charts */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '24px' }}>
            {/* Histogram */}
            <div className="glass-card" style={{ padding: '24px' }}>
              <div className="section-header">
                <BarChart2 size={16} color="#6366f1" />
                <span className="section-title">Completion Time Distribution</span>
              </div>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={histogram} margin={{ top: 5, right: 5, bottom: 5, left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
                  <XAxis dataKey="bucket_start" tick={{ fill: '#475569', fontSize: 9 }}
                    tickFormatter={(v) => `${Math.round(v/60)}h`} />
                  <YAxis tick={{ fill: '#475569', fontSize: 9 }} />
                  <Tooltip
                    contentStyle={{ background: '#0d1e38', border: '1px solid rgba(99,102,241,0.3)', borderRadius: '10px', color: '#e2e8f0' }}
                    formatter={(v) => [`${v} scenarios`, 'Count']}
                    labelFormatter={(v) => `~${Math.round(Number(v)/60)}h`}
                  />
                  <Bar dataKey="count" fill="#6366f1" radius={[3, 3, 0, 0]}>
                    {histogram.map((_, i) => (
                      <Cell key={i} fill={`hsl(${240 + i * 5}, 60%, ${50 + i * 1}%)`} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* History trend */}
            <div className="glass-card" style={{ padding: '24px' }}>
              <div className="section-header">
                <TrendingUp size={16} color="#10b981" />
                <span className="section-title">Success Probability Trend</span>
              </div>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={histData} margin={{ top: 5, right: 5, bottom: 5, left: -20 }}>
                  <defs>
                    <linearGradient id="successGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
                  <XAxis dataKey="run" tick={{ fill: '#475569', fontSize: 9 }} />
                  <YAxis tick={{ fill: '#475569', fontSize: 9 }} domain={[0, 100]} />
                  <ReferenceLine y={85} stroke="#10b981" strokeDasharray="3 3" label={{ value: 'Safe', fill: '#10b981', fontSize: 10 }} />
                  <ReferenceLine y={50} stroke="#f59e0b" strokeDasharray="3 3" label={{ value: 'Risky', fill: '#f59e0b', fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{ background: '#0d1e38', border: '1px solid rgba(99,102,241,0.3)', borderRadius: '10px', color: '#e2e8f0' }}
                    formatter={(v) => [`${v}%`, 'Success Probability']}
                  />
                  <Area type="monotone" dataKey="success" stroke="#10b981" fill="url(#successGrad)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Task Risk Contributions */}
          {latest?.simulation_data?.task_risk_contributions && (
            <div className="glass-card" style={{ padding: '24px' }}>
              <div className="section-header">
                <AlertTriangle size={16} color="#f43f5e" />
                <span className="section-title">Task Risk Contributions</span>
                <span style={{ marginLeft: 'auto', fontSize: '0.75rem', color: '#475569' }}>
                  Top schedule risks from duration variance
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {latest.simulation_data.task_risk_contributions.slice(0, 6).map((t, i) => {
                  const riskColor = t.risk_contribution > 50 ? '#ef4444' : t.risk_contribution > 25 ? '#f97316' : '#f59e0b';
                  return (
                    <div key={t.task_id} style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{ width: '20px', fontSize: '0.72rem', color: '#475569', fontWeight: 600 }}>#{i + 1}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginBottom: '4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {t.title}
                        </div>
                        <div className="progress-bar">
                          <div style={{ height: '100%', width: `${t.risk_contribution}%`, background: riskColor, borderRadius: '100px', transition: 'width 0.5s ease' }} />
                        </div>
                      </div>
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, color: riskColor, minWidth: '45px', textAlign: 'right' }}>
                        {t.risk_contribution}%
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
