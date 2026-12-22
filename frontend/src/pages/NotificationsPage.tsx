import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, Check, CheckCheck, Copy, History } from 'lucide-react';
import { Badge, Button, EmptyState, Skeleton } from '../components/common/UI';
import { useToast } from '../contexts/ToastContext';
import { api } from '../services/api';
import { NotificationRecord } from '../types';
import { formatDateTime } from '../utils/time';

export function NotificationsPage() {
  const { showToast } = useToast();
  const [notices, setNotices] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [tab, setTab] = useState<'all' | 'draft' | 'sent'>('all');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getNotifications();
      setNotices(res.notifications);
    } catch (err) {
      showToast('Load Error', err instanceof Error ? err.message : 'Failed to load notices.', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (tab === 'all') return notices;
    return notices.filter((n) => n.status === tab);
  }, [notices, tab]);

  const handleCopy = async (notice: NotificationRecord) => {
    try {
      await navigator.clipboard.writeText(notice.noticeText);
      setCopiedId(notice.id);
      showToast('Copied to Clipboard', 'Student notice text copied successfully.');
      window.setTimeout(() => setCopiedId((curr) => (curr === notice.id ? null : curr)), 2000);
    } catch {
      showToast('Copy Failed', 'Your browser blocked clipboard access. Please copy manually.', 'error');
    }
  };

  const handleMarkSent = async (id: string) => {
    setMarkingId(id);
    try {
      const res = await api.markNotificationSent(id);
      setNotices((prev) => prev.map((n) => (n.id === id ? res.notification : n)));
      showToast('Marked as Sent', 'Notice moved to sent history.');
    } catch (err) {
      showToast('Update Failed', err instanceof Error ? err.message : 'Could not update notice.', 'error');
    } finally {
      setMarkingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[#193451] sm:text-3xl">Notification Centre</h1>
          <p className="mt-1 text-sm text-[#71839B]">
            Ready-to-copy student notices automatically drafted from confirmed schedule changes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {[
            { key: 'all', label: 'All Notices' },
            { key: 'draft', label: 'Drafts' },
            { key: 'sent', label: 'Sent History' },
          ].map((item) => (
            <button
              key={item.key}
              onClick={() => setTab(item.key as 'all' | 'draft' | 'sent')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                tab === item.key
                  ? 'bg-[#397FC1] text-white'
                  : 'bg-white border border-[#CFE4FF] text-[#71839B] hover:text-[#193451]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-[#CFE4FF] bg-[#EAF3FF]/60 px-4 py-3 text-xs text-[#193451]">
        <strong>Honest Delivery Note:</strong> ClassRescue generates copy-ready student notices. No external WhatsApp or SMS messages are dispatched automatically unless a messaging provider is integrated.
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(2)].map((_, i) => (
            <Skeleton key={i} className="h-44 w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="cr-card p-6">
          <EmptyState
            icon={tab === 'sent' ? <History className="h-6 w-6" /> : <Bell className="h-6 w-6" />}
            title={tab === 'sent' ? 'No sent notices yet' : 'No student notices generated'}
            description="Confirm a rescheduled lecture in the AI Disruption Centre to automatically draft a concise notice for students."
          />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {filtered.map((notice) => (
            <div key={notice.id} className="cr-card flex flex-col justify-between p-5 sm:p-6">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold text-[#193451]">
                      {notice.className} · {notice.subjectName}
                    </h3>
                    <p className="text-xs text-[#71839B]">{formatDateTime(notice.createdAt)}</p>
                  </div>
                  <Badge variant={notice.status === 'sent' ? 'success' : 'warning'}>
                    {notice.status === 'sent' ? 'Marked as Sent' : 'Ready to Share'}
                  </Badge>
                </div>

                <div className="mt-4 rounded-2xl border border-[#CFE4FF] bg-[#F4F8FF] p-4 text-sm leading-relaxed text-[#193451]">
                  {notice.noticeText}
                </div>

                <div className="mt-4 grid gap-2 text-xs sm:grid-cols-2">
                  <div className="rounded-xl bg-[#F4F8FF] p-2.5">
                    <span className="font-semibold text-[#71839B]">Time: </span>
                    <span className="font-bold text-[#193451]">{notice.scheduleTime}</span>
                  </div>
                  <div className="rounded-xl bg-[#F4F8FF] p-2.5">
                    <span className="font-semibold text-[#71839B]">Faculty: </span>
                    <span className="font-bold text-[#193451]">{notice.newFaculty}</span>
                  </div>
                  <div className="rounded-xl bg-[#F4F8FF] p-2.5">
                    <span className="font-semibold text-[#71839B]">New Room: </span>
                    <span className="font-bold text-[#193451]">{notice.newRoom}</span>
                  </div>
                  <div className="rounded-xl bg-[#F4F8FF] p-2.5 truncate" title={notice.originalDetails}>
                    <span className="font-semibold text-[#71839B]">From: </span>
                    <span className="text-[#193451]">{notice.originalDetails}</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-[#EAF3FF] pt-4">
                <Button variant="primary" size="sm" onClick={() => handleCopy(notice)}>
                  {copiedId === notice.id ? (
                    <>
                      <Check className="h-3.5 w-3.5" /> Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy Notice
                    </>
                  )}
                </Button>
                {notice.status !== 'sent' && (
                  <Button
                    variant="outline"
                    size="sm"
                    loading={markingId === notice.id}
                    onClick={() => handleMarkSent(notice.id)}
                  >
                    <CheckCheck className="h-3.5 w-3.5" /> Mark as Sent
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

