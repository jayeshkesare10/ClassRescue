import React, { useCallback, useEffect, useState } from 'react';
import { Building2, Clock, Monitor, Plus, Trash2, Users } from 'lucide-react';
import { Badge, Button, Skeleton } from '../components/common/UI';
import { useToast } from '../contexts/ToastContext';
import { api } from '../services/api';
import {
  FacultyRecord,
  ResourceAvailabilityRecord,
  RoomRecord,
} from '../types';
import { formatRoomType, formatShortRange } from '../utils/time';

export function FacultyRoomsPage() {
  const { showToast } = useToast();
  const [faculty, setFaculty] = useState<FacultyRecord[]>([]);
  const [rooms, setRooms] = useState<RoomRecord[]>([]);
  const [availability, setAvailability] = useState<ResourceAvailabilityRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'faculty' | 'rooms'>('faculty');

  // Add availability form
  const [showAdd, setShowAdd] = useState(false);
  const [resType, setResType] = useState<'faculty' | 'room'>('faculty');
  const [resId, setResId] = useState('');
  const [startTime, setStartTime] = useState('12:00');
  const [endTime, setEndTime] = useState('13:00');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getResources();
      setFaculty(res.faculty);
      setRooms(res.rooms);
      setAvailability(res.availability);
      if (!resId && res.faculty[0]) setResId(res.faculty[0].id);
    } catch (err) {
      showToast('Load Error', err instanceof Error ? err.message : 'Could not load resources.', 'error');
    } finally {
      setLoading(false);
    }
  }, [resId, showToast]);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFacultyStatus = async (id: string, status: FacultyRecord['status']) => {
    try {
      const res = await api.updateFacultyStatus(id, status);
      setFaculty((prev) => prev.map((f) => (f.id === id ? res.faculty : f)));
      showToast('Status Updated', `${res.faculty.name} is now ${status.replace('_', ' ')}.`);
    } catch (err) {
      showToast('Update Failed', err instanceof Error ? err.message : 'Error updating status.', 'error');
    }
  };

  const handleRoomStatus = async (id: string, status: RoomRecord['status']) => {
    try {
      const res = await api.updateRoomStatus(id, status);
      setRooms((prev) => prev.map((r) => (r.id === id ? res.room : r)));
      showToast('Room Updated', `${res.room.displayName} is now ${status}.`);
    } catch (err) {
      showToast('Update Failed', err instanceof Error ? err.message : 'Error updating room.', 'error');
    }
  };

  const handleAddAvailability = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resId) {
      showToast('Validation', 'Please select a faculty member or room.', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.addAvailability({
        resourceType: resType,
        facultyId: resType === 'faculty' ? resId : null,
        roomId: resType === 'room' ? resId : null,
        startTime,
        endTime,
        notes: notes.trim() || null,
      });
      showToast('Availability Added', 'New free time window saved to database.');
      setShowAdd(false);
      setNotes('');
      await load();
    } catch (err) {
      showToast('Could Not Save', err instanceof Error ? err.message : 'Invalid time slot.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAvail = async (id: string) => {
    try {
      await api.deleteAvailability(id);
      setAvailability((prev) => prev.filter((a) => a.id !== id));
      showToast('Slot Removed', 'Availability window removed.');
    } catch (err) {
      showToast('Delete Failed', err instanceof Error ? err.message : 'Could not delete.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-[#193451] sm:text-3xl">Faculty & Rooms</h1>
          <p className="mt-1 text-sm text-[#71839B]">
            Manage resource statuses and explicit availability slots used by the scheduling engine.
          </p>
        </div>
        <Button size="sm" onClick={() => setShowAdd((v) => !v)}>
          <Plus className="h-4 w-4" /> Add Free Slot
        </Button>
      </div>

      {/* Add Availability Form */}
      {showAdd && (
        <form onSubmit={handleAddAvailability} className="cr-card grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#71839B]">Resource Type</label>
            <select
              value={resType}
              onChange={(e) => {
                const next = e.target.value as 'faculty' | 'room';
                setResType(next);
                setResId(next === 'faculty' ? faculty[0]?.id ?? '' : rooms[0]?.id ?? '');
              }}
              className="w-full rounded-xl border border-[#CFE4FF] bg-[#F4F8FF] px-3 py-2 text-sm text-[#193451]"
            >
              <option value="faculty">Faculty</option>
              <option value="room">Room / Lab</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#71839B]">Resource</label>
            <select
              value={resId}
              onChange={(e) => setResId(e.target.value)}
              className="w-full rounded-xl border border-[#CFE4FF] bg-[#F4F8FF] px-3 py-2 text-sm text-[#193451]"
            >
              {(resType === 'faculty' ? faculty : rooms).map((item) => (
                <option key={item.id} value={item.id}>
                  {'displayName' in item ? item.displayName : item.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#71839B]">Start Time</label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full rounded-xl border border-[#CFE4FF] bg-[#F4F8FF] px-3 py-2 text-sm text-[#193451]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#71839B]">End Time</label>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full rounded-xl border border-[#CFE4FF] bg-[#F4F8FF] px-3 py-2 text-sm text-[#193451]"
            />
          </div>
          <div className="flex items-end gap-2">
            <Button type="submit" size="sm" loading={saving} className="flex-1">Save Slot</Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setShowAdd(false)}>Cancel</Button>
          </div>
          <div className="sm:col-span-2 lg:col-span-5">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note (e.g. Free after seminar)"
              className="w-full rounded-xl border border-[#CFE4FF] bg-[#F4F8FF] px-3 py-2 text-sm text-[#193451]"
            />
          </div>
        </form>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setTab('faculty')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
            tab === 'faculty'
              ? 'bg-[#397FC1] text-white shadow-sm'
              : 'bg-white border border-[#CFE4FF] text-[#71839B] hover:text-[#193451]'
          }`}
        >
          <Users className="h-4 w-4" /> Faculty ({faculty.length})
        </button>
        <button
          onClick={() => setTab('rooms')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${
            tab === 'rooms'
              ? 'bg-[#397FC1] text-white shadow-sm'
              : 'bg-white border border-[#CFE4FF] text-[#71839B] hover:text-[#193451]'
          }`}
        >
          <Building2 className="h-4 w-4" /> Rooms & Labs ({rooms.length})
        </button>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : tab === 'faculty' ? (
        <div className="grid gap-5 md:grid-cols-2">
          {faculty.map((f) => {
            const slots = availability.filter((a) => a.facultyId === f.id);
            return (
              <div key={f.id} className="cr-card p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-extrabold text-[#193451]">
                      {f.title} {f.name}
                    </h3>
                    <p className="text-xs text-[#71839B]">{f.department}</p>
                  </div>
                  <select
                    value={f.status}
                    onChange={(e) => handleFacultyStatus(f.id, e.target.value as FacultyRecord['status'])}
                    className="rounded-full border border-[#CFE4FF] bg-[#F4F8FF] px-3 py-1 text-xs font-semibold text-[#193451]"
                  >
                    <option value="active">Active</option>
                    <option value="on_leave">On Leave</option>
                    <option value="unavailable">Unavailable</option>
                  </select>
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  <span className="text-xs font-semibold text-[#71839B] mr-1">Subjects:</span>
                  {f.qualifiedSubjects.map((s) => (
                    <Badge key={s} variant="blue">{s}</Badge>
                  ))}
                </div>

                <div className="mt-4 border-t border-[#EAF3FF] pt-3.5">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#71839B]">
                    <Clock className="h-3.5 w-3.5 text-[#397FC1]" /> Explicit Free Availability
                  </p>
                  {slots.length === 0 ? (
                    <p className="text-xs text-[#71839B]">No extra free periods listed.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {slots.map((slot) => (
                        <span
                          key={slot.id}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#DDF5E8] px-2.5 py-1 text-xs font-semibold text-[#166534]"
                        >
                          {formatShortRange(slot.startTime, slot.endTime)}
                          <button
                            onClick={() => handleDeleteAvail(slot.id)}
                            className="hover:text-[#991B1B] cursor-pointer"
                            aria-label="Remove slot"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {rooms.map((r) => {
            const slots = availability.filter((a) => a.roomId === r.id);
            return (
              <div key={r.id} className="cr-card p-5 sm:p-6">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#397FC1]">
                      {r.roomType === 'classroom' ? (
                        <Building2 className="h-5 w-5" />
                      ) : (
                        <Monitor className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-[#193451]">{r.displayName}</h3>
                      <p className="text-xs text-[#71839B]">{formatRoomType(r.roomType)}</p>
                    </div>
                  </div>
                  <select
                    value={r.status}
                    onChange={(e) => handleRoomStatus(r.id, e.target.value as RoomRecord['status'])}
                    className="rounded-full border border-[#CFE4FF] bg-[#F4F8FF] px-2.5 py-1 text-xs font-semibold text-[#193451]"
                  >
                    <option value="available">Available</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="unavailable">Unavailable</option>
                  </select>
                </div>

                <div className="mt-4 flex items-center justify-between text-xs text-[#71839B]">
                  <span>Capacity: <strong className="text-[#193451]">{r.capacity} seats</strong></span>
                  <span>{r.building}</span>
                </div>

                <div className="mt-4 border-t border-[#EAF3FF] pt-3.5">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#71839B]">
                    <Clock className="h-3.5 w-3.5 text-[#397FC1]" /> Free Availability
                  </p>
                  {slots.length === 0 ? (
                    <p className="text-xs text-[#71839B]">Only occupied slots recorded.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {slots.map((slot) => (
                        <span
                          key={slot.id}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#DDF5E8] px-2.5 py-1 text-xs font-semibold text-[#166534]"
                        >
                          {formatShortRange(slot.startTime, slot.endTime)}
                          <button
                            onClick={() => handleDeleteAvail(slot.id)}
                            className="hover:text-[#991B1B] cursor-pointer"
                            aria-label="Remove slot"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

