export type RoomType = 'classroom' | 'computer_lab' | 'other_lab';
export type FacultyStatus = 'active' | 'on_leave' | 'unavailable';
export type RoomStatus = 'available' | 'maintenance' | 'unavailable';
export type LectureStatus = 'scheduled' | 'rescheduled' | 'affected' | 'cancelled';
export type ParserSource = 'gemini' | 'fallback';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: 'admin' | 'coordinator' | 'viewer';
  department: string;
  isDemo: boolean;
}

export interface FacultyRecord {
  id: string;
  name: string;
  title: string;
  department: string;
  email: string | null;
  qualifiedSubjects: string[];
  status: FacultyStatus;
}

export interface ClassRecord {
  id: string;
  name: string;
  department: string;
  semester: number;
  studentCount: number;
}

export interface SubjectRecord {
  id: string;
  code: string;
  name: string;
  isLab: boolean;
  requiredRoomType: RoomType;
}

export interface RoomRecord {
  id: string;
  roomNumber: string;
  displayName: string;
  roomType: RoomType;
  capacity: number;
  building: string;
  status: RoomStatus;
}

export interface ResourceAvailabilityRecord {
  id: string;
  resourceType: 'faculty' | 'room';
  facultyId: string | null;
  roomId: string | null;
  resourceName: string;
  availableDate: string;
  startTime: string;
  endTime: string;
  isActive: boolean;
  notes: string | null;
}

export interface TimetableEntry {
  id: string;
  scheduleDate: string;
  startTime: string;
  endTime: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  isLab: boolean;
  requiredRoomType: RoomType;
  facultyId: string;
  facultyName: string;
  roomId: string;
  roomName: string;
  roomType: RoomType;
  status: LectureStatus;
  isModified: boolean;
  originalStartTime?: string | null;
  originalEndTime?: string | null;
  originalFacultyName?: string | null;
  originalRoomName?: string | null;
  lastChangeReason?: string | null;
  lastDisruptionId?: string | null;
}

export interface AllocationSnapshot {
  startTime: string;
  endTime: string;
  facultyId: string;
  facultyName: string;
  roomId: string;
  roomName: string;
}

export interface ProposedChange {
  timetableId: string;
  className: string;
  subjectName: string;
  isLab: boolean;
  requiredRoomType: RoomType;
  original: AllocationSnapshot;
  updated: AllocationSnapshot;
  reason: string;
  changedFields: Array<'time' | 'faculty' | 'room'>;
  isRepair: boolean;
  subjectExpertiseVerified?: boolean;
  validationChecks: {
    noFacultyClash: boolean;
    noClassClash: boolean;
    noRoomClash: boolean;
    roomTypeValid: boolean;
    availabilityValid: boolean;
    subjectQualified: boolean;
    subjectExpertiseVerified?: boolean;
  };
  noticeText: string;
}

export interface UnresolvableLecture {
  timetableId: string;
  className: string;
  subjectName: string;
  startTime: string;
  endTime: string;
  facultyName: string;
  roomName: string;
  isLab: boolean;
  reason: string;
  blockedDetails: string[];
}

export interface ValidationIssue {
  type: string;
  severity: 'error';
  timetableIds: string[];
  message: string;
}

export interface ValidationReport {
  isValid: boolean;
  checkedLectures: number;
  issues: ValidationIssue[];
  summary: string;
}

export interface AdditionalResourceRef {
  resourceType: 'faculty' | 'room';
  resourceName: string;
}

export interface ParsedDisruption {
  resourceType: 'faculty' | 'room' | 'unknown';
  resourceName: string | null;
  additionalResources?: AdditionalResourceRef[];
  unavailableFrom: string | null;
  unavailableUntil: string | null;
  date: string;
  reason: string;
  requiresClarification: boolean;
  clarificationQuestion?: string | null;
  clarificationOptions?: string[];
  parserSource: ParserSource;
  parserWarning?: string;
}

export interface DisruptionRecord {
  id: string;
  message: string;
  disruptionDate: string;
  resourceType: 'faculty' | 'room' | 'unknown';
  resourceName: string | null;
  additionalResources?: AdditionalResourceRef[];
  unavailableFrom: string | null;
  unavailableUntil: string | null;
  reason: string;
  parserSource: ParserSource;
  requiresClarification: boolean;
  clarificationQuestion: string | null;
  status: 'pending' | 'proposed' | 'applied' | 'rejected' | 'needs_clarification' | 'unresolvable' | 'reverted';
  affectedCount: number;
  baseScheduleVersion?: number;
  proposedChanges: ProposedChange[];
  unresolvableLectures: UnresolvableLecture[];
  validationReport?: ValidationReport;
  createdBy: string | null;
  createdAt: string;
}

export interface HistoryRecord {
  id: string;
  batchId: string;
  disruptionId: string;
  timetableId: string;
  disruptionMessage: string;
  className: string;
  subjectName: string;
  originalAllocation: AllocationSnapshot;
  updatedAllocation: AllocationSnapshot;
  changeReason: string;
  isRepair: boolean;
  coordinatorAction: 'applied' | 'reverted' | 'rejected';
  status: 'applied' | 'reverted';
  performedBy: string | null;
  revertedAt: string | null;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  disruptionId: string | null;
  timetableId: string | null;
  batchId: string | null;
  className: string;
  subjectName: string;
  noticeText: string;
  originalDetails: string;
  updatedDetails: string;
  scheduleTime: string;
  newFaculty: string;
  newRoom: string;
  status: 'draft' | 'sent';
  sentAt: string | null;
  createdAt: string;
}

export interface DashboardOverview {
  stats: {
    totalLecturesToday: number;
    totalFaculty: number;
    activeFacultyCount: number;
    availableClassrooms: number;
    totalRooms: number;
    activeDisruptions: number;
    rescheduledLectures: number;
    pendingNotices: number;
    scheduleVersion?: number;
  };
  validation: ValidationReport;
  timetable: TimetableEntry[];
  recentDisruptions: DisruptionRecord[];
  recentHistory: HistoryRecord[];
  availabilitySummary: {
    faculty: Array<{ id: string; name: string; status: FacultyStatus; freeSlots: number }>;
    rooms: Array<{ id: string; name: string; type: RoomType; status: RoomStatus; freeSlots: number }>;
  };
  meta: {
    dataMode: 'supabase' | 'local_demo';
    aiConfigured: boolean;
    aiModel: string;
    scheduleVersion?: number;
  };
}

export interface AnalyseResponse {
  disruption: DisruptionRecord;
  parsed: ParsedDisruption;
  requiresClarification: boolean;
  clarificationQuestion?: string;
  clarificationOptions?: string[];
  scheduleVersion?: number;
  plan?: {
    affectedLectures: TimetableEntry[];
    proposedChanges: ProposedChange[];
    unresolvableLectures: UnresolvableLecture[];
    proposedTimetable: TimetableEntry[];
    validationReport: ValidationReport;
    hasFullSolution: boolean;
    hasPartialSolution: boolean;
    summary: string;
  };
  currentTimetable?: TimetableEntry[];
}

