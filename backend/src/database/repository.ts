import {
  ActiveUnavailabilityBlock,
  ClassRecord,
  DisruptionRecord,
  FacultyRecord,
  HistoryRecord,
  NotificationRecord,
  ProposedChange,
  ResourceAvailabilityRecord,
  RoomRecord,
  SubjectRecord,
  TimetableEntry,
  UnresolvableLecture,
  ValidationReport,
} from '../types/index.js';

export interface ApplyBatchInput {
  disruptionId: string;
  disruptionMessage: string;
  performedBy: string;
  changes: ProposedChange[];
  notices: Array<{
    timetableId: string;
    className: string;
    subjectName: string;
    noticeText: string;
    originalDetails: string;
    updatedDetails: string;
    scheduleTime: string;
    newFaculty: string;
    newRoom: string;
  }>;
}

export interface CreateDisruptionInput {
  message: string;
  disruptionDate: string;
  resourceType: 'faculty' | 'room' | 'unknown';
  resourceName: string | null;
  facultyId: string | null;
  roomId: string | null;
  unavailableFrom: string | null;
  unavailableUntil: string | null;
  reason: string;
  parserSource: 'gemini' | 'fallback';
  requiresClarification: boolean;
  clarificationQuestion: string | null;
  status: DisruptionRecord['status'];
  affectedCount: number;
  proposedChanges: ProposedChange[];
  unresolvableLectures: UnresolvableLecture[];
  validationReport?: ValidationReport;
  createdBy: string | null;
}

export interface DataRepository {
  readonly mode: 'supabase' | 'local_demo';
  init(): Promise<void>;

  // Master reads
  getFaculty(): Promise<FacultyRecord[]>;
  getClasses(): Promise<ClassRecord[]>;
  getSubjects(): Promise<SubjectRecord[]>;
  getRooms(): Promise<RoomRecord[]>;
  getTimetable(date?: string): Promise<TimetableEntry[]>;
  getAvailability(date?: string): Promise<ResourceAvailabilityRecord[]>;
  getActiveUnavailabilityBlocks(date?: string): Promise<ActiveUnavailabilityBlock[]>;

  // Resource management
  updateFacultyStatus(id: string, status: FacultyRecord['status']): Promise<FacultyRecord>;
  updateRoomStatus(id: string, status: RoomRecord['status']): Promise<RoomRecord>;
  addAvailability(input: {
    resourceType: 'faculty' | 'room';
    facultyId: string | null;
    roomId: string | null;
    availableDate: string;
    startTime: string;
    endTime: string;
    notes: string | null;
  }): Promise<ResourceAvailabilityRecord>;
  deleteAvailability(id: string): Promise<void>;

  // Disruptions
  getDisruptions(): Promise<DisruptionRecord[]>;
  getDisruptionById(id: string): Promise<DisruptionRecord | null>;
  createDisruption(input: CreateDisruptionInput): Promise<DisruptionRecord>;
  updateDisruptionStatus(id: string, status: DisruptionRecord['status']): Promise<DisruptionRecord>;

  // Atomic schedule modifications & rollback
  applyRescheduleBatch(input: ApplyBatchInput): Promise<{ batchId: string; appliedCount: number }>;
  undoLastBatch(performedBy: string): Promise<{ batchId: string; revertedCount: number; disruptionMessage: string }>;

  // History & Notifications
  getHistory(): Promise<HistoryRecord[]>;
  getNotifications(): Promise<NotificationRecord[]>;
  markNotificationSent(id: string): Promise<NotificationRecord>;

  // Reset (demo/testing convenience)
  resetDemoData(): Promise<void>;
}
