import { FacultyRecord, ParsedDisruption, RoomRecord } from '../types/index.js';
import { getTodayISODate, normalizeTime } from '../scheduling/timeUtils.js';

function parseClockToken(token: string): string | null {
  const cleaned = token.trim().toLowerCase();
  const match = cleaned.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = match[2] ? Number(match[2]) : 0;
  const meridiem = match[3];

  if (meridiem) {
    return normalizeTime(`${hour}:${String(minute).padStart(2, '0')} ${meridiem.toUpperCase()}`);
  }

  // Academic morning heuristic for bare hours: 1-5 -> PM (13:00-17:00), 6-12 -> AM
  if (hour >= 1 && hour <= 5) hour += 12;
  if (hour < 0 || hour > 23 || minute > 59) return null;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function extractTimeWindow(lower: string): { from: string; until: string } | null {
  // Pattern 1: "from 11 AM to 1 PM" / "11-1" / "11:00 to 13:00"
  const rangeMatch = lower.match(
    /(?:from\s+)?(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s*(?:to|–|-|until|till)\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i
  );
  if (rangeMatch) {
    const s = parseClockToken(rangeMatch[1]);
    const e = parseClockToken(rangeMatch[2]);
    if (s && e && s < e) {
      return { from: s, until: e };
    }
  }

  // Pattern 2: "after 11" / "from 11 onwards"
  const afterMatch = lower.match(/(?:after|from)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)(?:\s+onwards?)?/i);
  if (afterMatch) {
    const s = parseClockToken(afterMatch[1]);
    if (s) {
      return { from: s, until: '13:00' };
    }
  }

  // Pattern 3: "before 12" / "until 12"
  const beforeMatch = lower.match(/(?:before|until|till)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)/i);
  if (beforeMatch) {
    const e = parseClockToken(beforeMatch[1]);
    if (e) {
      return { from: '10:00', until: e };
    }
  }

  // Pattern 4: Explicit full-day keywords
  if (/(today|all day|whole day|full day|entire day|not working today|down today)/.test(lower)) {
    return { from: '10:00', until: '13:00' };
  }

  return null;
}

/**
 * Deterministic fallback parser for official PDF demo scenarios and when
 * Gemini API is unavailable, unconfigured, or rate-limited.
 * Always tagged with parserSource: 'fallback' for full transparency.
 */
