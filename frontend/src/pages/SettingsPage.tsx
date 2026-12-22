import { useState } from 'react';
import { Bot, Database, RefreshCw, ShieldCheck, UserCircle2 } from 'lucide-react';
import { Badge, Button } from '../components/common/UI';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api } from '../services/api';

export function SettingsPage() {
  const { user, dataMode, aiConfigured, aiModel } = useAuth();
  const { showToast } = useToast();
  const [resetting, setResetting] = useState(false);

  const handleReset = async () => {
    if (!window.confirm('Reset the demo timetable, disruptions, history, and notices back to the official initial state?')) {
      return;
    }
    setResetting(true);
    try {
      const res = await api.resetDemoData();
      showToast('Demo Reset Complete', res.message);
    } catch (err) {
      showToast('Reset Unavailable', err instanceof Error ? err.message : 'Cannot reset right now.', 'error');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#193451] sm:text-3xl">Settings & System Status</h1>
        <p className="mt-1 text-sm text-[#71839B]">
          Review your coordinator profile, database mode, and Gemini AI configuration.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile */}
        <div className="cr-card p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#397FC1]">
              <UserCircle2 className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#193451]">Coordinator Profile</h2>
              <p className="text-xs text-[#71839B]">Active session identity</p>
            </div>
          </div>

          <div className="mt-5 space-y-3 text-sm">
            <div className="flex justify-between rounded-xl bg-[#F4F8FF] px-4 py-2.5">
              <span className="text-[#71839B]">Name</span>
              <span className="font-semibold text-[#193451]">{user?.fullName}</span>
            </div>
            <div className="flex justify-between rounded-xl bg-[#F4F8FF] px-4 py-2.5">
              <span className="text-[#71839B]">Email</span>
              <span className="font-semibold text-[#193451]">{user?.email}</span>
            </div>
            <div className="flex justify-between rounded-xl bg-[#F4F8FF] px-4 py-2.5">
              <span className="text-[#71839B]">Department</span>
              <span className="font-semibold text-[#193451]">{user?.department}</span>
            </div>
            <div className="flex justify-between rounded-xl bg-[#F4F8FF] px-4 py-2.5">
              <span className="text-[#71839B]">Session Type</span>
              <Badge variant={user?.isDemo ? 'blue' : 'success'}>
                {user?.isDemo ? 'Demo Mode' : 'Authenticated'}
              </Badge>
            </div>
          </div>
        </div>

        {/* System Status */}
        <div className="cr-card p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#397FC1]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#193451]">Integration Status</h2>
              <p className="text-xs text-[#71839B]">Live backend diagnostics</p>
            </div>
          </div>

          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between rounded-xl bg-[#F4F8FF] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <Database className="h-4 w-4 text-[#397FC1]" />
                <span className="text-sm font-semibold text-[#193451]">Database Layer</span>
              </div>
              <Badge variant={dataMode === 'supabase' ? 'success' : 'blue'}>
                {dataMode === 'supabase' ? 'Supabase PostgreSQL' : 'Local Persistent Store'}
              </Badge>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[#F4F8FF] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <Bot className="h-4 w-4 text-[#397FC1]" />
                <span className="text-sm font-semibold text-[#193451]">AI Parser ({aiModel})</span>
              </div>
              <Badge variant={aiConfigured ? 'success' : 'warning'}>
                {aiConfigured ? 'Gemini Connected' : 'Fallback Parser Active'}
              </Badge>
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-[#71839B]">
            API keys (<code className="rounded bg-[#EAF3FF] px-1">GEMINI_API_KEY</code>,{' '}
            <code className="rounded bg-[#EAF3FF] px-1">SUPABASE_SERVICE_ROLE_KEY</code>) are stored
            exclusively on the backend server and never exposed to the browser.
          </p>
        </div>
      </div>

      {/* Demo Data Reset */}
      {dataMode === 'local_demo' && (
        <div className="cr-card flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-base font-bold text-[#193451]">Reset Demo Scenario Data</h3>
            <p className="mt-1 text-sm text-[#71839B]">
              Restore the exact initial timetable (SY-A & SY-B) and resource availability table from the AIgnite 2026 specification.
            </p>
          </div>
          <Button variant="danger" loading={resetting} onClick={handleReset}>
            <RefreshCw className="h-4 w-4" /> Reset Demo Data
          </Button>
        </div>
      )}
    </div>
  );
}

