import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  ActiveUnavailabilityBlock,
  ClassRecord,
  DisruptionRecord,
  FacultyRecord,
  HistoryRecord,
  NotificationRecord,
  ResourceAvailabilityRecord,
  RoomRecord,
  SubjectRecord,
  TimetableEntry,
} from '../types/index.js';
import { getTodayISODate, parseTimeToMinutes } from '../scheduling/timeUtils.js';
import { validateTimetable } from '../scheduling/validator.js';
import {
  ApplyBatchInput,
  CreateDisruptionInput,
  DataRepository,
  StaleProposalError,
} from './repository.js';
import { buildInitialSeedState, LocalStoreState } from './seedData.js';

/**
 * Atomic, file-backed persistent repository for Demo Mode & local dev
 * when Supabase PostgreSQL credentials are not configured.
 * Survives page refreshes, logouts, and server restarts.
 */
export class LocalRepository implements DataRepository {
  public readonly mode = 'local_demo' as const;
  private readonly storePath: string;
  private state: LocalStoreState;

  constructor(storePath?: string) {
    this.storePath =
      storePath ?? path.resolve(process.cwd(), 'data', 'classrescue-store.json');
    this.state = buildInitialSeedState();
  }

  async init(): Promise<void> {
    const dir = path.dirname(this.storePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    if (fs.existsSync(this.storePath)) {
      try {
        const raw = fs.readFileSync(this.storePath, 'utf-8');
        const parsed = JSON.parse(raw) as LocalStoreState;
        if (parsed && Array.isArray(parsed.timetable) && Array.isArray(parsed.faculty)) {
          this.state = {
            ...parsed,
            scheduleVersion: typeof parsed.scheduleVersion === 'number' && parsed.scheduleVersion >= 1
              ? parsed.scheduleVersion
              : 1,
          };
          return;
        }
      } catch {
        // Corrupted store file — re-initialize cleanly
      }
    }

    this.state = buildInitialSeedState();
    this.persist();
  }

  private persist(): void {
    const dir = path.dirname(this.storePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmp = `${this.storePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), 'utf-8');
    fs.renameSync(tmp, this.storePath);
  }

  async getFaculty(): Promise<FacultyRecord[]> {
    return structuredClone(this.state.faculty);
  }

  async getClasses(): Promise<ClassRecord[]> {
    return structuredClone(this.state.classes);
  }

  async getSubjects(): Promise<SubjectRecord[]> {
    return structuredClone(this.state.subjects);
  }

  async getRooms(): Promise<RoomRecord[]> {
    return structuredClone(this.state.rooms);
  }

  async getTimetable(_date?: string): Promise<TimetableEntry[]> {
    const list = structuredClone(this.state.timetable);
    return list.sort((a, b) => {
      const diff = parseTimeToMinutes(a.startTime) - parseTimeToMinutes(b.startTime);
      if (diff !== 0) return diff;
      return a.className.localeCompare(b.className);
    });
  }

  async getAvailability(_date?: string): Promise<ResourceAvailabilityRecord[]> {
    return structuredClone(this.state.availability);
  }

  async getActiveUnavailabilityBlocks(_date?: string): Promise<ActiveUnavailabilityBlock[]> {
    const blocks: ActiveUnavailabilityBlock[] = [];
    for (const d of this.state.disruptions) {
      if (d.status !== 'applied' || !d.unavailableFrom || !d.unavailableUntil) continue;
      if ((d.resourceType === 'faculty' || d.resourceType === 'room') && (d.facultyId || d.roomId)) {
        blocks.push({
          resourceType: d.resourceType,
          resourceId: (d.resourceType === 'faculty' ? d.facultyId : d.roomId)!,
          resourceName: d.resourceName ?? 'Unknown',
          from: d.unavailableFrom,
          until: d.unavailableUntil,
          reason: d.reason,
          disruptionId: d.id,
        });
      }
      if (d.additionalResources && d.additionalResources.length > 0) {
        for (const extra of d.additionalResources) {
          if (extra.resourceType === 'faculty') {
            const f = this.state.faculty.find((x) => x.name.toLowerCase() === extra.resourceName.toLowerCase());
            if (f) {
              blocks.push({
                resourceType: 'faculty',
                resourceId: f.id,
                resourceName: f.name,
                from: d.unavailableFrom,
                until: d.unavailableUntil,
                reason: d.reason,
                disruptionId: d.id,
              });
            }
          } else {
            const r = this.state.rooms.find((x) => x.displayName.toLowerCase() === extra.resourceName.toLowerCase());
            if (r) {
              blocks.push({
                resourceType: 'room',
                resourceId: r.id,
                resourceName: r.displayName,
                from: d.unavailableFrom,
                until: d.unavailableUntil,
                reason: d.reason,
                disruptionId: d.id,
              });
            }
          }
        }
      }
    }
    return blocks;
  }

  async getScheduleVersion(_date?: string): Promise<number> {
    return this.state.scheduleVersion || 1;
  }

  async updateFacultyStatus(id: string, status: FacultyRecord['status']): Promise<FacultyRecord> {
    const f = this.state.faculty.find((x) => x.id === id);
    if (!f) throw new Error('Faculty member not found');
    f.status = status;
    f.updatedAt = new Date().toISOString();
    this.persist();
    return structuredClone(f);
  }

  async updateRoomStatus(id: string, status: RoomRecord['status']): Promise<RoomRecord> {
    const r = this.state.rooms.find((x) => x.id === id);
    if (!r) throw new Error('Room not found');
    r.status = status;
    r.updatedAt = new Date().toISOString();
    this.persist();
    return structuredClone(r);
  }

  async addAvailability(input: {
    resourceType: 'faculty' | 'room';
    facultyId: string | null;
    roomId: string | null;
    availableDate: string;
    startTime: string;
    endTime: string;
    notes: string | null;
  }): Promise<ResourceAvailabilityRecord> {
    let resourceName = 'Unknown';
    if (input.resourceType === 'faculty') {
      const f = this.state.faculty.find((x) => x.id === input.facultyId);
      if (!f) throw new Error('Faculty member not found');
      resourceName = f.name;
    } else {
      const r = this.state.rooms.find((x) => x.id === input.roomId);
      if (!r) throw new Error('Room not found');
      resourceName = r.displayName;
    }

    const record: ResourceAvailabilityRecord = {
      id: crypto.randomUUID(),
      resourceType: input.resourceType,
      facultyId: input.facultyId,
      roomId: input.roomId,
      resourceName,
      availableDate: input.availableDate || getTodayISODate(),
      startTime: input.startTime,
      endTime: input.endTime,
      isActive: true,
      notes: input.notes,
    };
    this.state.availability.push(record);
    this.persist();
    return structuredClone(record);
  }

  async deleteAvailability(id: string): Promise<void> {
    const idx = this.state.availability.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error('Availability slot not found');
    this.state.availability.splice(idx, 1);
    this.persist();
  }

  async getDisruptions(): Promise<DisruptionRecord[]> {
    return structuredClone(
      [...this.state.disruptions].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    );
  }

  async getDisruptionById(id: string): Promise<DisruptionRecord | null> {
    const found = this.state.disruptions.find((d) => d.id === id);
    return found ? structuredClone(found) : null;
  }

  async createDisruption(input: CreateDisruptionInput): Promise<DisruptionRecord> {
    const now = new Date().toISOString();
    const record: DisruptionRecord = {
      id: crypto.randomUUID(),
      ...input,
      createdAt: now,
      updatedAt: now,
    };
    this.state.disruptions.unshift(record);
    this.persist();
    return structuredClone(record);
  }

  async updateDisruptionStatus(
    id: string,
    status: DisruptionRecord['status']
  ): Promise<DisruptionRecord> {
    const d = this.state.disruptions.find((x) => x.id === id);
    if (!d) throw new Error('Disruption not found');
    d.status = status;
    d.updatedAt = new Date().toISOString();
    this.persist();
    return structuredClone(d);
  }

  async applyRescheduleBatch(
    input: ApplyBatchInput
  ): Promise<{ batchId: string; appliedCount: number; scheduleVersion: number }> {
    const disruption = this.state.disruptions.find((d) => d.id === input.disruptionId);
    if (!disruption) throw new Error('Disruption not found');
    if (disruption.status === 'applied') {
      throw new Error('This disruption proposal has already been applied.');
    }

    const currentVersion = this.state.scheduleVersion || 1;
    const expectedVersion = input.expectedScheduleVersion ?? disruption.baseScheduleVersion;
    if (typeof expectedVersion === 'number' && expectedVersion !== currentVersion) {
      throw new StaleProposalError(expectedVersion, currentVersion);
    }

    // Clone state for atomic commit (rollback on any failure)
    const snapshot = structuredClone(this.state);
    const batchId = crypto.randomUUID();
    const now = new Date().toISOString();

    try {
      for (const change of input.changes) {
        const entry = this.state.timetable.find((t) => t.id === change.timetableId);
        if (!entry) throw new Error(`Timetable entry ${change.timetableId} not found.`);

        const room = this.state.rooms.find((r) => r.id === change.updated.roomId);
        if (!room) throw new Error(`Room ${change.updated.roomId} not found.`);

        // Preserve very first original allocation
        if (!entry.isModified) {
          entry.originalStartTime = entry.startTime;
          entry.originalEndTime = entry.endTime;
          entry.originalFacultyId = entry.facultyId;
          entry.originalFacultyName = entry.facultyName;
          entry.originalRoomId = entry.roomId;
          entry.originalRoomName = entry.roomName;
        }

        entry.startTime = change.updated.startTime;
        entry.endTime = change.updated.endTime;
        entry.facultyId = change.updated.facultyId;
        entry.facultyName = change.updated.facultyName;
        entry.roomId = change.updated.roomId;
        entry.roomName = change.updated.roomName;
        entry.roomType = room.roomType;
        entry.status = 'rescheduled';
        entry.isModified = true;
        entry.lastChangeReason = change.reason;
        entry.lastDisruptionId = input.disruptionId;
        entry.updatedAt = now;

        this.state.history.unshift({
          id: crypto.randomUUID(),
          batchId,
          disruptionId: input.disruptionId,
          timetableId: entry.id,
          disruptionMessage: input.disruptionMessage,
          className: change.className,
          subjectName: change.subjectName,
          originalAllocation: structuredClone(change.original),
          updatedAllocation: structuredClone(change.updated),
          changeReason: change.reason,
          isRepair: change.isRepair,
          coordinatorAction: 'applied',
          status: 'applied',
          performedBy: input.performedBy,
          revertedAt: null,
          createdAt: now,
        });
      }

      for (const n of input.notices) {
        this.state.notifications.unshift({
          id: crypto.randomUUID(),
          disruptionId: input.disruptionId,
          timetableId: n.timetableId,
          batchId,
          className: n.className,
          subjectName: n.subjectName,
          noticeText: n.noticeText,
          originalDetails: n.originalDetails,
          updatedDetails: n.updatedDetails,
          scheduleTime: n.scheduleTime,
          newFaculty: n.newFaculty,
          newRoom: n.newRoom,
          status: 'draft',
          sentAt: null,
          createdAt: now,
        });
      }

      disruption.status = 'applied';
      disruption.affectedCount = input.changes.length;
      disruption.updatedAt = now;

      // Update resource status badge if full-day outage
      if (disruption.unavailableFrom === '10:00' && disruption.unavailableUntil === '13:00') {
        if (disruption.resourceType === 'faculty' && disruption.facultyId) {
          const f = this.state.faculty.find((x) => x.id === disruption.facultyId);
          if (f) f.status = 'on_leave';
        }
        if (disruption.resourceType === 'room' && disruption.roomId) {
          const r = this.state.rooms.find((x) => x.id === disruption.roomId);
          if (r) r.status = 'unavailable';
        }
      }

      // Final atomic integrity check before persisting to disk
      const activeBlocks = await this.getActiveUnavailabilityBlocks();
      const check = validateTimetable(this.state.timetable, {
        faculty: this.state.faculty,
        rooms: this.state.rooms,
        availability: this.state.availability,
        activeBlocks,
      });
      if (!check.isValid) {
        throw new Error(`Atomic validation failed: ${check.issues[0].message}`);
      }

      this.state.scheduleVersion = (this.state.scheduleVersion || 1) + 1;
      this.persist();
      return {
        batchId,
        appliedCount: input.changes.length,
        scheduleVersion: this.state.scheduleVersion,
      };
    } catch (err) {
      // Atomic rollback on error
      this.state = snapshot;
      throw err;
    }
  }

  async undoLastBatch(
    _performedBy: string
  ): Promise<{ batchId: string; revertedCount: number; disruptionMessage: string; scheduleVersion: number }> {
    const latestApplied = this.state.history.find((h) => h.status === 'applied');
    if (!latestApplied) {
      throw new Error('No applied rescheduling change is available to undo.');
    }

    const batchId = latestApplied.batchId;
    const batchEntries = this.state.history.filter(
      (h) => h.batchId === batchId && h.status === 'applied'
    );
    const snapshot = structuredClone(this.state);
    const now = new Date().toISOString();

    try {
      for (const h of batchEntries) {
        const entry = this.state.timetable.find((t) => t.id === h.timetableId);
        if (!entry) continue;

        const origRoom = this.state.rooms.find((r) => r.id === h.originalAllocation.roomId);

        entry.startTime = h.originalAllocation.startTime;
        entry.endTime = h.originalAllocation.endTime;
        entry.facultyId = h.originalAllocation.facultyId;
        entry.facultyName = h.originalAllocation.facultyName;
        entry.roomId = h.originalAllocation.roomId;
        entry.roomName = h.originalAllocation.roomName;
        if (origRoom) entry.roomType = origRoom.roomType;
        entry.updatedAt = now;

        // Check if any OTHER earlier applied history still affects this timetable entry
        const remainingHistory = this.state.history.find(
          (other) =>
            other.timetableId === entry.id &&
            other.batchId !== batchId &&
            other.status === 'applied'
        );

        if (remainingHistory) {
          entry.status = 'rescheduled';
          entry.isModified = true;
          entry.lastChangeReason = remainingHistory.changeReason;
          entry.lastDisruptionId = remainingHistory.disruptionId;
        } else {
          entry.status = 'scheduled';
          entry.isModified = false;
          entry.originalStartTime = null;
          entry.originalEndTime = null;
          entry.originalFacultyId = null;
          entry.originalFacultyName = null;
          entry.originalRoomId = null;
          entry.originalRoomName = null;
          entry.lastChangeReason = null;
          entry.lastDisruptionId = null;
        }

        h.status = 'reverted';
        h.coordinatorAction = 'reverted';
        h.revertedAt = now;
      }

      const disruption = this.state.disruptions.find((d) => d.id === latestApplied.disruptionId);
      if (disruption) {
        disruption.status = 'reverted';
        disruption.updatedAt = now;

        // Restore resource status if no other applied full-day disruption affects it
        const otherFullDay = this.state.disruptions.some(
          (d) =>
            d.id !== disruption.id &&
            d.status === 'applied' &&
            d.unavailableFrom === '10:00' &&
            d.unavailableUntil === '13:00' &&
            ((d.resourceType === 'faculty' && d.facultyId === disruption.facultyId) ||
              (d.resourceType === 'room' && d.roomId === disruption.roomId))
        );
        if (!otherFullDay) {
          if (disruption.resourceType === 'faculty' && disruption.facultyId) {
            const f = this.state.faculty.find((x) => x.id === disruption.facultyId);
            if (f) f.status = 'active';
          }
          if (disruption.resourceType === 'room' && disruption.roomId) {
            const r = this.state.rooms.find((x) => x.id === disruption.roomId);
            if (r) r.status = 'available';
          }
        }
      }

      // Remove draft notices from the undone batch
      this.state.notifications = this.state.notifications.filter((n) => n.batchId !== batchId);

      // Validate restored schedule against remaining active disruptions
      const remainingBlocks = await this.getActiveUnavailabilityBlocks();
      const validation = validateTimetable(this.state.timetable, {
        faculty: this.state.faculty,
        rooms: this.state.rooms,
        availability: this.state.availability,
        activeBlocks: remainingBlocks,
      });
      if (!validation.isValid) {
        throw new Error(`Cannot undo safely: ${validation.issues[0].message}`);
      }

      this.state.scheduleVersion = (this.state.scheduleVersion || 1) + 1;
      this.persist();
      return {
        batchId,
        revertedCount: batchEntries.length,
        disruptionMessage: latestApplied.disruptionMessage,
        scheduleVersion: this.state.scheduleVersion,
      };
    } catch (err) {
      this.state = snapshot;
      throw err;
    }
  }

  async getHistory(): Promise<HistoryRecord[]> {
    return structuredClone(this.state.history);
  }

  async getNotifications(): Promise<NotificationRecord[]> {
    return structuredClone(this.state.notifications);
  }

  async markNotificationSent(id: string): Promise<NotificationRecord> {
    const n = this.state.notifications.find((x) => x.id === id);
    if (!n) throw new Error('Notification not found');
    n.status = 'sent';
    n.sentAt = new Date().toISOString();
    this.persist();
    return structuredClone(n);
  }

  async resetDemoData(): Promise<void> {
    this.state = buildInitialSeedState();
    this.persist();
  }
}

