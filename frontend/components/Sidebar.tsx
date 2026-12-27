'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, CheckSquare, Zap, GitBranch, 
  BarChart3, Calendar, Webhook, Settings, Brain, Activity
} from 'lucide-react';

const navItems = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/tasks', label: 'Tasks', icon: CheckSquare },
  { href: '/schedule', label: 'Schedule', icon: Calendar },
  { href: '/energy', label: 'Energy', icon: Zap },
  { href: '/dependencies', label: 'Task Graph', icon: GitBranch },
  { href: '/simulation', label: 'Monte Carlo', icon: Activity },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/webhooks', label: 'Automation', icon: Webhook },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside style={{
      width: '240px',
      minHeight: '100vh',
      background: 'rgba(10, 22, 40, 0.95)',
      borderRight: '1px solid rgba(99, 102, 241, 0.15)',
      padding: '24px 16px',
      display: 'flex',
      flexDirection: 'column',
      backdropFilter: 'blur(20px)',
      position: 'sticky',
      top: 0,
      zIndex: 100,
      flexShrink: 0,
    }}>
      {/* Logo */}
      <div style={{ marginBottom: '32px', padding: '0 4px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
          <div style={{
            width: '36px', height: '36px',
            background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
            borderRadius: '10px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 0 20px rgba(99, 102, 241, 0.4)',
          }}>
            <Brain size={20} color="white" />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1rem', color: '#e2e8f0', letterSpacing: '-0.02em' }}>
              Chronos
            </div>
            <div style={{ fontWeight: 400, fontSize: '0.6rem', color: '#6366f1', letterSpacing: '0.15em', textTransform: 'uppercase' }}>
              Engine
            </div>
          </div>
        </div>
        <div style={{
          height: '1px',
          background: 'linear-gradient(90deg, rgba(99,102,241,0.4), transparent)',
          marginTop: '16px',
        }} />
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <div style={{ fontSize: '0.65rem', fontWeight: 700, color: '#475569', letterSpacing: '0.1em', textTransform: 'uppercase', padding: '0 8px', marginBottom: '8px' }}>
          Navigation
        </div>
        {navItems.map(({ href, label, icon: Icon }) => {
          const isActive = pathname === href;
          return (
            <Link key={href} href={href} className={`nav-item ${isActive ? 'active' : ''}`}>
              <Icon size={16} style={{ flexShrink: 0 }} />
              <span>{label}</span>
              {isActive && (
                <div style={{
                  marginLeft: 'auto',
                  width: '6px', height: '6px',
                  borderRadius: '50%',
                  background: '#6366f1',
                  boxShadow: '0 0 8px rgba(99,102,241,0.8)',
                }} />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div style={{
        borderTop: '1px solid rgba(148, 163, 184, 0.1)',
        paddingTop: '16px',
        fontSize: '0.7rem',
        color: '#475569',
        textAlign: 'center',
      }}>
        <div style={{ marginBottom: '4px', fontWeight: 600 }}>Chronos Engine v1.0</div>
        <div>Predictive Time Ops</div>
      </div>
    </aside>
  );
}
