import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  Building2,
  CalendarClock,
  ChevronDown,
  History,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  UserCircle2,
  X,
} from 'lucide-react';
import { Logo } from '../components/common/Logo';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api, onServerWakeChange } from '../services/api';
import { cn } from '../utils/cn';
import { formatTodayLabel } from '../utils/time';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/timetable', label: "Today's Timetable", icon: CalendarClock },
  { to: '/disruptions', label: 'AI Disruption Centre', icon: Sparkles },
  { to: '/history', label: 'Rescheduling History', icon: History },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/resources', label: 'Faculty & Rooms', icon: Building2 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function DashboardLayout() {
  const { user, logout, dataMode } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [unreadNotices, setUnreadNotices] = useState(0);
  const [wakingServer, setWakingServer] = useState(false);
  const [resettingDemo, setResettingDemo] = useState(false);

  useEffect(() => {
    setSidebarOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    return onServerWakeChange((waking) => setWakingServer(waking));
  }, []);

  useEffect(() => {
    let active = true;
    api
      .getNotifications()
      .then((res) => {
        if (active) {
          setUnreadNotices(res.notifications.filter((n) => n.status === 'draft').length);
        }
      })
      .catch(() => {
        // Ignore badge load error
      });
    return () => {
      active = false;
    };
  }, [location.pathname]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/timetable?search=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      navigate('/timetable');
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleResetDemo = async () => {
    if (!window.confirm('Reset your isolated demo timetable, history, and notices to the official initial state?')) {
      return;
    }
    setResettingDemo(true);
    try {
      const res = await api.resetDemoData();
      showToast('Demo Reset Complete', res.message);
      setUnreadNotices(0);
      navigate(0);
    } catch (err) {
      showToast('Reset Failed', err instanceof Error ? err.message : 'Unable to reset demo.', 'error');
    } finally {
      setResettingDemo(false);
    }
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-[#E5F0FF] px-4 py-5">
      <div className="flex items-center justify-between px-2">
        <NavLink to="/dashboard">
          <Logo showTagline />
        </NavLink>
        <button
          onClick={() => setSidebarOpen(false)}
          className="rounded-lg p-1.5 text-[#51637A] hover:bg-white/70 lg:hidden"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="mt-7 flex-1 space-y-1.5 overflow-y-auto cr-soft-scroll">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all',
                isActive
                  ? 'bg-[#2F6FA9] text-white shadow-sm shadow-[#2F6FA9]/25'
                  : 'text-[#193451]/90 hover:bg-white/75 hover:text-[#193451]'
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon className={cn('h-[18px] w-[18px] shrink-0', isActive ? 'text-white' : 'text-[#2B679E]')} />
                <span className="truncate">{label}</span>
                {to === '/notifications' && unreadNotices > 0 && (
                  <span
                    className={cn(
                      'ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold',
                      isActive ? 'bg-white/20 text-white' : 'bg-[#2F6FA9] text-white'
                    )}
                  >
                    {unreadNotices}
                  </span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Subtle status card */}
      <div className="mt-4 rounded-2xl border border-[#CFE4FF] bg-white/85 p-3.5">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'h-2 w-2 rounded-full',
              dataMode === 'supabase' && !user?.isDemo ? 'bg-emerald-600' : 'bg-[#2F6FA9]'
            )}
          />
          <span className="text-xs font-bold text-[#193451]">
            {user?.isDemo
              ? 'Isolated Demo Sandbox'
              : dataMode === 'supabase'
                ? 'Supabase Connected'
                : 'Local Persistent Mode'}
          </span>
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-[#51637A]">
          {user?.isDemo
            ? 'Your changes persist safely in your own session without affecting others.'
            : dataMode === 'supabase'
              ? 'All timetable updates sync directly to PostgreSQL.'
              : 'Changes persist locally across refresh and restart.'}
        </p>
        {user?.isDemo && (
          <button
            type="button"
            disabled={resettingDemo}
            onClick={handleResetDemo}
            className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#CFE4FF] bg-[#F4F8FF] px-3 py-1.5 text-xs font-semibold text-[#193451] transition hover:bg-[#EAF3FF] disabled:opacity-55 cursor-pointer"
          >
            <RefreshCw className={cn('h-3.5 w-3.5 text-[#2B679E]', resettingDemo && 'animate-spin')} />
            {resettingDemo ? 'Resetting…' : 'Reset demo'}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F4F8FF] text-[#193451]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[#CFE4FF]/80 lg:block lg:sticky lg:top-0 lg:h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSidebarOpen(false)}
              className="fixed inset-0 z-40 bg-[#193451]/30 backdrop-blur-[2px] lg:hidden"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="fixed inset-y-0 left-0 z-50 w-72 border-r border-[#CFE4FF] shadow-xl lg:hidden"
            >
              {SidebarContent}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#CFE4FF]/70 bg-white/85 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl p-2 text-[#193451] hover:bg-[#EAF3FF] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:block">
              <p className="text-xs font-medium text-[#51637A]">{formatTodayLabel()}</p>
            </div>
          </div>

          <form onSubmit={handleSearchSubmit} className="hidden max-w-xs flex-1 md:block lg:max-w-sm">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#51637A]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search class, subject, faculty, room..."
                className="w-full rounded-xl border border-[#CFE4FF] bg-[#F4F8FF] py-2 pr-3 pl-9 text-sm text-[#193451] placeholder:text-[#51637A]/80 focus:border-[#2F6FA9] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2F6FA9]/15"
              />
            </div>
          </form>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => navigate('/notifications')}
              className="relative rounded-xl border border-transparent p-2 text-[#193451] transition hover:border-[#CFE4FF] hover:bg-[#EAF3FF]"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadNotices > 0 && (
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#2F6FA9] ring-2 ring-white" />
              )}
            </button>

            <div className="relative">
              <button
                onClick={() => setProfileOpen((v) => !v)}
                className="flex items-center gap-2.5 rounded-xl border border-[#CFE4FF]/80 bg-[#F4F8FF] px-2.5 py-1.5 transition hover:bg-[#EAF3FF]"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2F6FA9] text-xs font-bold text-white">
                  {user?.fullName?.charAt(0).toUpperCase() || 'C'}
                </div>
                <div className="hidden text-left sm:block">
                  <p className="max-w-[140px] truncate text-xs font-bold text-[#193451]">
                    {user?.fullName || 'Coordinator'}
                  </p>
                  <p className="text-[10px] font-medium text-[#51637A]">
                    {user?.isDemo ? 'Demo Coordinator' : user?.role || 'Coordinator'}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-[#51637A]" />
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#CFE4FF] bg-white p-2 shadow-xl shadow-[#193451]/10"
                  >
                    <div className="border-b border-[#EAF3FF] px-3 py-2">
                      <p className="truncate text-xs font-bold text-[#193451]">{user?.fullName}</p>
                      <p className="truncate text-[11px] text-[#51637A]">{user?.email}</p>
                    </div>
                    <button
                      onClick={() => navigate('/settings')}
                      className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#193451] hover:bg-[#EAF3FF]"
                    >
                      <UserCircle2 className="h-4 w-4 text-[#2B679E]" /> Profile & Settings
                    </button>
                    {user?.isDemo && (
                      <button
                        onClick={handleResetDemo}
                        disabled={resettingDemo}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#2B679E] hover:bg-[#EAF3FF]"
                      >
                        <RefreshCw className={cn('h-4 w-4', resettingDemo && 'animate-spin')} /> Reset demo
                      </button>
                    )}
                    <button
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#991B1B] hover:bg-[#FFE4E4]/60"
                    >
                      <LogOut className="h-4 w-4" /> Sign Out
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Cold-start server wake-up banner */}
        {wakingServer && (
          <div className="flex items-center justify-center gap-2 border-b border-[#f5dcb0] bg-[#FFF0D6] px-4 py-2 text-xs font-semibold text-[#92400E]">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Waking up server — this can take a few seconds on a cold start…
          </div>
        )}

        {/* Page Content */}
        <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