export function parseWithFallback(
  message: string,
  faculty: FacultyRecord[],
  rooms: RoomRecord[],
  warning?: string
): ParsedDisruption {
  const lower = message.toLowerCase().trim();
  const date = getTodayISODate();

  // Match ALL known faculty mentioned in the message
  const matchedFacultyList = faculty.filter((f) => {
    const regex = new RegExp(`\\b${f.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    return regex.test(message);
  });

  // Match ALL known rooms mentioned in the message (longest display name first)
  const sortedRooms = [...rooms].sort((a, b) => b.displayName.length - a.displayName.length);
  const matchedRoomList = sortedRooms.filter((r) => {
    const dispRegex = new RegExp(`\\b${r.displayName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    const numRegex = new RegExp(`\\b(?:room\\s*)?${r.roomNumber.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    return dispRegex.test(message) || (r.roomType === 'classroom' && numRegex.test(message));
  });

  // Order matched rooms deterministically by display name
  const orderedRooms = [...matchedRoomList].sort((a, b) => a.displayName.localeCompare(b.displayName));
  const matchedFaculty = matchedFacultyList[0] ?? null;
  const matchedRoom = orderedRooms[0] ?? null;

  const window = extractTimeWindow(lower);

  // Detect ambiguous mentions
  if (!matchedFaculty && !matchedRoom) {
    const mentionsLab = /\blab\b|\blaboratory\b/i.test(message);
    const mentionsRoom = /\broom\b|\bclassroom\b/i.test(message);
    const mentionsFaculty = /\bsir\b|\bmadam\b|\bma'am\b|\bprof\b|\bteacher\b|\bfaculty\b|\bsomeone\b/i.test(message);

    if (mentionsLab) {
      return {
        resourceType: 'room',
        resourceName: null,
        unavailableFrom: window?.from ?? null,
        unavailableUntil: window?.until ?? null,
        date,
        reason: 'Laboratory issue (unspecified lab)',
        requiresClarification: true,
        clarificationQuestion: 'Which laboratory is unavailable, and for which time period?',
        clarificationOptions: rooms
          .filter((r) => r.roomType !== 'classroom')
          .map((r) => `${r.displayName} is unavailable today`),
        parserSource: 'fallback',
        parserWarning: warning,
      };
    }

    if (mentionsRoom) {
      return {
        resourceType: 'room',
        resourceName: null,
        unavailableFrom: window?.from ?? null,
        unavailableUntil: window?.until ?? null,
        date,
        reason: 'Room unavailable (unspecified room)',
        requiresClarification: true,
        clarificationQuestion: 'Which room is unavailable, and during what hours?',
        clarificationOptions: rooms
          .filter((r) => r.roomType === 'classroom')
          .map((r) => `${r.displayName} is unavailable from 11 AM to 1 PM`),
        parserSource: 'fallback',
        parserWarning: warning,
      };
    }

    if (mentionsFaculty) {
      return {
        resourceType: 'faculty',
        resourceName: null,
        unavailableFrom: window?.from ?? null,
        unavailableUntil: window?.until ?? null,
        date,
        reason: 'Faculty leave (unspecified faculty)',
        requiresClarification: true,
        clarificationQuestion: 'Which faculty member is unavailable, and during which time period?',
        clarificationOptions: faculty.map((f) => `${f.name} sir is on leave after 11 AM`),
        parserSource: 'fallback',
        parserWarning: warning,
      };
    }

    return {
      resourceType: 'unknown',
      resourceName: null,
      unavailableFrom: window?.from ?? null,
      unavailableUntil: window?.until ?? null,
      date,
      reason: 'Could not identify resource',
      requiresClarification: true,
      clarificationQuestion:
        'Please specify the faculty member or room name that is unavailable, along with the affected time period (e.g., "Patil sir is on leave after 11 AM").',
      clarificationOptions: [
        'Patil sir is on leave after 11 AM',
        'Room 302 is unavailable from 11 AM to 1 PM',
        'Lab 2 computers are not working today',
      ],
      parserSource: 'fallback',
      parserWarning: warning,
    };
  }

  // Matched one or more faculty (and no room)
  if (matchedFaculty && !matchedRoom) {
    if (!window) {
      return {
        resourceType: 'faculty',
        resourceName: matchedFaculty.name,
        unavailableFrom: null,
        unavailableUntil: null,
        date,
        reason: 'Faculty unavailability (missing time range)',
        requiresClarification: true,
        clarificationQuestion: `What time period is Prof. ${matchedFaculty.name} unavailable today?`,
        clarificationOptions: [
          `${matchedFaculty.name} is on leave after 11 AM`,
          `${matchedFaculty.name} is on leave from 10 AM to 11 AM`,
          `${matchedFaculty.name} is on leave today`,
        ],
        parserSource: 'fallback',
        parserWarning: warning,
      };
    }

    const reason = /sick|ill|health|medical/i.test(lower)
      ? 'Medical leave'
      : /meeting|seminar|workshop/i.test(lower)
        ? 'Official meeting'
        : 'Faculty leave';

    const additionalResources = matchedFacultyList.slice(1).map((f) => ({
      resourceType: 'faculty' as const,
      resourceName: f.name,
    }));

    return {
      resourceType: 'faculty',
      resourceName: matchedFaculty.name,
      ...(additionalResources.length > 0 ? { additionalResources } : {}),
      unavailableFrom: window.from,
      unavailableUntil: window.until,
      date,
      reason,
      requiresClarification: false,
      clarificationQuestion: null,
      parserSource: 'fallback',
      parserWarning: warning,
    };
  }

  // Matched one or more rooms (and possibly faculty)
  if (matchedRoom) {
    if (!window) {
      return {
        resourceType: 'room',
        resourceName: matchedRoom.displayName,
        unavailableFrom: null,
        unavailableUntil: null,
        date,
        reason: 'Room unavailability (missing time range)',
        requiresClarification: true,
        clarificationQuestion: `During which time period is ${matchedRoom.displayName} unavailable?`,
        clarificationOptions: [
          `${matchedRoom.displayName} is unavailable today`,
          `${matchedRoom.displayName} is unavailable from 11 AM to 1 PM`,
          `${matchedRoom.displayName} is unavailable from 10 AM to 12 PM`,
        ],
        parserSource: 'fallback',
        parserWarning: warning,
      };
    }

    const reason = /pc|computer|system|network|power|down/i.test(lower)
      ? 'Computer laboratory malfunction'
      : /exam|event|meeting|seminar|activity/i.test(lower)
        ? 'Reserved for another activity'
        : /repair|maintenance|clean/i.test(lower)
          ? 'Maintenance work'
          : 'Room unavailable';

    const additionalResources = [
      ...orderedRooms.slice(1).map((r) => ({ resourceType: 'room' as const, resourceName: r.displayName })),
      ...matchedFacultyList.map((f) => ({ resourceType: 'faculty' as const, resourceName: f.name })),
    ];

    return {
      resourceType: 'room',
      resourceName: matchedRoom.displayName,
      ...(additionalResources.length > 0 ? { additionalResources } : {}),
      unavailableFrom: window.from,
      unavailableUntil: window.until,
      date,
      reason,
      requiresClarification: false,
      clarificationQuestion: null,
      parserSource: 'fallback',
      parserWarning: warning,
    };
  }

  return {
    resourceType: 'unknown',
    resourceName: null,
    unavailableFrom: null,
    unavailableUntil: null,
    date,
    reason: 'Ambiguous disruption message',
    requiresClarification: true,
    clarificationQuestion: 'Please clarify which resource and time range are affected.',
    parserSource: 'fallback',
    parserWarning: warning,
  };
}
