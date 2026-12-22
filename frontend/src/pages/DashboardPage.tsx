import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, Button, Skeleton } from '../components/common/UI';
import { api } from '../services/api';
import { DashboardOverview } from '../types';
import { formatDateTime, formatShortRange } from '../utils/time';

export function DashboardPage() {
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getDashboard();
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-16 w-full" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-80 lg:col-span-2" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="cr-card p-8 text-center">
        <p className="text-sm font-semibold text-[#991B1B]">{error || 'Unable to load dashboard.'}</p>
        <Button className="mt-4" size="sm" onClick={load}>
          <RefreshCw className="h-4 w-4" /> Retry
        </Button>
      </div>
    );
  }

  const statCards = [
    {
      label: 'Total Lectures Today',
      value: data.stats.totalLecturesToday,
      sub: 'Scheduled across SY-A & SY-B',
      icon: CalendarClock,
      tone: 'bg-[#EAF3FF] text-[#397FC1]',
    },
    {
      label: 'Total Faculty Members',
      value: data.stats.totalFaculty,
      sub: `${data.stats.activeFacultyCount} currently active`,
      icon: Users,
      tone: 'bg-[#EAF3FF] text-[#397FC1]',
    },
    {
      label: 'Available Classrooms',
      value: data.stats.availableClassrooms,
      sub: `of ${data.stats.totalRooms} rooms & labs`,
      icon: Building2,
      tone: 'bg-[#DDF5E8] text-[#166534]',
    },
    {
      label: 'Active Disruptions',
      value: data.stats.activeDisruptions,
      sub: data.stats.activeDisruptions === 0 ? 'All schedules normal' : 'Applied & tracked',
      icon: AlertTriangle,
      tone:
        data.stats.activeDisruptions > 0
          ? 'bg-[#FFF0D6] text-[#92400E]'
          : 'bg-[#F4F8FF] text-[#71839B]',
    },
    {
      label: 'Rescheduled Lectures',
      value: data.stats.rescheduledLectures,
      sub: `${data.stats.pendingNotices} draft notice${data.stats.pendingNotices === 1 ? '' : 's'}`,
      icon: CheckCircle2,
      tone: 'bg-[#DDF5E8] text-[#166534]',
    },
  ];

  const chartData = [
    {
      name: 'Faculty',
      Active: data.availabilitySummary.faculty.filter((f) => f.status === 'active').length,
      Unavailable: data.availabilitySummary.faculty.filter((f) => f.status !== 'active').length,
    },
    {
      name: 'Classrooms',
      Active: data.availabilitySummary.rooms.filter(
        (r) => r.type === 'classroom' && r.status === 'available'
      ).length,
      Unavailable: data.availabilitySummary.rooms.filter(
        (r) => r.type === 'classroom' && r.status !== 'available'
      ).length,
    },
    {
      name: 'Labs',
      Active: data.availabilitySummary.rooms.filter(
        (r) => r.type !== 'classroom' && r.status === 'available'
      ).length,
      Unavailable: data.availabilitySummary.rooms.filter(
        (r) => r.type !== 'classroom' && r.status !== 'available'
      ).length,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[#193451] sm:text-3xl">
            Coordinator Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#71839B]">
            Real-time overview of today’s timetable, resource availability, and active recoveries.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant={data.validation.isValid ? 'success' : 'error'}>
            <ShieldCheck className="h-3.5 w-3.5" />
            {data.validation.isValid ? 'Timetable Verified · 0 Clashes' : 'Conflicts Detected'}
          </Badge>
          <Link to="/disruptions">
            <Button>
              <Sparkles className="h-4 w-4" /> Report Disruption
            </Button>
          </Link>
        </div>
      </div>

      {/* 5 Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="cr-card cr-card-hover p-5">
              <div className="flex items-start justify-between">
                <p className="text-xs font-semibold text-[#71839B]">{card.label}</p>
                <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${card.tone}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-extrabold tracking-tight text-[#193451]">
                {card.value}
              </p>
              <p className="mt-1 text-xs text-[#71839B]">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Main Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Today's Timetable Overview */}
        <div className="cr-card p-5 sm:p-6 lg:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[#193451]">Today’s Timetable Overview</h2>
              <p className="text-xs text-[#71839B]">Latest live schedule with active changes highlighted</p>
            </div>
            <Link
              to="/timetable"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#397FC1] hover:underline"
            >
              View full <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 overflow-x-auto cr-soft-scroll">
            <table className="w-full min-w-[540px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#EAF3FF] text-xs font-semibold text-[#71839B]">
                  <th className="py-2.5 pr-3">Time</th>
                  <th className="px-3 py-2.5">Class</th>
                  <th className="px-3 py-2.5">Subject</th>
                  <th className="px-3 py-2.5">Faculty</th>
                  <th className="px-3 py-2.5">Room</th>
                  <th className="py-2.5 pl-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAF3FF]/80">
                {data.timetable.map((entry) => (
                  <tr
                    key={entry.id}
                    className={entry.isModified ? 'bg-[#EAF3FF]/50' : 'hover:bg-[#F4F8FF]/70'}
                  >
                    <td className="py-3 pr-3 font-semibold text-[#193451] whitespace-nowrap">
                      {formatShortRange(entry.startTime, entry.endTime)}
                    </td>
                    <td className="px-3 py-3 font-semibold text-[#193451]">{entry.className}</td>
                    <td className="px-3 py-3">
                      <span className="font-medium text-[#193451]">{entry.subjectName}</span>
                      {entry.isLab && (
                        <span className="ml-1.5 rounded-md bg-[#EAF3FF] px-1.5 py-0.5 text-[10px] font-bold text-[#397FC1]">
                          LAB
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-[#193451]">{entry.facultyName}</td>
                    <td className="px-3 py-3 text-[#71839B]">{entry.roomName}</td>
                    <td className="py-3 pl-3 text-right">
                      {entry.isModified ? (
                        <Badge variant="success">Rescheduled</Badge>
                      ) : (
                        <Badge variant="neutral">Scheduled</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Resource Availability Chart */}
        <div className="cr-card flex flex-col p-5 sm:p-6">
          <div>
            <h2 className="text-lg font-bold text-[#193451]">Resource Availability</h2>
            <p className="text-xs text-[#71839B]">Active vs. unavailable resources right now</p>
          </div>
          <div className="mt-4 h-56 w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} barSize={28}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAF3FF" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#71839B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#71839B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F4F8FF' }}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #CFE4FF',
                    boxShadow: '0 6px 20px rgba(25,52,81,0.08)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Active" fill="#397FC1" radius={[8, 8, 0, 0]} />
                <Bar dataKey="Unavailable" fill="#F59E0B" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <Link
            to="/resources"
            className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#F4F8FF] py-2 text-xs font-semibold text-[#397FC1] hover:bg-[#EAF3FF]"
          >
            Manage Faculty & Rooms <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Bottom Activity Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Disruptions */}
        <div className="cr-card p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#193451]">Recent Disruptions</h2>
            <Link to="/disruptions" className="text-xs font-semibold text-[#397FC1] hover:underline">
              Open AI Centre
            </Link>
          </div>

          {data.recentDisruptions.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-[#CFE4FF] bg-[#F4F8FF]/60 p-6 text-center">
              <p className="text-sm font-semibold text-[#193451]">No disruptions reported yet</p>
              <p className="mt-1 text-xs text-[#71839B]">
                Try entering “Patil sir is on leave after 11 AM” in the AI Disruption Centre.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {data.recentDisruptions.map((d) => (
                <div
                  key={d.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[#EAF3FF] bg-[#F4F8FF]/50 p-3.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#193451]">“{d.message}”</p>
                    <p className="mt-0.5 text-xs text-[#71839B]">
                      {d.resourceName || 'Clarification needed'} · {formatDateTime(d.createdAt)}
                    </p>
                  </div>
                  <Badge
                    variant={
                      d.status === 'applied'
                        ? 'success'
                        : d.status === 'unresolvable'
                          ? 'error'
                          : d.status === 'needs_clarification'
                            ? 'warning'
                            : 'blue'
                    }
                  >
                    {d.status.replace('_', ' ')}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Rescheduling Activity */}
        <div className="cr-card p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#193451]">Recent Rescheduling Activity</h2>
            <Link to="/history" className="text-xs font-semibold text-[#397FC1] hover:underline">
              View History
            </Link>
          </div>

          {data.recentHistory.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-[#CFE4FF] bg-[#F4F8FF]/60 p-6 text-center">
              <p className="text-sm font-semibold text-[#193451]">No schedule changes applied yet</p>
              <p className="mt-1 text-xs text-[#71839B]">
                Confirmed timetable recoveries will appear here with full audit details.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {data.recentHistory.map((h) => (
                <div
                  key={h.id}
                  className="rounded-xl border border-[#EAF3FF] bg-[#F4F8FF]/50 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-[#193451]">
                      {h.className} · {h.subjectName}
                    </p>
                    <Badge variant={h.status === 'applied' ? 'success' : 'neutral'}>
                      {h.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-[#71839B]">
                    {h.originalAllocation.facultyName} ({h.originalAllocation.roomName},{' '}
                    {formatShortRange(h.originalAllocation.startTime, h.originalAllocation.endTime)})
                    {' → '}
                    <span className="font-semibold text-[#193451]">
                      {h.updatedAllocation.facultyName} ({h.updatedAllocation.roomName},{' '}
                      {formatShortRange(h.updatedAllocation.startTime, h.updatedAllocation.endTime)})
                    </span>
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

