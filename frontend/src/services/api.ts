import {
  AnalyseResponse,
  AuthUser,
  ClassRecord,
  DashboardOverview,
  DisruptionRecord,
  FacultyRecord,
  HistoryRecord,
  NotificationRecord,
  ResourceAvailabilityRecord,
  RoomRecord,
  SubjectRecord,
  TimetableEntry,
  ValidationReport,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');
const TOKEN_KEY = 'classrescue_auth_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new Error('Cannot reach ClassRescue API. Please verify the backend server is running.');
  }

  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    throw new Error(data?.error || `Request failed with status ${res.status}`);
  }

  return data as T;
}

export const api = {
  health: () =>
    request<{ status: string; service: string; dataMode: string; aiConfigured: boolean }>('/health'),

  createDemoSession: () =>
    request<{ token: string; user: AuthUser; dataMode: 'supabase' | 'local_demo' }>(
      '/auth/demo-session',
      { method: 'POST' }
    ),

  me: () =>
    request<{
      user: AuthUser;
      dataMode: 'supabase' | 'local_demo';
      aiConfigured: boolean;
      aiModel: string;
    }>('/auth/me'),

  getDashboard: () => request<DashboardOverview>('/dashboard'),

  getTimetable: (params?: {
    search?: string;
    className?: string;
    faculty?: string;
    room?: string;
    status?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.className) qs.set('className', params.className);
    if (params?.faculty) qs.set('faculty', params.faculty);
    if (params?.room) qs.set('room', params.room);
    if (params?.status) qs.set('status', params.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{
      entries: TimetableEntry[];
      totalCount: number;
      validation: ValidationReport;
      dataMode: string;
    }>(`/timetable${suffix}`);
  },

  getDisruptions: () => request<{ disruptions: DisruptionRecord[] }>('/disruptions'),

  analyseDisruption: (message: string) =>
    request<AnalyseResponse>('/disruptions/analyse', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  confirmDisruption: (id: string) =>
    request<{ message: string; batchId: string; appliedCount: number; timetable: TimetableEntry[] }>(
      `/disruptions/${id}/confirm`,
      { method: 'POST' }
    ),

  rejectDisruption: (id: string) =>
    request<{ message: string; disruption: DisruptionRecord }>(`/disruptions/${id}/reject`, {
      method: 'POST',
    }),

  getHistory: () => request<{ history: HistoryRecord[]; canUndo: boolean }>('/history'),

  undoLastChange: () =>
    request<{ message: string; revertedCount: number; timetable: TimetableEntry[] }>(
      '/history/undo',
      { method: 'POST' }
    ),

  resetDemoData: () => request<{ message: string }>('/demo/reset', { method: 'POST' }),

  getNotifications: () => request<{ notifications: NotificationRecord[] }>('/notifications'),

  markNotificationSent: (id: string) =>
    request<{ notification: NotificationRecord; message: string }>(
      `/notifications/${id}/sent`,
      { method: 'PATCH' }
    ),

  getResources: () =>
    request<{
      faculty: FacultyRecord[];
      rooms: RoomRecord[];
      classes: ClassRecord[];
      subjects: SubjectRecord[];
      availability: ResourceAvailabilityRecord[];
    }>('/resources'),

  updateFacultyStatus: (id: string, status: FacultyRecord['status']) =>
    request<{ faculty: FacultyRecord }>(`/faculty/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  updateRoomStatus: (id: string, status: RoomRecord['status']) =>
    request<{ room: RoomRecord }>(`/rooms/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  addAvailability: (payload: {
    resourceType: 'faculty' | 'room';
    facultyId?: string | null;
    roomId?: string | null;
    startTime: string;
    endTime: string;
    notes?: string | null;
  }) =>
    request<{ availability: ResourceAvailabilityRecord }>('/availability', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteAvailability: (id: string) =>
    request<{ message: string }>(`/availability/${id}`, { method: 'DELETE' }),
};
