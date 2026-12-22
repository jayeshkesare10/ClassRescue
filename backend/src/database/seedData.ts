import {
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
import { getTodayISODate } from '../scheduling/timeUtils.js';

export interface LocalStoreState {
  faculty: FacultyRecord[];
  classes: ClassRecord[];
  subjects: SubjectRecord[];
  rooms: RoomRecord[];
  timetable: TimetableEntry[];
  availability: ResourceAvailabilityRecord[];
  disruptions: DisruptionRecord[];
  history: HistoryRecord[];
  notifications: NotificationRecord[];
  seedDate: string;
  scheduleVersion: number;
}

/**
 * Exact initial seed dataset from the AIgnite 2026 specification.
 *
 * INITIAL TIMETABLE:
 *  1. 10–11 | SY-A | DSA      | Patil    | Room 301
 *  2. 11–12 | SY-A | DBMS Lab | Kulkarni | Lab 2
 *  3. 11–12 | SY-B | DSA      | Patil    | Room 302
 *  4. 12–1  | SY-B | Maths    | Joshi    | Room 302
 *
 * RESOURCE AVAILABILITY:
 *  - Joshi:    10–12
 *  - Deshmukh: 11–1
 *  - Kulkarni: 12–1
 *  - Room 303: 10–1
 *  - Lab 1:    12–1
 *
 * NOTE: No faculty qualifications are provided in the source data, so
 * qualifiedSubjects are intentionally left empty (not invented).
 */
export function buildInitialSeedState(date: string = getTodayISODate()): LocalStoreState {
  const now = new Date().toISOString();

  const faculty: FacultyRecord[] = [
    {
      id: '11111111-1111-4111-8111-111111111101',
      name: 'Patil',
      title: 'Prof.',
      department: 'Computer Engineering',
      email: 'patil@classrescue.edu',
      qualifiedSubjects: [],
      status: 'active',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: '11111111-1111-4111-8111-111111111102',
      name: 'Kulkarni',
      title: 'Prof.',
      department: 'Computer Engineering',
      email: 'kulkarni@classrescue.edu',
      qualifiedSubjects: [],
      status: 'active',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: '11111111-1111-4111-8111-111111111103',
      name: 'Joshi',
      title: 'Prof.',
      department: 'Computer Engineering',
      email: 'joshi@classrescue.edu',
      qualifiedSubjects: [],
      status: 'active',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: '11111111-1111-4111-8111-111111111104',
      name: 'Deshmukh',
      title: 'Prof.',
      department: 'Computer Engineering',
      email: 'deshmukh@classrescue.edu',
      qualifiedSubjects: [],
      status: 'active',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const classes: ClassRecord[] = [
    {
      id: '22222222-2222-4222-8222-222222222201',
      name: 'SY-A',
      department: 'Computer Engineering',
      semester: 3,
      studentCount: 60,
    },
    {
      id: '22222222-2222-4222-8222-222222222202',
      name: 'SY-B',
      department: 'Computer Engineering',
      semester: 3,
      studentCount: 60,
    },
  ];

  const subjects: SubjectRecord[] = [
    {
      id: '33333333-3333-4333-8333-333333333301',
      code: 'CS301',
      name: 'DSA',
      isLab: false,
      requiredRoomType: 'classroom',
    },
    {
      id: '33333333-3333-4333-8333-333333333302',
      code: 'CS302L',
      name: 'DBMS Lab',
      isLab: true,
      requiredRoomType: 'computer_lab',
    },
    {
      id: '33333333-3333-4333-8333-333333333303',
      code: 'MA301',
      name: 'Maths',
      isLab: false,
      requiredRoomType: 'classroom',
    },
  ];

  const rooms: RoomRecord[] = [
    {
      id: '44444444-4444-4444-8444-444444444401',
      roomNumber: '301',
      displayName: 'Room 301',
      roomType: 'classroom',
      capacity: 65,
      building: 'Block A',
      status: 'available',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: '44444444-4444-4444-8444-444444444402',
      roomNumber: '302',
      displayName: 'Room 302',
      roomType: 'classroom',
      capacity: 65,
      building: 'Block A',
      status: 'available',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: '44444444-4444-4444-8444-444444444403',
      roomNumber: '303',
      displayName: 'Room 303',
      roomType: 'classroom',
      capacity: 65,
      building: 'Block A',
      status: 'available',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: '44444444-4444-4444-8444-444444444404',
      roomNumber: 'Lab 1',
      displayName: 'Lab 1',
      roomType: 'computer_lab',
      capacity: 35,
      building: 'CS Lab Wing',
      status: 'available',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: '44444444-4444-4444-8444-444444444405',
      roomNumber: 'Lab 2',
      displayName: 'Lab 2',
      roomType: 'computer_lab',
      capacity: 35,
      building: 'CS Lab Wing',
      status: 'available',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const timetable: TimetableEntry[] = [
    {
      id: '55555555-5555-4555-8555-555555555501',
      scheduleDate: date,
      startTime: '10:00',
      endTime: '11:00',
      classId: classes[0].id,
      className: 'SY-A',
      subjectId: subjects[0].id,
      subjectName: 'DSA',
      isLab: false,
      requiredRoomType: 'classroom',
      facultyId: faculty[0].id,
      facultyName: 'Patil',
      roomId: rooms[0].id,
      roomName: 'Room 301',
      roomType: 'classroom',
      status: 'scheduled',
      isModified: false,
      originalStartTime: null,
      originalEndTime: null,
      originalFacultyId: null,
      originalFacultyName: null,
      originalRoomId: null,
      originalRoomName: null,
      lastChangeReason: null,
      lastDisruptionId: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: '55555555-5555-4555-8555-555555555502',
      scheduleDate: date,
      startTime: '11:00',
      endTime: '12:00',
      classId: classes[0].id,
      className: 'SY-A',
      subjectId: subjects[1].id,
      subjectName: 'DBMS Lab',
      isLab: true,
      requiredRoomType: 'computer_lab',
      facultyId: faculty[1].id,
      facultyName: 'Kulkarni',
      roomId: rooms[4].id,
      roomName: 'Lab 2',
      roomType: 'computer_lab',
      status: 'scheduled',
      isModified: false,
      originalStartTime: null,
      originalEndTime: null,
      originalFacultyId: null,
      originalFacultyName: null,
      originalRoomId: null,
      originalRoomName: null,
      lastChangeReason: null,
      lastDisruptionId: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: '55555555-5555-4555-8555-555555555503',
      scheduleDate: date,
      startTime: '11:00',
      endTime: '12:00',
      classId: classes[1].id,
      className: 'SY-B',
      subjectId: subjects[0].id,
      subjectName: 'DSA',
      isLab: false,
      requiredRoomType: 'classroom',
      facultyId: faculty[0].id,
      facultyName: 'Patil',
      roomId: rooms[1].id,
      roomName: 'Room 302',
      roomType: 'classroom',
      status: 'scheduled',
      isModified: false,
      originalStartTime: null,
      originalEndTime: null,
      originalFacultyId: null,
      originalFacultyName: null,
      originalRoomId: null,
      originalRoomName: null,
      lastChangeReason: null,
      lastDisruptionId: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: '55555555-5555-4555-8555-555555555504',
      scheduleDate: date,
      startTime: '12:00',
      endTime: '13:00',
      classId: classes[1].id,
      className: 'SY-B',
      subjectId: subjects[2].id,
      subjectName: 'Maths',
      isLab: false,
      requiredRoomType: 'classroom',
      facultyId: faculty[2].id,
      facultyName: 'Joshi',
      roomId: rooms[1].id,
      roomName: 'Room 302',
      roomType: 'classroom',
      status: 'scheduled',
      isModified: false,
      originalStartTime: null,
      originalEndTime: null,
      originalFacultyId: null,
      originalFacultyName: null,
      originalRoomId: null,
      originalRoomName: null,
      lastChangeReason: null,
      lastDisruptionId: null,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const availability: ResourceAvailabilityRecord[] = [
    {
      id: '66666666-6666-4666-8666-666666666601',
      resourceType: 'faculty',
      facultyId: faculty[2].id,
      roomId: null,
      resourceName: 'Joshi',
      availableDate: date,
      startTime: '10:00',
      endTime: '12:00',
      isActive: true,
      notes: 'Free slot from official availability sheet',
    },
    {
      id: '66666666-6666-4666-8666-666666666602',
      resourceType: 'faculty',
      facultyId: faculty[3].id,
      roomId: null,
      resourceName: 'Deshmukh',
      availableDate: date,
      startTime: '11:00',
      endTime: '13:00',
      isActive: true,
      notes: 'Free slot from official availability sheet',
    },
    {
      id: '66666666-6666-4666-8666-666666666603',
      resourceType: 'faculty',
      facultyId: faculty[1].id,
      roomId: null,
      resourceName: 'Kulkarni',
      availableDate: date,
      startTime: '12:00',
      endTime: '13:00',
      isActive: true,
      notes: 'Free slot from official availability sheet',
    },
    {
      id: '66666666-6666-4666-8666-666666666604',
      resourceType: 'room',
      facultyId: null,
      roomId: rooms[2].id,
      resourceName: 'Room 303',
      availableDate: date,
      startTime: '10:00',
      endTime: '13:00',
      isActive: true,
      notes: 'Room 303 free all morning (10 AM – 1 PM)',
    },
    {
      id: '66666666-6666-4666-8666-666666666605',
      resourceType: 'room',
      facultyId: null,
      roomId: rooms[3].id,
      resourceName: 'Lab 1',
      availableDate: date,
      startTime: '12:00',
      endTime: '13:00',
      isActive: true,
      notes: 'Lab 1 free 12:00 PM – 1:00 PM only',
    },
  ];

  return {
    faculty,
    classes,
    subjects,
    rooms,
    timetable,
    availability,
    disruptions: [],
    history: [],
    notifications: [],
    seedDate: date,
    scheduleVersion: 1,
  };
}
