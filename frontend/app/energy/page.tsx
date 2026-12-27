'use client';
import { useEffect, useState } from 'react';
import { Zap, Plus, Save } from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ReferenceLine
} from 'recharts';
import { getEnergyProfile, updateEnergyHour } from '@/lib/api';
import type { EnergyProfile } from '@/types';
import toast from 'react-hot-toast';

const HOUR_LABELS = [
  '12am', '1am', '2am', '3am', '4am', '5am', '6am', '7am', '8am', '9am', '10am', '11am',
  '12pm', '1pm', '2pm', '3pm', '4pm', '5pm', '6pm', '7pm', '8pm', '9pm', '10pm', '11pm'
];

const ENERGY_COLORS = (level: number) => {
  if (level >= 8) return '#10b981';
  if (level >= 6) return '#6366f1';
  if (level >= 4) return '#f59e0b';
  return '#ef4444';
};

const TASK_TYPE_RANGES = [
  { name: 'Deep Work / Creative', minEnergy: 7, color: '#8b5cf6' },
  { name: 'Strategic Meetings', minEnergy: 5, color: '#6366f1' },
  { name: 'Admin / Email', minEnergy: 3, color: '#06b6d4' },
  { name: 'Rest / Recovery', minEnergy: 0, color: '#475569' },
];

