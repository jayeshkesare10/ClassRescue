import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Eye,
  Filter,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { Badge, Button, EmptyState, Skeleton } from '../components/common/UI';
import { api } from '../services/api';
import { TimetableEntry, ValidationReport } from '../types';
import { formatShortRange, formatTime12h } from '../utils/time';

export function TimetablePage() {
  const [searchParams] = useSearchParams();
  const [allEntries, setAllEntries] = useState<TimetableEntry[]>([]);
  const [validation, setValidation] = useState<ValidationReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [classFilter, setClassFilter] = useState('');
  const [facultyFilter, setFacultyFilter] = useState('');
  const [roomFilter, setRoomFilter] = useState('');
  const [timeFilter, setTimeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<TimetableEntry | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getTimetable();
      setAllEntries(res.entries);
      setValidation(res.validation);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not fetch timetable.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const uniqueClasses = useMemo(() => [...new Set(allEntries.map((e) => e.className))], [allEntries]);
  const uniqueFaculty = useMemo(() => [...new Set(allEntries.map((e) => e.facultyName))], [allEntries]);
  const uniqueRooms = useMemo(() => [...new Set(allEntries.map((e) => e.roomName))], [allEntries]);
  const uniqueTimes = useMemo(
    () => [...new Set(allEntries.map((e) => formatShortRange(e.startTime, e.endTime)))],
    [allEntries]
  );

  const filtered = useMemo(() => {
    return allEntries.filter((entry) => {
      if (classFilter && entry.className !== classFilter) return false;
      if (facultyFilter && entry.facultyName !== facultyFilter) return false;
      if (roomFilter && entry.roomName !== roomFilter) return false;
      if (timeFilter && formatShortRange(entry.startTime, entry.endTime) !== timeFilter) return false;
      if (statusFilter === 'rescheduled' && !entry.isModified) return false;
      if (statusFilter === 'scheduled' && entry.isModified) return false;
      if (statusFilter === 'affected' && entry.status !== 'affected') return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${entry.className} ${entry.subjectName} ${entry.facultyName} ${entry.roomName} ${formatShortRange(entry.startTime, entry.endTime)}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allEntries, classFilter, facultyFilter, roomFilter, timeFilter, statusFilter, search]);

  const clearFilters = () => {
    setSearch('');
    setClassFilter('');
    setFacultyFilter('');
    setRoomFilter('');
    setTimeFilter('');
    setStatusFilter('all');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[#193451] sm:text-3xl">Today’s Timetable</h1>
          <p className="mt-1 text-sm text-[#71839B]">
            Inspect live lecture allocations, filter schedules, and compare modified slots.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {validation && (
            <Badge variant={validation.isValid ? 'success' : 'error'}>
              <CheckCircle2 className="h-3.5 w-3.5" />
              {validation.isValid ? '0 Clashes Verified' : `${validation.issues.length} Issue(s)`}
            </Badge>
          )}
          <Link to="/disruptions">
            <Button size="sm">
              <Sparkles className="h-4 w-4" /> Handle Disruption
            </Button>
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="cr-card p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#71839B]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subject, faculty, room..."
              className="w-full rounded-xl border border-[#CFE4FF] bg-[#F4F8FF] py-2 pr-3 pl-9 text-sm text-[#193451] focus:border-[#397FC1] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="rounded-xl border border-[#CFE4FF] bg-[#F4F8FF] px-3 py-2 text-sm text-[#193451] focus:border-[#397FC1] focus:outline-none"
          >
            <option value="">All Classes</option>
            {uniqueClasses.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={facultyFilter}
            onChange={(e) => setFacultyFilter(e.target.value)}
            className="rounded-xl border border-[#CFE4FF] bg-[#F4F8FF] px-3 py-2 text-sm text-[#193451] focus:border-[#397FC1] focus:outline-none"
          >
            <option value="">All Faculty</option>
            {uniqueFaculty.map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>

          <select
            value={roomFilter}
            onChange={(e) => setRoomFilter(e.target.value)}
            className="rounded-xl border border-[#CFE4FF] bg-[#F4F8FF] px-3 py-2 text-sm text-[#193451] focus:border-[#397FC1] focus:outline-none"
          >
            <option value="">All Rooms</option>
            {uniqueRooms.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>

          <select
            value={timeFilter}
            onChange={(e) => setTimeFilter(e.target.value)}
            className="rounded-xl border border-[#CFE4FF] bg-[#F4F8FF] px-3 py-2 text-sm text-[#193451] focus:border-[#397FC1] focus:outline-none"
          >
            <option value="">All Times</option>
            {uniqueTimes.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EAF3FF] pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <Filter className="mr-1 h-3.5 w-3.5 text-[#71839B]" />
            {[
              { key: 'all', label: 'Show All' },
              { key: 'scheduled', label: 'Original' },
              { key: 'rescheduled', label: 'Rescheduled' },
              { key: 'affected', label: 'Affected' },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                  statusFilter === tab.key
                    ? 'bg-[#397FC1] text-white'
                    : 'bg-[#F4F8FF] text-[#71839B] hover:bg-[#EAF3FF] hover:text-[#193451]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {(search || classFilter || facultyFilter || roomFilter || timeFilter || statusFilter !== 'all') && (
            <button
              onClick={clearFilters}
              className="text-xs font-semibold text-[#397FC1] hover:underline cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="cr-card overflow-hidden">
        {loading ? (
          <div className="space-y-3 p-6">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : error ? (
          <div className="p-8 text-center">
            <p className="text-sm font-semibold text-[#991B1B]">{error}</p>
            <Button size="sm" className="mt-3" onClick={load}>Retry</Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<CalendarClock className="h-6 w-6" />}
              title="No matching lectures"
              description="No timetable entries match your selected filters."
              action={<Button variant="secondary" size="sm" onClick={clearFilters}>Clear Filters</Button>}
            />
          </div>
        ) : (
          <div className="overflow-x-auto cr-soft-scroll">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-[#EAF3FF]/60 text-xs font-bold uppercase tracking-wider text-[#71839B]">
                <tr>
                  <th className="px-5 py-3.5">Time</th>
                  <th className="px-4 py-3.5">Class</th>
                  <th className="px-4 py-3.5">Subject</th>
                  <th className="px-4 py-3.5">Faculty</th>
                  <th className="px-4 py-3.5">Room</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAF3FF]">
                {filtered.map((entry) => (
                  <tr
                    key={entry.id}
                    className={`transition ${
                      entry.isModified ? 'bg-[#DDF5E8]/28 hover:bg-[#DDF5E8]/45' : 'hover:bg-[#F4F8FF]/70'
                    }`}
                  >
                    <td className="px-5 py-4 whitespace-nowrap">
                      <p className="font-bold text-[#193451]">
                        {formatShortRange(entry.startTime, entry.endTime)}
                      </p>
                      <p className="text-[11px] text-[#71839B]">
                        {formatTime12h(entry.startTime)} – {formatTime12h(entry.endTime)}
                      </p>
                    </td>
                    <td className="px-4 py-4 font-bold text-[#193451]">{entry.className}</td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[#193451]">{entry.subjectName}</span>
                        {entry.isLab && <Badge variant="blue">Lab</Badge>}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className="font-medium text-[#193451]">{entry.facultyName}</span>
                      {entry.isModified && entry.originalFacultyName && entry.originalFacultyName !== entry.facultyName && (
                        <p className="text-[11px] text-[#71839B] line-through">
                          was {entry.originalFacultyName}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <span className="font-medium text-[#193451]">{entry.roomName}</span>
                      {entry.isModified && entry.originalRoomName && entry.originalRoomName !== entry.roomName && (
                        <p className="text-[11px] text-[#71839B] line-through">
                          was {entry.originalRoomName}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      {entry.isModified ? (
                        <Badge variant="success">Rescheduled</Badge>
                      ) : (
                        <Badge variant="neutral">Original</Badge>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Button variant="ghost" size="sm" onClick={() => setSelected(entry)}>
                        <Eye className="h-3.5 w-3.5" /> Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Details Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#193451]/35 p-4 backdrop-blur-[2px]"
          onClick={() => setSelected(null)}
        >
          <div
            className="cr-card w-full max-w-lg p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-[#EAF3FF] pb-4">
              <div>
                <h3 className="text-lg font-extrabold text-[#193451]">
                  {selected.className} · {selected.subjectName}
                </h3>
                <p className="text-xs text-[#71839B]">
                  {selected.isLab ? 'Laboratory Session' : 'Theory Lecture'}
                </p>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="rounded-lg p-1 text-[#71839B] hover:bg-[#EAF3FF]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {selected.isModified ? (
              <div className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[#FFE4E4] bg-[#FFE4E4]/35 p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#991B1B]">
                      Original Allocation
                    </p>
                    <p className="mt-2 text-sm font-bold text-[#193451]">
                      {formatShortRange(
                        selected.originalStartTime || selected.startTime,
                        selected.originalEndTime || selected.endTime
                      )}
                    </p>
                    <p className="text-xs text-[#71839B]">
                      Faculty: {selected.originalFacultyName || selected.facultyName}
                    </p>
                    <p className="text-xs text-[#71839B]">
                      Room: {selected.originalRoomName || selected.roomName}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#b9e7ce] bg-[#DDF5E8]/45 p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#166534]">
                      Updated Allocation
                    </p>
                    <p className="mt-2 text-sm font-bold text-[#193451]">
                      {formatShortRange(selected.startTime, selected.endTime)}
                    </p>
                    <p className="text-xs text-[#193451]">Faculty: {selected.facultyName}</p>
                    <p className="text-xs text-[#193451]">Room: {selected.roomName}</p>
                  </div>
                </div>

                {selected.lastChangeReason && (
                  <div className="rounded-xl bg-[#EAF3FF]/60 p-3.5 text-xs leading-relaxed text-[#193451]">
                    <span className="font-bold">Reason: </span>
                    {selected.lastChangeReason}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-2 rounded-2xl bg-[#F4F8FF] p-4 text-sm">
                <p><span className="font-semibold text-[#71839B]">Time:</span> {formatTime12h(selected.startTime)} – {formatTime12h(selected.endTime)}</p>
                <p><span className="font-semibold text-[#71839B]">Faculty:</span> {selected.facultyName}</p>
                <p><span className="font-semibold text-[#71839B]">Room:</span> {selected.roomName}</p>
                <p className="pt-2 text-xs text-[#71839B]">
                  This lecture is currently following the original schedule with zero conflicts.
                </p>
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <Link to="/disruptions">
                <Button variant="secondary" size="sm">
                  Report Disruption <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
              <Button size="sm" onClick={() => setSelected(null)}>Close</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

