/**
 * Deterministic time interval utilities for ClassRescue scheduling engine.
 * All times are normalized to 24-hour HH:MM strings and integer minutes since midnight.
 */

export function normalizeTime(raw: string): string {
  const trimmed = raw.trim().toUpperCase();

  // Handle already HH:MM or HH:MM:SS format
  const hmsMatch = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (hmsMatch) {
    let h = Number(hmsMatch[1]);
    const m = Number(hmsMatch[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
  }

  // Handle 12-hour format with AM/PM e.g. "11 AM", "1:30 PM", "12pm"
  const ampmMatch = trimmed.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/);
  if (ampmMatch) {
    let h = Number(ampmMatch[1]);
    const m = ampmMatch[2] ? Number(ampmMatch[2]) : 0;
    const period = ampmMatch[3];
    if (h >= 1 && h <= 12 && m >= 0 && m <= 59) {
      if (period === 'AM' && h === 12) h = 0;
      if (period === 'PM' && h !== 12) h += 12;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }
  }

  throw new Error(`Invalid time format: "${raw}"`);
}

export function parseTimeToMinutes(timeStr: string): number {
  const normalized = normalizeTime(timeStr);
  const [hh, mm] = normalized.split(':').map(Number);
  return hh * 60 + mm;
}

export function minutesToHHMM(minutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(minutes)));
  const hh = Math.floor(clamped / 60);
  const mm = clamped % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function formatTime12h(timeStr: string): string {
  const total = parseTimeToMinutes(timeStr);
  const hh24 = Math.floor(total / 60);
  const mm = total % 60;
  const period = hh24 >= 12 ? 'PM' : 'AM';
  const hh12 = hh24 % 12 === 0 ? 12 : hh24 % 12;
  return mm === 0 ? `${hh12} ${period}` : `${hh12}:${String(mm).padStart(2, '0')} ${period}`;
}

export function formatTimeRange(start: string, end: string): string {
  return `${formatTime12h(start)} – ${formatTime12h(end)}`;
}

export function formatShortHourRange(start: string, end: string): string {
  const s = parseTimeToMinutes(start);
  const e = parseTimeToMinutes(end);
  const fmt = (m: number) => {
    const h24 = Math.floor(m / 60);
    const min = m % 60;
    const h12 = h24 > 12 ? h24 - 12 : h24 === 0 ? 12 : h24;
    return min === 0 ? String(h12) : `${h12}:${String(min).padStart(2, '0')}`;
  };
  return `${fmt(s)}–${fmt(e)}`;
}

/**
 * Half-open interval overlap check: [aStart, aEnd) overlaps [bStart, bEnd)
 * Example: 10:00-11:00 and 11:00-12:00 do NOT overlap.
 */
export function intervalsOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  const s1 = parseTimeToMinutes(aStart);
  const e1 = parseTimeToMinutes(aEnd);
  const s2 = parseTimeToMinutes(bStart);
  const e2 = parseTimeToMinutes(bEnd);
  return s1 < e2 && s2 < e1;
}

/**
 * Returns true if [outerStart, outerEnd) completely covers [innerStart, innerEnd).
 */
export function intervalContains(
  outerStart: string,
  outerEnd: string,
  innerStart: string,
  innerEnd: string
): boolean {
  return (
    parseTimeToMinutes(outerStart) <= parseTimeToMinutes(innerStart) &&
    parseTimeToMinutes(innerEnd) <= parseTimeToMinutes(outerEnd)
  );
}

export function getTodayISODate(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}
