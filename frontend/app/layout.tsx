import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from 'react-hot-toast';
import Sidebar from '@/components/Sidebar';

export const metadata: Metadata = {
  title: 'Chronos Engine | Predictive Time Optimization',
  description: 'AI-powered predictive time optimization system. Treat your time like a manufacturing pipeline with CPM, Monte Carlo simulations, and intelligent scheduling.',
  keywords: 'time management, productivity, scheduling, AI, optimization, task management',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
      </head>
      <body>
        <div style={{ display: 'flex', minHeight: '100vh', position: 'relative', zIndex: 1 }}>
          <Sidebar />
          <main style={{
            flex: 1,
            padding: '32px',
            overflowY: 'auto',
            maxHeight: '100vh',
            background: 'transparent',
          }}>
            {children}
          </main>
        </div>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#0d1e38',
              color: '#e2e8f0',
              border: '1px solid rgba(99, 102, 241, 0.3)',
              borderRadius: '12px',
            },
            success: {
              iconTheme: { primary: '#10b981', secondary: '#0d1e38' },
            },
            error: {
              iconTheme: { primary: '#f43f5e', secondary: '#0d1e38' },
            },
          }}
        />
      </body>
    </html>
  );
}
