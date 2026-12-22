import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, History, RotateCcw, Search } from 'lucide-react';
import { Badge, Button, EmptyState, Skeleton } from '../components/common/UI';
import { useToast } from '../contexts/ToastContext';
import { api } from '../services/api';
import { HistoryRecord } from '../types';
import { formatDateTime, formatShortRange } from '../utils/time';

export function HistoryPage() {
  const { showToast } = useToast();
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [undoing, setUndoing] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'applied' | 'reverted'>('all');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getHistory();
      setHistory(res.history);
      setCanUndo(res.canUndo);
    } catch (err) {
      showToast('Load Error', err instanceof Error ? err.message : 'Could not load history.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUndo = async () => {
    setUndoing(true);
    try {
      const res = await api.undoLastChange();
      showToast('Schedule Restored', res.message);
      await load();
    } catch (err) {
      showToast('Undo Failed', err instanceof Error ? err.message : 'Could not undo last change.', 'error');
    } finally {
      setUndoing(false);
    }
  };

  const filtered = useMemo(() => {
    return history.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${item.disruptionMessage} ${item.className} ${item.subjectName} ${item.originalAllocation.facultyName} ${item.updatedAllocation.facultyName} ${item.originalAllocation.roomName} ${item.updatedAllocation.roomName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [history, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[#193451] sm:text-3xl">Rescheduling History</h1>
          <p className="mt-1 text-sm text-[#71839B]">
            Complete audit log of every confirmed disruption recovery and rollback action.
          </p>
        </div>
        <Button
          variant="outline"
          disabled={!canUndo}
          loading={undoing}
          onClick={handleUndo}
        >
          <RotateCcw className="h-4 w-4" /> Undo Last Change
        </Button>
      </div>

      {/* Filters */}
      <div className="cr-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#71839B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search disruption, class, faculty..."
            className="w-full rounded-xl border border-[#CFE4FF] bg-[#F4F8FF] py-2 pr-3 pl-9 text-sm text-[#193451] focus:border-[#397FC1] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
          {(['all', 'applied', 'reverted'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#397FC1] text-white'
                  : 'bg-[#F4F8FF] text-[#71839B] hover:bg-[#EAF3FF]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* History List */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="cr-card p-6">
          <EmptyState
            icon={<History className="h-6 w-6" />}
            title="No rescheduling records yet"
            description="Once you confirm a proposed timetable recovery in the AI Disruption Centre, every original and updated allocation will be logged here."
          />
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <div key={item.id} className="cr-card p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EAF3FF] pb-3.5">
                <div>
                  <p className="text-sm font-bold text-[#193451]">“{item.disruptionMessage}”</p>
                  <p className="mt-0.5 text-xs text-[#71839B]">
                    {formatDateTime(item.createdAt)} · Coordinator: {item.performedBy || 'Coordinator'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {item.isRepair && <Badge variant="warning">Repair Change</Badge>}
                  <Badge variant={item.status === 'applied' ? 'success' : 'neutral'}>
                    {item.status}
                  </Badge>
                </div>
              </div>

              <div className="mt-4 grid items-center gap-3 md:grid-cols-[1fr_auto_1fr]">
                <div className="rounded-xl bg-[#F4F8FF] p-3.5 text-xs">
                  <p className="font-bold uppercase tracking-wider text-[#71839B]">Original</p>
                  <p className="mt-1 text-sm font-bold text-[#193451]">
                    {item.className} · {item.subjectName}
                  </p>
                  <p className="mt-0.5 text-[#71839B]">
                    {formatShortRange(item.originalAllocation.startTime, item.originalAllocation.endTime)} ·{' '}
                    {item.originalAllocation.facultyName} · {item.originalAllocation.roomName}
                  </p>
                </div>

                <ArrowRight className="mx-auto hidden h-4 w-4 text-[#397FC1] md:block" />

                <div className="rounded-xl bg-[#EAF3FF]/65 p-3.5 text-xs">
                  <p className="font-bold uppercase tracking-wider text-[#397FC1]">Updated</p>
                  <p className="mt-1 text-sm font-bold text-[#193451]">
                    {item.className} · {item.subjectName}
                  </p>
                  <p className="mt-0.5 text-[#193451]">
                    {formatShortRange(item.updatedAllocation.startTime, item.updatedAllocation.endTime)} ·{' '}
                    <strong>{item.updatedAllocation.facultyName}</strong> ·{' '}
                    <strong>{item.updatedAllocation.roomName}</strong>
                  </p>
                </div>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-[#71839B]">
                <span className="font-semibold text-[#193451]">Reason:</span> {item.changeReason}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