export default function EnergyPage() {
  const [profile, setProfile] = useState<EnergyProfile | null>(null);
  const [editValues, setEditValues] = useState<number[]>(Array(24).fill(5));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editMode, setEditMode] = useState(false);

  useEffect(() => { loadProfile(); }, []);

  const loadProfile = async () => {
    setLoading(true);
    try {
      const data = await getEnergyProfile();
      setProfile(data);
      const vals = Array(24).fill(5);
      data.profile.forEach(p => { vals[p.hour_of_day] = p.avg_energy; });
      setEditValues(vals);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await Promise.all(
        editValues.map((energy, hour) => updateEnergyHour(hour, energy, energy * 0.95))
      );
      toast.success('Energy profile saved!');
      setEditMode(false);
      loadProfile();
    } catch {
      toast.error('Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const chartData = editValues.map((energy, i) => ({
    hour: HOUR_LABELS[i],
    energy,
    focus: energy * 0.95,
  }));

  // Current hour
  const currentHour = new Date().getHours();
  const currentEnergy = editValues[currentHour];

  // Peak and trough
  const peakHour = editValues.indexOf(Math.max(...editValues));
  const troughHour = editValues.indexOf(Math.min(...editValues));

  return (
    <div style={{ maxWidth: '1200px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '28px' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#e2e8f0', letterSpacing: '-0.03em' }}>
            Energy Profile
          </h1>
          <p style={{ color: '#475569', fontSize: '0.8rem', marginTop: '4px' }}>
            Your biological rhythm — used to match tasks to optimal time slots
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          {editMode ? (
            <>
              <button onClick={() => { setEditMode(false); loadProfile(); }} className="btn-secondary">Cancel</button>
              <button onClick={handleSave} disabled={saving} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Save size={14} />
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </>
          ) : (
            <button onClick={() => setEditMode(true)} className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Zap size={14} />
              Edit Energy Profile
            </button>
          )}
        </div>
      </div>

      {/* Insight Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '14px', marginBottom: '24px' }}>
        <InsightCard label="Current Energy" value={`${currentEnergy.toFixed(1)}/10`} sub={HOUR_LABELS[currentHour]} color={ENERGY_COLORS(currentEnergy)} />
        <InsightCard label="Peak Hour" value={HOUR_LABELS[peakHour]} sub={`${editValues[peakHour].toFixed(1)}/10 energy`} color="#10b981" />
        <InsightCard label="Low Hour" value={HOUR_LABELS[troughHour]} sub={`${editValues[troughHour].toFixed(1)}/10 energy`} color="#ef4444" />
        <InsightCard
          label="Chronotype"
          value={peakHour < 12 ? 'Morning' : peakHour < 17 ? 'Intermediate' : 'Evening'}
          sub="Biological peak type"
          color="#8b5cf6"
        />
      </div>

      {/* Main Chart */}
      <div className="glass-card" style={{ padding: '24px', marginBottom: '24px' }}>
        <div className="section-header">
          <Zap size={16} color="#f59e0b" />
          <span className="section-title">24-Hour Energy Curve</span>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={chartData} margin={{ top: 10, right: 20, bottom: 5, left: -20 }}>
            <defs>
              <linearGradient id="energyGrad2" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="focusGrad2" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.08)" />
            <XAxis dataKey="hour" tick={{ fill: '#475569', fontSize: 10 }} interval={1} angle={-45} textAnchor="end" height={40} />
            <YAxis tick={{ fill: '#475569', fontSize: 10 }} domain={[0, 10]} />
            <ReferenceLine y={7} stroke="#10b981" strokeDasharray="4 4" label={{ value: 'Deep Work Zone', fill: '#10b981', fontSize: 10, position: 'insideTopRight' }} />
            <ReferenceLine y={4} stroke="#f59e0b" strokeDasharray="4 4" label={{ value: 'Admin Zone', fill: '#f59e0b', fontSize: 10, position: 'insideTopRight' }} />
            <ReferenceLine x={HOUR_LABELS[currentHour]} stroke="rgba(255,255,255,0.3)" strokeDasharray="2 2" label={{ value: 'Now', fill: '#94a3b8', fontSize: 9 }} />
            <Tooltip
              contentStyle={{ background: '#0d1e38', border: '1px solid rgba(99,102,241,0.3)', borderRadius: '10px', color: '#e2e8f0' }}
            />
            <Area type="monotone" dataKey="energy" stroke="#f59e0b" fill="url(#energyGrad2)" strokeWidth={2.5} name="Energy" dot={false} />
            <Area type="monotone" dataKey="focus" stroke="#6366f1" fill="url(#focusGrad2)" strokeWidth={2} name="Focus" dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Edit sliders */}
      {editMode && (
        <div className="glass-card" style={{ padding: '24px', marginBottom: '24px' }}>
          <div className="section-header">
            <span className="section-title">Adjust Hourly Energy Levels</span>
            <span style={{ marginLeft: 'auto', fontSize: '0.75rem', color: '#475569' }}>Drag sliders to customize your profile</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
            {editValues.map((val, hour) => (
              <div key={hour} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ fontSize: '0.7rem', color: '#475569', minWidth: '36px' }}>{HOUR_LABELS[hour]}</div>
                <input
                  type="range" min="0" max="10" step="0.5"
                  value={val}
                  onChange={e => {
                    const newVals = [...editValues];
                    newVals[hour] = Number(e.target.value);
                    setEditValues(newVals);
                  }}
                  style={{ flex: 1, accentColor: ENERGY_COLORS(val) }}
                />
                <div style={{
                  fontSize: '0.7rem', fontWeight: 700, color: ENERGY_COLORS(val),
                  minWidth: '24px', textAlign: 'right',
                }}>
                  {val.toFixed(1)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Task-Energy Matching Guide */}
      <div className="glass-card" style={{ padding: '24px' }}>
        <div className="section-header">
          <span className="section-title">Optimal Task Matching Guide</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
          {TASK_TYPE_RANGES.map(({ name, minEnergy, color }) => {
            const suitableHours = editValues
              .map((e, h) => ({ energy: e, hour: h }))
              .filter(({ energy }) => energy >= minEnergy)
              .map(({ hour }) => HOUR_LABELS[hour]);
            
            return (
              <div key={name} style={{
                padding: '14px', borderRadius: '10px',
                background: `${color}08`,
                border: `1px solid ${color}25`,
              }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: color, marginBottom: '6px' }}>{name}</div>
                <div style={{ fontSize: '0.72rem', color: '#475569', marginBottom: '8px' }}>
                  Requires energy ≥ {minEnergy}/10
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                  {suitableHours.slice(0, 8).map(h => (
                    <span key={h} style={{
                      fontSize: '0.65rem', padding: '2px 8px', borderRadius: '100px',
                      background: `${color}15`, color: color,
                    }}>{h}</span>
                  ))}
                  {suitableHours.length > 8 && (
                    <span style={{ fontSize: '0.65rem', color: '#475569' }}>+{suitableHours.length - 8} more</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function InsightCard({ label, value, sub, color }: { label: string; value: string; sub: string; color: string }) {
  return (
    <div className="stat-card">
      <div style={{ fontSize: '0.65rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '10px' }}>
        {label}
      </div>
      <div style={{ fontSize: '1.4rem', fontWeight: 800, color: color, letterSpacing: '-0.03em', marginBottom: '4px' }}>
        {value}
      </div>
      <div style={{ fontSize: '0.72rem', color: '#475569' }}>{sub}</div>
    </div>
  );
}
